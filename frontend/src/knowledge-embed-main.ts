import { createApp } from 'vue'
import { createPinia } from 'pinia'
import KnowledgeEmbedApp from './KnowledgeEmbedApp.vue'
import router from './router/knowledge-embed'
import TDesign from 'tdesign-vue-next'
import 'tdesign-vue-next/dist/tdesign.css'
import '@/assets/theme/theme.css'
import '@/assets/theme/tdesign-overrides.less'
import '@/assets/dropdown-menu.less'
import '@/components/css/chat-hljs-theme.less'
import 'vue-virtual-scroller/dist/vue-virtual-scroller.css'
import i18n, { initI18n } from './i18n'
import { initTheme } from '@/composables/useTheme'
import { initFont } from '@/composables/useFont'
import { installTDesignIconOfflineGuard } from '@/utils/tdesign-icon-offline'
import { installAutofillGuard } from '@/utils/disable-autofill'
import { useAuthStore } from '@/stores/auth'
import { markKnowledgeEmbedApp } from '@/utils/knowledgeEmbedMode'

markKnowledgeEmbedApp()
installTDesignIconOfflineGuard()
initTheme()
initFont()

async function bootstrap() {
  const app = createApp(KnowledgeEmbedApp)

  app.config.errorHandler = (err, instance, info) => {
    console.error('[WeKnora Knowledge Embed] Unhandled Vue error:', err, '\nComponent:', instance, '\nInfo:', info)
  }

  app.use(TDesign)
  const pinia = createPinia()
  app.use(pinia)

  try {
    await initI18n()
  } catch (err) {
    console.error('[WeKnora Knowledge Embed] Failed to load initial locale bundle:', err)
  }

  const authStore = useAuthStore()
  if (localStorage.getItem('weknora_token')) {
    try {
      await authStore.refreshFromAuthMe()
    } catch {
      // Backend remains the authority; keep defaults until the next /auth/me.
    }
  }

  app.use(router)
  app.use(i18n)

  await router.isReady()
  app.mount('#knowledge-embed-app')
  installAutofillGuard()
}

bootstrap()
