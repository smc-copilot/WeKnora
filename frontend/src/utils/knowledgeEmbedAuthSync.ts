import { KNOWLEDGE_EMBED_AUTH_CHANNEL, KNOWLEDGE_EMBED_AUTH_EVENT } from './knowledgeEmbedMode'

export type KnowledgeEmbedAuthSignal = {
  type: typeof KNOWLEDGE_EMBED_AUTH_EVENT
}

export function createKnowledgeEmbedAuthSignal(): KnowledgeEmbedAuthSignal {
  return { type: KNOWLEDGE_EMBED_AUTH_EVENT }
}

export function isKnowledgeEmbedAuthSignal(payload: unknown): payload is KnowledgeEmbedAuthSignal {
  if (!payload || typeof payload !== 'object') return false
  const record = payload as Record<string, unknown>
  if (record.type !== KNOWLEDGE_EMBED_AUTH_EVENT) return false
  return !('token' in record)
    && !('access_token' in record)
    && !('refresh_token' in record)
    && !('weknora_token' in record)
    && !('authorization' in record)
}

export function knowledgeEmbedAuthSignalHasSecrets(payload: unknown): boolean {
  if (!payload || typeof payload !== 'object') return true
  const record = payload as Record<string, unknown>
  const secretKeys = ['token', 'access_token', 'refresh_token', 'weknora_token', 'weknora_refresh_token', 'authorization', 'cookie']
  return secretKeys.some((key) => key in record && record[key] != null && record[key] !== '')
}

export const KNOWLEDGE_EMBED_AUTH_STORAGE_KEYS = ['weknora_token', 'weknora_refresh_token'] as const

export function isKnowledgeEmbedAuthStorageKey(key: string | null): boolean {
  if (key === null) return true
  return (KNOWLEDGE_EMBED_AUTH_STORAGE_KEYS as readonly string[]).includes(key)
}

export function postKnowledgeEmbedAuthSignal(): void {
  if (typeof window === 'undefined') return
  const signal = createKnowledgeEmbedAuthSignal()
  try {
    const channel = new BroadcastChannel(KNOWLEDGE_EMBED_AUTH_CHANNEL)
    channel.postMessage(signal)
    channel.close()
  } catch {
    // BroadcastChannel may be unavailable; storage events still apply.
  }
  try {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(signal, window.location.origin)
    }
  } catch {
    // Cross-origin opener access is ignored; no token is sent.
  }
}

export function createAuthRefreshCoalescer(refresh: () => Promise<void>) {
  let inFlight: Promise<void> | null = null
  return () => {
    if (inFlight) return inFlight
    inFlight = Promise.resolve()
      .then(() => refresh())
      .finally(() => {
        inFlight = null
      })
    return inFlight
  }
}
