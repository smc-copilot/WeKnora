<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { MessagePlugin } from 'tdesign-vue-next'
import ProtectedResourcePreview from '@/components/ProtectedResourcePreview.vue'
import ManualKnowledgeEditor from '@/components/manual-knowledge-editor.vue'
import UploadConfirmHost from '@/components/UploadConfirmHost.vue'
import { useAuthStore } from '@/stores/auth'
import { getCurrentUser, userInfoFromApi } from '@/api/auth'
import { notifyLoginSuccess } from '@/utils/loginNotify'
import { useRoleLabel } from '@/composables/useRoleLabel'
import {
  createAuthRefreshCoalescer,
  isKnowledgeEmbedAuthSignal,
  isKnowledgeEmbedAuthStorageKey,
  postKnowledgeEmbedAuthSignal,
} from '@/utils/knowledgeEmbedAuthSync'
import { KNOWLEDGE_EMBED_AUTH_CHANNEL } from '@/utils/knowledgeEmbedMode'

import enUSConfig from 'tdesign-vue-next/esm/locale/en_US'
import zhCNConfig from 'tdesign-vue-next/esm/locale/zh_CN'
import koKRConfig from 'tdesign-vue-next/esm/locale/ko_KR'
import jaJPConfig from 'tdesign-vue-next/esm/locale/ja_JP'
import ruRUConfig from 'tdesign-vue-next/esm/locale/ru_RU'
import zhTWConfig from 'tdesign-vue-next/esm/locale/zh_TW'

const { locale, t, tm } = useI18n()
const { formatRole, roleIcon } = useRoleLabel()
const router = useRouter()
const authStore = useAuthStore()

const tdLocaleMap: Record<string, object> = {
  'en-US': enUSConfig,
  'zh-CN': zhCNConfig,
  'zh-TW': zhTWConfig,
  'ko-KR': koKRConfig,
  'ja-JP': jaJPConfig,
  'ru-RU': ruRUConfig,
}

const tdGlobalConfig = computed(() => tdLocaleMap[locale.value] || enUSConfig)

const decodeOIDCResult = (encoded: string) => {
  const normalized = encoded.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
  const binary = window.atob(padded)
  const bytes = Uint8Array.from(binary, char => char.charCodeAt(0))
  return JSON.parse(new TextDecoder().decode(bytes))
}

const clearOIDCCallbackState = (path = '/') => {
  window.history.replaceState(window.history.state, document.title, router.resolve(path).href)
}

const syncOIDCUserContext = async () => {
  const currentUserResponse = await getCurrentUser()
  if (!currentUserResponse.success || !currentUserResponse.data?.user) {
    throw new Error(currentUserResponse.message || 'Failed to get user information')
  }

  const { user, tenant, memberships, capabilities } = currentUserResponse.data
  authStore.setUser(userInfoFromApi(user, tenant?.id))
  if (tenant) {
    authStore.setTenant({
      id: String(tenant.id) || '',
      name: tenant.name || '',
      owner_id: tenant.owner_id || user.id || '',
      description: tenant.description,
      status: tenant.status,
      business: tenant.business,
      storage_quota: tenant.storage_quota,
      storage_used: tenant.storage_used,
      created_at: tenant.created_at || new Date().toISOString(),
      updated_at: tenant.updated_at || new Date().toISOString(),
    })
  } else {
    authStore.setTenant(null)
  }
  if (Array.isArray(memberships)) {
    authStore.setMemberships(memberships)
  }
  if (typeof capabilities?.can_create_tenant === 'boolean') {
    authStore.setCanCreateTenant(capabilities.can_create_tenant)
  }
  const activeIdNum = tenant?.id != null ? Number(tenant.id) : NaN
  const homeIdNum = user.tenant_id != null ? Number(user.tenant_id) : NaN
  if (Number.isFinite(activeIdNum) && Number.isFinite(homeIdNum) && activeIdNum !== homeIdNum) {
    authStore.setSelectedTenant(activeIdNum, tenant?.name || null)
  } else {
    authStore.setSelectedTenant(null, null)
  }
}

const persistOIDCLoginResponse = async (response: any) => {
  if (!response.token) {
    throw new Error(response.message || 'OIDC login failed')
  }

  authStore.setToken(response.token)
  if (response.refresh_token) {
    authStore.setRefreshToken(response.refresh_token)
  }

  await syncOIDCUserContext()
  postKnowledgeEmbedAuthSignal()
  await nextTick()
  router.replace(authStore.hasValidTenant ? '/platform/knowledge-bases' : '/onboarding/workspace')
}

