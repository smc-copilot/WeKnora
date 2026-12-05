import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../../..')
const BASE = 'd9436aa9cbd0e1a8d03a6b682445bde7acfaad6f'

const FORBIDDEN = [
  'frontend/src/main.ts',
  'frontend/src/embed-main.ts',
  'frontend/index.html',
  'frontend/embed.html',
  'frontend/nginx.conf',
  'frontend/docker-entrypoint.sh',
  'frontend/nginx-api-proxy.conf',
  'frontend/nginx-http.conf',
  'migrations',
]

test('A-TEST-003 / A-PROJ-001 forbidden full-app files stay unchanged vs freeze SHA', () => {
  const changed = execSync(`git diff --name-only ${BASE} -- ${FORBIDDEN.join(' ')}`, {
    cwd: repoRoot,
    encoding: 'utf8',
  }).trim()
  assert.equal(changed, '', changed)
})

test('A-PROJ-001 branch records the freeze SHA as ancestor', () => {
  const head = execSync('git rev-parse HEAD', { cwd: repoRoot, encoding: 'utf8' }).trim()
  const mergeBase = execSync(`git merge-base ${BASE} HEAD`, { cwd: repoRoot, encoding: 'utf8' }).trim()
  assert.equal(mergeBase, BASE)
  assert.match(head, /^[0-9a-f]{40}$/)
})
