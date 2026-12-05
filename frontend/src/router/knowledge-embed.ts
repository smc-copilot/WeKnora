import { createRouter, createWebHistory } from 'vue-router'
import type { RouteLocationNormalized, NavigationGuardNext } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { isEmbeddedInIframe } from '@/utils/knowledgeEmbedMode'

export const KNOWLEDGE_EMBED_ROUTE_NAMES = {
  login: 'knowledgeEmbedLogin',
  accessRequired: 'knowledgeEmbedAccessRequired',
  knowledgeBaseList: 'knowledgeBaseList',
  knowledgeBaseDetail: 'knowledgeBaseDetail',
  notFound: 'knowledgeEmbedNotFound',
} as const

function hasPendingOIDCCallback() {
  if (typeof window === 'undefined') return false
  const hash = window.location.hash || ''
  return hash.includes('oidc_result=') || hash.includes('oidc_error=')
}

async function hydrateSessionFromToken(authStore: ReturnType<typeof useAuthStore>) {
  const token = localStorage.getItem('weknora_token')
  if (!token) return false

  if (!authStore.token) {
    authStore.setToken(token)
  }

  const storedRefreshToken = localStorage.getItem('weknora_refresh_token')
  if (storedRefreshToken && !authStore.refreshToken) {
    authStore.setRefreshToken(storedRefreshToken)
  }

  return authStore.refreshFromAuthMe()
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      redirect: '/platform/knowledge-bases',
    },
    {
      path: '/login',
      name: KNOWLEDGE_EMBED_ROUTE_NAMES.login,
      component: () => import('../views/knowledge-embed/EmbedLoginGate.vue'),
      meta: { requiresAuth: false, requiresTenant: false },
    },
    {
      path: '/onboarding/workspace',
      name: KNOWLEDGE_EMBED_ROUTE_NAMES.accessRequired,
      component: () => import('../views/knowledge-embed/EmbedAccessRequired.vue'),
      meta: { requiresAuth: true, requiresTenant: false },
    },
    {
      path: '/platform',
      component: () => import('../views/knowledge-embed/KnowledgeEmbedLayout.vue'),
      meta: { requiresAuth: true, requiresTenant: true },
      children: [
        {
          path: 'knowledge-bases',
          name: KNOWLEDGE_EMBED_ROUTE_NAMES.knowledgeBaseList,
          component: () => import('../views/knowledge/KnowledgeBaseList.vue'),
          meta: { requiresAuth: true, requiresTenant: true },
        },
        {
          path: 'knowledge-bases/:kbId',
          name: KNOWLEDGE_EMBED_ROUTE_NAMES.knowledgeBaseDetail,
          component: () => import('../views/knowledge/KnowledgeBase.vue'),
          meta: { requiresAuth: true, requiresTenant: true },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: KNOWLEDGE_EMBED_ROUTE_NAMES.notFound,
      component: () => import('../views/knowledge-embed/EmbedNotFound.vue'),
      meta: { requiresAuth: false, requiresTenant: false },
    },
  ],
})

router.beforeEach(async (to: RouteLocationNormalized, _from: RouteLocationNormalized, next: NavigationGuardNext) => {
  const authStore = useAuthStore()

  if (hasPendingOIDCCallback()) {
    next()
    return
  }

  if (to.meta.requiresAuth === false) {
    if (to.path === '/login' && authStore.isLoggedIn) {
      next(authStore.hasValidTenant ? '/platform/knowledge-bases' : '/onboarding/workspace')
      return
    }
    next()
    return
  }

  if (!authStore.isLoggedIn) {
    const restored = await hydrateSessionFromToken(authStore)
    if (!restored) {
      if (localStorage.getItem('weknora_token')) {
        authStore.logout()
      }
      next({
        path: '/login',
        query: isEmbeddedInIframe() ? { iframe: '1' } : undefined,
      })
      return
    }
  }

  if (to.meta.requiresTenant !== false && !authStore.hasValidTenant) {
    next('/onboarding/workspace')
    return
  }

  if (to.path === '/onboarding/workspace' && authStore.hasValidTenant) {
    next('/platform/knowledge-bases')
    return
  }

  next()
})

export default router
