import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isKnowledgeEmbedApp,
  markKnowledgeEmbedApp,
  KNOWLEDGE_EMBED_WINDOW_FLAG,
} from './knowledgeEmbedMode'

test('knowledge embed flag is off by default and set only when marked', () => {
  const previous = (globalThis as { window?: unknown }).window
  const stub = {} as { [KNOWLEDGE_EMBED_WINDOW_FLAG]?: boolean }
  ;(globalThis as { window: typeof stub }).window = stub
  try {
    assert.equal(isKnowledgeEmbedApp(), false)
    markKnowledgeEmbedApp()
    assert.equal(isKnowledgeEmbedApp(), true)
    assert.equal(stub[KNOWLEDGE_EMBED_WINDOW_FLAG], true)
  } finally {
    if (previous === undefined) {
      delete (globalThis as { window?: unknown }).window
    } else {
      ;(globalThis as { window: unknown }).window = previous
    }
  }
})
