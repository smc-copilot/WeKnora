<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Login from '@/views/auth/Login.vue'
import EmbedAuthRequired from './EmbedAuthRequired.vue'
import { isEmbeddedInIframe } from '@/utils/knowledgeEmbedMode'

const route = useRoute()

const showIframeHelper = computed(() => {
  if (route.query.force === '1') return false
  return isEmbeddedInIframe() || route.query.iframe === '1'
})
</script>

<template>
  <EmbedAuthRequired v-if="showIframeHelper" />
  <Login v-else />
</template>
