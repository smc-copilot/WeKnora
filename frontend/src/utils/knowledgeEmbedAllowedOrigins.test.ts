import assert from 'node:assert/strict'
import test from 'node:test'
import {
  validateKnowledgeEmbedAllowedOrigins,
  knowledgeEmbedFrameAncestors,
} from './knowledgeEmbedAllowedOrigins'

test('A-SEC-001 accepts the golden Octop origin and other precise origins', () => {
  const result = validateKnowledgeEmbedAllowedOrigins('http://ai.superic.com:8092 https://octop.example.com')
  assert.equal(result.ok, true)
  if (result.ok) {
    assert.deepEqual(result.origins, ['http://ai.superic.com:8092', 'https://octop.example.com'])
    assert.equal(knowledgeEmbedFrameAncestors(result.origins), 'http://ai.superic.com:8092 https://octop.example.com')
    assert.equal(result.origins.includes('*'), false)
  }
})

test('A-SEC-002 rejects empty, wildcard, path, query, fragment and userinfo origins', () => {
  assert.equal(validateKnowledgeEmbedAllowedOrigins('').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('   ').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('*').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('http://ai.superic.com:8092 *').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('https://shop.example.com/path').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('https://user@shop.example.com').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('https://shop.example.com?q=1').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('https://shop.example.com#x').ok, false)
  assert.equal(validateKnowledgeEmbedAllowedOrigins('ftp://shop.example.com').ok, false)
  const empty = validateKnowledgeEmbedAllowedOrigins('')
  assert.equal(empty.ok, false)
  if (!empty.ok) assert.equal(empty.code, 'FRAME_ORIGIN_CONFIG_EMPTY')
  const invalid = validateKnowledgeEmbedAllowedOrigins('*')
  assert.equal(invalid.ok, false)
  if (!invalid.ok) assert.equal(invalid.code, 'FRAME_ORIGIN_CONFIG_INVALID')
})
