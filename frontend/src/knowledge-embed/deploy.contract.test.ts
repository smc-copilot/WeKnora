import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, '../../..')
const frontendRoot = join(here, '../..')

function readRepo(relative: string) {
  return readFileSync(join(repoRoot, relative), 'utf8')
}

function readFrontend(relative: string) {
  return readFileSync(join(frontendRoot, relative), 'utf8')
}

test('A-UI-002 default vite build still lists only index.html and embed.html', () => {
  const vite = readFrontend('vite.config.ts')
  assert.match(vite, /WEKNORA_BUILD_TARGET/)
  assert.match(vite, /knowledge-embed\.html/)
  assert.match(vite, /main: resolve\(__dirname, 'index\.html'\)/)
  assert.match(vite, /embed: resolve\(__dirname, 'embed\.html'\)/)
  assert.match(vite, /BUILD_TARGET_INVALID/)
  assert.match(vite, /!hostId\.includes\('knowledge-embed'\)/)
})

test('A-SEC-001/003 knowledge embed nginx sets frame-ancestors and omits XFO SAMEORIGIN/DENY', () => {
  const embedNginx = readFrontend('nginx-knowledge-embed.conf')
  const fullNginx = readFrontend('nginx.conf')
  assert.match(embedNginx, /frame-ancestors \$\{KB_EMBED_FRAME_ANCESTORS\}/)
  assert.doesNotMatch(embedNginx, /X-Frame-Options/)
  assert.doesNotMatch(embedNginx, /frame-ancestors \*/)
  assert.match(embedNginx, /try_files \$uri \$uri\/ \/knowledge-embed\.html/)
  assert.match(embedNginx, /location \/api\//)
  assert.match(embedNginx, /location = \/files/)
  assert.match(embedNginx, /location \^~ \/files\//)
  assert.match(embedNginx, /location \^~ \/r\//)
  assert.match(embedNginx, /location \^~ \/pdfjs\//)
  assert.doesNotMatch(embedNginx, /location \^~ \/mcp\//)
  assert.doesNotMatch(embedNginx, /location \^~ \/embed\//)
  assert.doesNotMatch(embedNginx, /sandbox\/\(terminal\|desktop\)/)
  assert.match(fullNginx, /X-Frame-Options "SAMEORIGIN"/)
})

test('A-API-001 embed entrypoint fail-closes empty or wildcard origins', () => {
  const entry = readFrontend('docker-entrypoint-knowledge-embed.sh')
  assert.match(entry, /FRAME_ORIGIN_CONFIG_EMPTY/)
  assert.match(entry, /FRAME_ORIGIN_CONFIG_INVALID/)
  assert.match(entry, /FRAME_POLICY_HEADER_CONFLICT/)
  assert.match(entry, /WEKNORA_KB_EMBED_ALLOWED_ORIGINS/)
  assert.match(entry, /APP_HOST=\$\{WEKNORA_KB_EMBED_APP_HOST/)
})

test('A-DEPLOY-001/002/003 compose profile is opt-in and default frontend is unchanged', () => {
  const compose = readRepo('docker-compose.yml')
  const smc = readRepo('deploy-docs/docker-compose.smc.yml')
  const frontendBlock = compose.slice(compose.indexOf('  frontend:'), compose.indexOf('  frontend-knowledge-embed:'))
  assert.match(frontendBlock, /container_name: WeKnora-frontend/)
  assert.doesNotMatch(frontendBlock, /profiles:/)
  assert.match(compose, /frontend-knowledge-embed:/)
  assert.match(compose, /profiles:\n      - knowledge-embed/)
  assert.match(compose, /target: knowledge-embed/)
  assert.match(compose, /WEKNORA_KB_EMBED_PORT:-8089/)
  assert.match(compose, /smc-weknora-knowledge-embed:/)
  assert.doesNotMatch(compose, /postgres-knowledge-embed/)
  assert.match(smc, /smc-weknora-frontend-knowledge-embed/)
  assert.match(smc, /WEKNORA_KB_EMBED_PORT:-8089/)
})

test('A-OPS-001 wk.sh embed commands do not stop the full app', () => {
  const wk = readRepo('deploy-docs/wk.sh')
  assert.match(wk, /embed-up/)
  assert.match(wk, /embed-stop/)
  assert.match(wk, /embed-restart/)
  assert.match(wk, /embed-recreate/)
  assert.match(wk, /embed-logs/)
  assert.match(wk, /embed-health/)
  assert.match(wk, /embed-build/)
  assert.match(wk, /embed-rollback/)
  assert.match(wk, /FULL_APP_CHANGED_UNEXPECTEDLY/)
  assert.match(wk, /BACKEND_NOT_HEALTHY/)
  assert.match(wk, /EMBED_PORT_IN_USE/)
  assert.match(wk, /--no-deps "\$EMBED_SERVICE"/)
  assert.match(wk, /--profile knowledge-embed/)
  const defaultUp = wk.match(/^\s*up\)\s+.+$/m)?.[0] || ''
  assert.match(defaultUp, /up -d --no-build/)
  assert.doesNotMatch(defaultUp, /knowledge-embed/)
  const defaultBuild = wk.match(/^\s*build\)\s+.+$/m)?.[0] || ''
  assert.match(defaultBuild, /build app frontend docreader/)
  assert.doesNotMatch(defaultBuild, /frontend-knowledge-embed/)
})

test('A-DEPLOY-003 Dockerfile default last stage remains the full app runtime', () => {
  const dockerfile = readFrontend('Dockerfile')
  assert.match(dockerfile, /AS knowledge-embed-builder/)
  assert.match(dockerfile, /AS knowledge-embed/)
  assert.match(dockerfile, /docker-entrypoint-knowledge-embed\.sh/)
  const lastFrom = [...dockerfile.matchAll(/^FROM /gm)].pop()?.[0]
  assert.equal(lastFrom, 'FROM ')
  const stages = dockerfile.split(/^FROM /m).slice(1)
  const last = stages[stages.length - 1]
  assert.match(last, /nginx\.conf/)
  assert.match(last, /docker-entrypoint\.sh/)
  assert.doesNotMatch(last, /nginx-knowledge-embed/)
})

test('A-TEST-003 full app and Agent Chat embed entries are unmodified in behavior', () => {
  const main = readFrontend('src/main.ts')
  const embedMain = readFrontend('src/embed-main.ts')
  const indexHtml = readFrontend('index.html')
  const embedHtml = readFrontend('embed.html')
  assert.doesNotMatch(main, /knowledge-embed/)
  assert.doesNotMatch(embedMain, /knowledge-embed/)
  assert.match(embedMain, /\/embed\/:channelId/)
  assert.match(indexHtml, /src\/main\.ts/)
  assert.match(embedHtml, /src\/embed-main\.ts/)
})

test('A-SEC-004 knowledge embed sources do not put tokens in URLs or event payloads', () => {
  const files = [
    readFrontend('src/utils/knowledgeEmbedAuthSync.ts'),
    readFrontend('src/KnowledgeEmbedApp.vue'),
    readFrontend('src/views/knowledge-embed/EmbedAuthRequired.vue'),
    readFrontend('src/router/knowledge-embed.ts'),
  ].join('\n')
  assert.doesNotMatch(files, /postMessage\([^)]*token/)
  assert.doesNotMatch(files, /location\.hash.*token/)
  assert.doesNotMatch(files, /searchParams.*token=/)
  assert.match(files, /createKnowledgeEmbedAuthSignal|type: KNOWLEDGE_EMBED_AUTH_EVENT/)
})
