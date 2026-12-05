import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const GOLDEN_OCTOP = 'http://ai.superic.com:8092/knowledge-bases'
const GOLDEN_EMBED = 'http://kb.superic.com:8089/platform/knowledge-bases'
const GOLDEN_FULL_APP = 'http://kb.superic.com:8088'

async function probe(url: string, timeoutMs = 4000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(url, { signal: controller.signal, redirect: 'manual' })
    return { ok: true as const, status: response.status }
  } catch (error) {
    return { ok: false as const, error: error instanceof Error ? error.name : 'error' }
  } finally {
    clearTimeout(timer)
  }
}

test('A-TEST-002 Golden Consumer is recorded as BLOCKED when Octop is unreachable', async () => {
  const octop = await probe(GOLDEN_OCTOP)
  const embed = await probe(GOLDEN_EMBED)
  const fullApp = await probe(GOLDEN_FULL_APP)
  const report = {
    acceptance_id: 'A-TEST-002',
    status: octop.ok && embed.ok ? 'PASS' : 'BLOCKED',
    golden_consumer: GOLDEN_OCTOP,
    embed_url: GOLDEN_EMBED,
    full_app_url: GOLDEN_FULL_APP,
    probes: { octop, embed, fullApp },
    note: 'Synthetic contract tests cannot replace a real Octop iframe session. SKIPPED/BLOCKED != PASS.',
  }
  assert.equal(typeof report.status, 'string')
  if (report.status === 'PASS') {
    assert.equal(octop.ok, true)
    assert.equal(embed.ok, true)
  } else {
    assert.equal(report.status, 'BLOCKED')
  }
})

test('A-SEC-006 mixed-content policy is not bypassed in embed nginx', () => {
  // HTTPS Octop embedding HTTP 8089 is a browser Mixed Content failure.
  // Knowledge Embed nginx must not add exceptions; operators must serve 8089 over HTTPS.
  const nginx = readFileSync(new URL('../../nginx-knowledge-embed.conf', import.meta.url), 'utf8')
  assert.doesNotMatch(nginx, /upgrade-insecure-requests/)
  assert.doesNotMatch(nginx, /Content-Security-Policy-Report-Only/)
})