const handleGlobalOIDCCallback = async () => {
  const hash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
  if (!hash) return

  const params = new URLSearchParams(hash)
  const oidcError = params.get('oidc_error')
  const oidcErrorDescription = params.get('oidc_error_description')
  const oidcResult = params.get('oidc_result')

  if (!oidcError && !oidcResult) return

  if (oidcError) {
    clearOIDCCallbackState('/login')
    await router.replace('/login')
    MessagePlugin.error(oidcErrorDescription || 'OIDC login failed')
    return
  }

  try {
    if (!oidcResult) {
      clearOIDCCallbackState('/login')
      await router.replace('/login')
      MessagePlugin.error('OIDC login failed')
      return
    }

    const response = decodeOIDCResult(oidcResult)
    if (response.success) {
      clearOIDCCallbackState('/')
      await persistOIDCLoginResponse(response)
      notifyLoginSuccess(response, t, tm, formatRole, roleIcon)
      return
    }

    clearOIDCCallbackState('/login')
    await router.replace('/login')
    MessagePlugin.error(response.message || 'OIDC login failed')
  } catch (error: any) {
    console.error('Knowledge Embed OIDC callback handling failed:', error)
    authStore.logout()
    clearOIDCCallbackState('/login')
    await router.replace('/login')
    MessagePlugin.error(error.message || 'OIDC login failed')
  }
}

const refreshSessionFromPeer = async () => {
  const ok = await authStore.refreshFromAuthMe()
  if (ok && authStore.hasValidTenant) {
    if (router.currentRoute.value.path === '/login' || router.currentRoute.value.path === '/onboarding/workspace') {
      await router.replace('/platform/knowledge-bases')
    }
    return
  }
  if (ok && !authStore.hasValidTenant) {
    await router.replace('/onboarding/workspace')
    return
  }
  if (localStorage.getItem('weknora_token') || authStore.token) {
    authStore.logout()
  }
  if (router.currentRoute.value.meta.requiresAuth !== false) {
    await router.replace('/login')
  }
}

const coalescedRefresh = createAuthRefreshCoalescer(refreshSessionFromPeer)

const onStorage = (event: StorageEvent) => {
  if (!isKnowledgeEmbedAuthStorageKey(event.key)) return
  void coalescedRefresh()
}

const onMessage = (event: MessageEvent) => {
  if (event.origin !== window.location.origin) return
  if (!isKnowledgeEmbedAuthSignal(event.data)) return
  void coalescedRefresh()
}

watch(
  () => authStore.token,
  (token, previous) => {
    if (token && token !== previous) {
      postKnowledgeEmbedAuthSignal()
    }
  },
)

let authChannel: BroadcastChannel | null = null

onMounted(() => {
  handleGlobalOIDCCallback()
  window.addEventListener('storage', onStorage)
  window.addEventListener('message', onMessage)
  try {
    authChannel = new BroadcastChannel(KNOWLEDGE_EMBED_AUTH_CHANNEL)
    authChannel.addEventListener('message', (event: MessageEvent) => {
      if (!isKnowledgeEmbedAuthSignal(event.data)) return
      void coalescedRefresh()
    })
  } catch {
    authChannel = null
  }
})

onUnmounted(() => {
  window.removeEventListener('storage', onStorage)
  window.removeEventListener('message', onMessage)
  authChannel?.close()
  authChannel = null
})
</script>

<template>
  <t-config-provider :globalConfig="tdGlobalConfig">
    <div id="knowledge-embed-root" data-weknora-app="knowledge-embed">
      <RouterView />
      <ManualKnowledgeEditor />
      <ProtectedResourcePreview />
      <UploadConfirmHost />
    </div>
  </t-config-provider>
</template>

<style>
html {
  color-scheme: light dark;
}

body,
html,
#knowledge-embed-app,
#knowledge-embed-root {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  font-size: 14px;
  font-family: var(--app-font-family);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background: var(--td-bg-color-page);
  color: var(--td-text-color-primary);
}

#knowledge-embed-root {
  isolation: isolate;
  transform: translateZ(0);
  backface-visibility: hidden;
}
</style>
