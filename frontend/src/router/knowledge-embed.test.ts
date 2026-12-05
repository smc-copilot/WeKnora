import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const router = readFileSync(new URL('./knowledge-embed.ts', import.meta.url), 'utf8')
const layout = readFileSync(new URL('../views/knowledge-embed/KnowledgeEmbedLayout.vue', import.meta.url), 'utf8')
const app = readFileSync(new URL('../KnowledgeEmbedApp.vue', import.meta.url), 'utf8')
const main = readFileSync(new URL('../knowledge-embed-main.ts', import.meta.url), 'utf8')
const embedHtml = readFileSync(new URL('../../knowledge-embed.html', import.meta.url), 'utf8')
const fullRouter = readFileSync(new URL('./index.ts', import.meta.url), 'utf8')
const platform = readFileSync(new URL('../views/platform/index.vue', import.meta.url), 'utf8')

test('A-UI-001 knowledge embed has a dedicated entry and router', () => {
  assert.match(main, /knowledge-embed-app/)
  assert.match(main, /markKnowledgeEmbedApp/)
  assert.match(main, /router\/knowledge-embed/)
  assert.match(main, /initI18n/)
  assert.match(main, /chat-hljs-theme/)
  assert.doesNotMatch(main, /chat-hljs-dark/)
  assert.match(embedHtml, /%BASE_URL%config\.js/)
  assert.match(embedHtml, /%BASE_URL%tdesign-icons/)
  assert.match(embedHtml, /knowledge-embed-main\.ts/)
  assert.doesNotMatch(main, /from ['\"]\.\/router['\"]/)
  assert.doesNotMatch(main, /embed-main/)
})

test('A-UI-002 embed layout does not load the full platform shell', () => {
  assert.doesNotMatch(layout, /views\/platform\/index/)
  assert.doesNotMatch(layout, /<Menu/)
  assert.doesNotMatch(layout, /AssistantPanel/)
  assert.doesNotMatch(layout, /AssistantLauncher/)
  assert.doesNotMatch(layout, /<Settings/)
  assert.doesNotMatch(layout, /GlobalCommandPalette/)
  assert.doesNotMatch(layout, /NewUserGuide/)
  assert.match(layout, /UploadTasksPanel/)
  assert.match(layout, /knowledge-embed-shell/)
  assert.match(platform, /<Menu/)
})

test('A-UI-003/004 knowledge routes reuse existing KB components', () => {
  assert.match(router, /views\/knowledge\/KnowledgeBaseList\.vue/)
  assert.match(router, /views\/knowledge\/KnowledgeBase\.vue/)
  assert.match(router, /path: 'knowledge-bases'/)
  assert.match(router, /path: 'knowledge-bases\/:kbId'/)
})

test('A-UI-006 router allowlist rejects agent, settings, automation and toolbox', () => {
  assert.doesNotMatch(router, /views\/agent/)
  assert.doesNotMatch(router, /views\/automation/)
  assert.doesNotMatch(router, /views\/toolbox/)
  assert.doesNotMatch(router, /views\/settings\/Settings/)
  assert.doesNotMatch(router, /views\/chat/)
  assert.doesNotMatch(router, /creatChat/)
  assert.match(router, /path: '\/:pathMatch\(\.\*\)\*'/)
  assert.match(router, /EmbedNotFound/)
  assert.doesNotMatch(router, /createRouter\(\{[\s\S]*index\.ts/)
})

test('A-AUTH-001 embed auth hydrates from /auth/me and does not read a second origin', () => {
  assert.match(router, /refreshFromAuthMe/)
  assert.match(router, /weknora_token/)
  assert.doesNotMatch(router, /postMessage\([^)]*token/)
  assert.match(app, /\/auth\/me|getCurrentUser|refreshFromAuthMe/)
  assert.match(app, /oidc_result/)
})

test('full app router still owns the complete platform routes', () => {
  assert.match(fullRouter, /path: "agents"/)
  assert.match(fullRouter, /path: "settings"/)
  assert.match(fullRouter, /views\/platform\/index\.vue/)
})
