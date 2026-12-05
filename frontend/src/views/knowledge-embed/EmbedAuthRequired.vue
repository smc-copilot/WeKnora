<template>
  <main class="embed-auth-required" data-testid="embed-auth-required">
    <section class="embed-card">
      <t-icon name="secured" size="32px" />
      <h1>{{ $t('knowledgeEmbed.authRequired.title') }}</h1>
      <p>{{ $t('knowledgeEmbed.authRequired.description') }}</p>
      <t-button theme="primary" size="large" @click="openLoginTab">
        {{ $t('knowledgeEmbed.authRequired.openLogin') }}
      </t-button>
      <p v-if="popupBlocked" class="embed-error" role="alert">
        {{ $t('knowledgeEmbed.authRequired.popupBlocked') }}
      </p>
      <p v-if="loginFailed" class="embed-error" role="alert">
        {{ $t('knowledgeEmbed.authRequired.loginFailed') }}
      </p>
      <a class="embed-fallback-link" :href="loginHref" target="_blank" rel="opener">
        {{ $t('knowledgeEmbed.authRequired.openLoginFallback') }}
      </a>
    </section>
  </main>
</template>

<script setup lang="ts">
import { ref } from 'vue'

const popupBlocked = ref(false)
const loginFailed = ref(false)
const loginHref = `${window.location.origin}/login`

const openLoginTab = () => {
  popupBlocked.value = false
  loginFailed.value = false
  let child: Window | null = null
  try {
    child = window.open(loginHref, '_blank', 'noopener=no')
  } catch {
    child = null
  }
  if (!child) {
    popupBlocked.value = true
  }
}
</script>

<style scoped>
.embed-auth-required {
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
  box-shadow: 0 8px 32px rgb(0 0 0 / 8%);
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

.embed-error {
  color: var(--td-error-color) !important;
}

.embed-fallback-link {
  font-size: var(--app-text-md);
  color: var(--td-brand-color);
}
</style>
