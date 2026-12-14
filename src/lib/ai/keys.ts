/**
 * Symposium-AI key rotation (in memory only).
 *
 * Keys come from five server-only settings, `LiteRouter_1` to
 * `LiteRouter_5`, in that order. Any subset works: missing names are
 * skipped and the rest still pool. When none of the five is set, the old
 * `AI_KEYS` (comma-separated) and `AI_KEY` names still work. At most 5
 * keys are used. When a key is told to slow down
 * (HTTP 429) or the service errors (HTTP 500), that key cools down for the
 * time the service asks for (Retry-After), or 60 seconds by default, and
 * the next key is tried. The same key is never picked twice in a row.
 *
 * Cooldowns live in this process's memory only. They reset when the server
 * restarts. This is deliberate: for 5 to 20 people, no database, no quota
 * bookkeeping, nothing extra to keep in sync.
 *
 * This module is free of React and DOM code so tests can import it.
 */

export const MAX_KEYS = 5;
export const DEFAULT_COOLDOWN_MS = 60_000;

/** The five pooled settings, in the order they are used. Never renamed. */
export const POOL_ENV_NAMES = [
  "LiteRouter_1",
  "LiteRouter_2",
  "LiteRouter_3",
  "LiteRouter_4",
  "LiteRouter_5",
] as const;

/** Older names, still read when none of the five is set. */
const LEGACY_ENV_NAMES = ["AI_KEYS", "AI_KEY"] as const;

/** Read and clean the configured keys: trim, drop empties, cap at 5. */
export function parseKeys(raw: string | undefined): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const keys: string[] = [];
  for (const part of raw.split(",")) {
    const key = part.trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    keys.push(key);
    if (keys.length >= MAX_KEYS) break;
  }
  return keys;
}

export type KeyPoolState = {
  /** Index of the next key to try. */
  cursor: number;
  /** Index of the key used by the last call, so it is never repeated. */
  lastUsed: number;
  /** Per-key timestamp (ms) until which the key is cooling down. */
  cooldownUntil: number[];
};

/**
 * Pick the next usable key. Keys that are still cooling down are skipped.
 * Returns the key index, or -1 when every key is cooling down (or there
 * are no keys). `now` is injectable for tests.
 */
export function pickKey(
  state: KeyPoolState,
  count: number,
  now: number = Date.now(),
): number {
  if (count <= 0) return -1;
  // One full turn at most, so a fully cooling pool cannot spin forever.
  // The last-used key is never picked again, even if it is the only one
  // left: a busy answer then beats re-using a key that just failed.
  for (let step = 0; step < count; step += 1) {
    const index = (state.cursor + step) % count;
    if (index === state.lastUsed && count > 1) continue;
    if ((state.cooldownUntil[index] ?? 0) > now) continue;
    state.cursor = (index + 1) % count;
    state.lastUsed = index;
    return index;
  }
  return -1;
}

/** Cool a key down for `ms` from `now`. The key is not picked until then. */
export function coolDown(
  state: KeyPoolState,
  index: number,
  ms: number,
  now: number = Date.now(),
): void {
  state.cooldownUntil[index] = now + Math.max(0, ms);
}

/** Parse a Retry-After header (seconds or HTTP date) into milliseconds. */
export function retryAfterMs(
  header: string | null,
  now: number = Date.now(),
): number {
  if (!header) return DEFAULT_COOLDOWN_MS;
  const seconds = Number(header.trim());
  if (Number.isFinite(seconds) && seconds >= 0) {
    // A useless "0" would retry instantly; fall back to the default.
    return seconds > 0 ? Math.round(seconds * 1000) : DEFAULT_COOLDOWN_MS;
  }
  const when = Date.parse(header);
  if (Number.isFinite(when)) {
    const ms = when - now;
    return ms > 0 ? ms : DEFAULT_COOLDOWN_MS;
  }
  return DEFAULT_COOLDOWN_MS;
}

function createState(): KeyPoolState {
  return { cursor: 0, lastUsed: -1, cooldownUntil: [] };
}

/** The one process-wide pool. Server restarts reset it, by design. */
export const keyPool: KeyPoolState = createState();

/** Test helper: wipe every cooldown and rewind the cursor. */
export function resetKeyPool(): void {
  keyPool.cursor = 0;
  keyPool.lastUsed = -1;
  keyPool.cooldownUntil = [];
}

/**
 * The pooled keys from an environment map: the five named settings in
 * order, else the old names. Missing names are skipped, never an error.
 */
export function readEnvKeys(env: Record<string, string | undefined>): string[] {
  const named: string[] = [];
  for (const name of POOL_ENV_NAMES) {
    const value = env[name]?.trim();
    if (value) named.push(value);
  }
  const pooled = parseKeys(named.join(","));
  if (pooled.length > 0) return pooled;
  for (const name of LEGACY_ENV_NAMES) {
    const legacy = parseKeys(env[name]);
    if (legacy.length > 0) return legacy;
  }
  return [];
}

/** Keys currently configured on the server. Never sent to the browser. */
export function readKeys(): string[] {
  return readEnvKeys(process.env as Record<string, string | undefined>);
}

/**
 * Pick the next key to try, or null when no key can be used right now.
 * Advances the pool, so consecutive calls walk the keys in order and
 * never pick the same key twice in a row.
 */
export function nextKey(): { key: string; index: number } | null {
  const keys = readKeys();
  const index = pickKey(keyPool, keys.length);
  if (index < 0) return null;
  return { key: keys[index], index };
}

/** Mark a key as cooling down after a 429/500 answer. */
export function cooldownKey(
  index: number,
  retryAfterHeader: string | null,
): void {
  coolDown(keyPool, index, retryAfterMs(retryAfterHeader));
}
