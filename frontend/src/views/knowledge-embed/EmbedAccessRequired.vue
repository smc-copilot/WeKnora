<template>
  <main class="embed-access-required" data-testid="embed-access-required">
    <section class="embed-card">
      <t-icon name="usergroup" size="32px" />
      <h1>{{ $t('knowledgeEmbed.accessRequired.title') }}</h1>
      <p>{{ $t('knowledgeEmbed.accessRequired.description') }}</p>
      <t-button variant="outline" @click="handleLogout">{{ $t('auth.logout') }}</t-button>
    </section>
  </main>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'
import { logout as logoutApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { postKnowledgeEmbedAuthSignal } from '@/utils/knowledgeEmbedAuthSync'

const router = useRouter()
const authStore = useAuthStore()

const handleLogout = async () => {
  try {
    await logoutApi()
  } catch {
    // Local cache is still cleared below.
  }
  authStore.logout()
  postKnowledgeEmbedAuthSignal()
  await router.replace('/login')
}
</script>

<style scoped>
.embed-access-required {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  background: var(--td-bg-color-page);
}

.embed-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  max-width: 420px;
  padding: 32px 28px;
  border-radius: var(--app-radius-xl);
  background: var(--td-bg-color-container);
  text-align: center;
}

.embed-card h1 {
  margin: 8px 0 0;
  font-size: var(--app-text-3xl);
}

.embed-card p {
  margin: 0;
  color: var(--td-text-color-secondary);
  line-height: 1.5;
}
</style>
