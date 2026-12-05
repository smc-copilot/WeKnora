import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const layout = readFileSync(new URL('../views/knowledge-embed/KnowledgeEmbedLayout.vue', import.meta.url), 'utf8')
const notFound = readFileSync(new URL('../views/knowledge-embed/EmbedNotFound.vue', import.meta.url), 'utf8')
const loginGate = readFileSync(new URL('../views/knowledge-embed/EmbedLoginGate.vue', import.meta.url), 'utf8')
const assistantButton = readFileSync(new URL('../components/assistant/AssistantButton.vue', import.meta.url), 'utf8')
const modelSelector = readFileSync(new URL('../components/ModelSelector.vue', import.meta.url), 'utf8')
const uiStore = readFileSync(new URL('../stores/ui.ts', import.meta.url), 'utf8')

test('A-UI-003 not-found stays inside 8089 and does not jump to 8088', () => {
  assert.doesNotMatch(notFound, /:8088/)
  assert.doesNotMatch(notFound, /kb\.superic\.com:8088/)
  assert.match(notFound, /\/platform\/knowledge-bases/)
})

test('A-AUTH-002 iframe login gate opens same-origin /login', () => {
  assert.match(loginGate, /EmbedAuthRequired/)
  assert.match(loginGate, /isEmbeddedInIframe/)
  assert.match(loginGate, /views\/auth\/Login\.vue/)
})

test('REQ-UI-002 assistant launchers and system settings are disabled in embed mode', () => {
  assert.match(assistantButton, /isKnowledgeEmbedApp/)
  assert.match(assistantButton, /v-if="!knowledgeEmbedHidden"/)
  assert.match(modelSelector, /isKnowledgeEmbedApp/)
  assert.match(modelSelector, /!disabled && !knowledgeEmbedHidden/)
  assert.match(uiStore, /if \(isKnowledgeEmbedApp\(\)\) return/)
  assert.match(layout, /UploadMask/)
})
