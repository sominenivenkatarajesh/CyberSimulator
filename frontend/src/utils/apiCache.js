// Lightweight per-session in-memory API cache with TTL, SWR peek, and in-flight deduplication.
const CACHE_STORE = new Map();
const INFLIGHT_MAP = new Map();

function getUserScope() {
  try {
    const token = sessionStorage.getItem('cyber_token') || '';
    if (token) return token.slice(-16);
    const rawUser = sessionStorage.getItem('cyber_active_user');
    if (rawUser) {
      const parsed = JSON.parse(rawUser);
      if (parsed?.username) return `u:${parsed.username}`;
    }
  } catch {}
  return 'anon';
}

function scopedKey(key) {
  return `${getUserScope()}::${key}`;
}

export function peekCache(key, { ttlMs = 60000, staleMs = 300000 } = {}) {
  const sk = scopedKey(key);
  const entry = CACHE_STORE.get(sk);
  if (!entry) return null;
  const ageMs = Date.now() - entry.fetchedAt;
  if (ageMs > staleMs) {
    CACHE_STORE.delete(sk);
    return null;
  }
  return {
    data: entry.data,
    fetchedAt: entry.fetchedAt,
    ageMs,
    isFresh: ageMs <= ttlMs,
  };
}

export function setCachedEntry(key, data) {
  const sk = scopedKey(key);
  CACHE_STORE.set(sk, { data, fetchedAt: Date.now() });
}

export async function revalidateCache(key, fetcher, { ttlMs = 60000, force = false } = {}) {
  const sk = scopedKey(key);
  if (!force) {
    const entry = CACHE_STORE.get(sk);
    if (entry && Date.now() - entry.fetchedAt <= ttlMs) {
      return { data: entry.data, fromCache: true };
    }
  }

  if (INFLIGHT_MAP.has(sk)) {
    const data = await INFLIGHT_MAP.get(sk);
    return { data, fromCache: false };
  }

  const reqPromise = Promise.resolve()
    .then(() => fetcher())
    .then((data) => {
      if (data !== undefined && data !== null) {
        CACHE_STORE.set(sk, { data, fetchedAt: Date.now() });
      }
      return data;
    })
    .finally(() => {
      INFLIGHT_MAP.delete(sk);
    });

  INFLIGHT_MAP.set(sk, reqPromise);
  const data = await reqPromise;
  return { data, fromCache: false };
}

export function invalidateCache(prefix) {
  const scopePrefix = `${getUserScope()}::${prefix}`;
  for (const k of CACHE_STORE.keys()) {
    if (k.startsWith(scopePrefix)) {
      CACHE_STORE.delete(k);
    }
  }
}

export function clearApiCache() {
  CACHE_STORE.clear();
  INFLIGHT_MAP.clear();
}
