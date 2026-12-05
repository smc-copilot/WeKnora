<template>
  <main class="embed-not-found" data-testid="embed-not-found">
    <section class="embed-card">
      <t-icon name="info-circle" size="32px" />
      <h1>{{ $t('knowledgeEmbed.notFound.title') }}</h1>
      <p>{{ $t('knowledgeEmbed.notFound.description') }}</p>
      <t-button theme="primary" variant="outline" @click="goHome">
        {{ $t('knowledgeEmbed.notFound.backToList') }}
      </t-button>
    </section>
  </main>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router'

const router = useRouter()
const goHome = () => {
  router.replace('/platform/knowledge-bases')
}
</script>

<style scoped>
.embed-not-found {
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
