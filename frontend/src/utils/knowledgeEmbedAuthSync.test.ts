import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createAuthRefreshCoalescer,
  createKnowledgeEmbedAuthSignal,
  isKnowledgeEmbedAuthSignal,
  isKnowledgeEmbedAuthStorageKey,
  knowledgeEmbedAuthSignalHasSecrets,
} from './knowledgeEmbedAuthSync'

test('A-AUTH-005 auth signal has no token fields', () => {
  const signal = createKnowledgeEmbedAuthSignal()
  assert.equal(signal.type, 'auth-changed')
  assert.equal('token' in signal, false)
  assert.equal(knowledgeEmbedAuthSignalHasSecrets(signal), false)
  assert.equal(isKnowledgeEmbedAuthSignal(signal), true)
  assert.equal(isKnowledgeEmbedAuthSignal({ type: 'auth-changed', token: 'secret' }), false)
  assert.equal(knowledgeEmbedAuthSignalHasSecrets({ type: 'auth-changed', token: 'abc' }), true)
  assert.equal(JSON.stringify(signal).includes('token'), false)
})

test('storage listener reacts only to auth cache keys or a full clear', () => {
  assert.equal(isKnowledgeEmbedAuthStorageKey('weknora_token'), true)
  assert.equal(isKnowledgeEmbedAuthStorageKey('weknora_refresh_token'), true)
  assert.equal(isKnowledgeEmbedAuthStorageKey(null), true)
  assert.equal(isKnowledgeEmbedAuthStorageKey('WeKnora_theme'), false)
})

test('A-AUTH-004 duplicate storage events coalesce to one refresh', async () => {
  let calls = 0
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  const run = createAuthRefreshCoalescer(async () => {
    calls += 1
    await pending
  })
  const first = run()
  const second = run()
  assert.equal(first, second)
  release()
  await first
  await second
  assert.equal(calls, 1)
  await run()
  assert.equal(calls, 2)
})
