export type KnowledgeEmbedOriginErrorCode =
  | 'FRAME_ORIGIN_CONFIG_EMPTY'
  | 'FRAME_ORIGIN_CONFIG_INVALID'

export type KnowledgeEmbedOriginValidation =
  | { ok: true; origins: string[] }
  | { ok: false; code: KnowledgeEmbedOriginErrorCode; origin?: string }

const ORIGIN_RE = /^https?:\/\/[A-Za-z0-9.-]+(?::\d{1,5})?$/

/**
 * CSP frame-ancestors allowlist for Knowledge Embed (8089).
 * Allowed Origins 格式只能为 scheme://hostname[:port]。
 * 禁止 *、path、query、fragment、userinfo 和空值。
 */
export function parseKnowledgeEmbedAllowedOrigins(text: string): string[] {
  return text
    .trim()
    .split(/[\s]+/)
    .map((item) => item.trim())
    .filter(Boolean)
}

export function validateKnowledgeEmbedAllowedOrigins(text: string): KnowledgeEmbedOriginValidation {
  const origins = parseKnowledgeEmbedAllowedOrigins(text)
  if (origins.length === 0) {
    return { ok: false, code: 'FRAME_ORIGIN_CONFIG_EMPTY' }
  }
  for (const origin of origins) {
    if (origin.includes('*') || !ORIGIN_RE.test(origin)) {
      return { ok: false, code: 'FRAME_ORIGIN_CONFIG_INVALID', origin }
    }
    try {
      const url = new URL(origin)
      if (
        (url.protocol !== 'http:' && url.protocol !== 'https:') ||
        url.username ||
        url.password ||
        (url.pathname !== '' && url.pathname !== '/') ||
        url.search ||
        url.hash
      ) {
        return { ok: false, code: 'FRAME_ORIGIN_CONFIG_INVALID', origin }
      }
    } catch {
      return { ok: false, code: 'FRAME_ORIGIN_CONFIG_INVALID', origin }
    }
  }
  return { ok: true, origins }
}

export function knowledgeEmbedFrameAncestors(origins: string[]): string {
  return origins.join(' ')
}
