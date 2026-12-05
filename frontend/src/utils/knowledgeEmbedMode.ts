/**
 * Knowledge Embed app identity. Set only from knowledge-embed-main.ts.
 * Existing full-app and Agent Chat embed entries must not call this.
 */
export const KNOWLEDGE_EMBED_WINDOW_FLAG = '__WEKNORA_KNOWLEDGE_EMBED__' as const

export const KNOWLEDGE_EMBED_AUTH_CHANNEL = 'weknora-knowledge-embed-auth' as const

export const KNOWLEDGE_EMBED_AUTH_EVENT = 'auth-changed' as const

export function markKnowledgeEmbedApp(): void {
  if (typeof window === 'undefined') return
  ;(window as Window & { [KNOWLEDGE_EMBED_WINDOW_FLAG]?: boolean })[KNOWLEDGE_EMBED_WINDOW_FLAG] = true
}

export function isKnowledgeEmbedApp(): boolean {
  if (typeof window === 'undefined') return false
  return !!(window as Window & { [KNOWLEDGE_EMBED_WINDOW_FLAG]?: boolean })[KNOWLEDGE_EMBED_WINDOW_FLAG]
}

export function isEmbeddedInIframe(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}
