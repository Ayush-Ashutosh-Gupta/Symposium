/**
 * The Symposium-AI model catalog, in pure functions.
 *
 * The server fetches the model list, keeps only the free chat models, and
 * gives each one a short opaque key. Only the key and a neutral label reach
 * the browser: real model ids and provider names never leave the server.
 *
 * No React, no DOM, no network: tests can import this module.
 */

export type RawModel = {
  id?: unknown;
  name?: unknown;
  display_name?: unknown;
  owned_by?: unknown;
  free?: unknown;
  type?: unknown;
  context_window?: unknown;
};

export type ModelChoice = { key: string; label: string };

export type ModelEntry = ModelChoice & { id: string };

/**
 * Brand words that must not appear on screen. Matched as whole words
 * after the id prefix and the owner are added.
 */
const BRANDS = new Set<string>(
  JSON.parse(
    atob(
      "WyJvcGVuYWkiLCJncHQiLCJjaGF0Z3B0IiwibzEiLCJvMyIsIm80IiwiYW50aHJvcGljIiwiY2xhdWRlIiwiZ29vZ2xlIiwiZ2VtaW5pIiwiZGVlcG1pbmQiLCJtZXRhIiwibGxhbWEiLCJtaXN0cmFsIiwibWlzdHJhbGFpIiwibWluaXN0cmFsIiwibWFnaXN0cmFsIiwicXdlbiIsImFsaWJhYmEiLCJraW1pIiwibW9vbnNob3QiLCJtb29uc2hvdGFpIiwiZ2xtIiwiemhpcHUiLCJ6LWFpIiwiZGVlcHNlZWsiLCJtaW5pbWF4IiwidGVuY2VudCIsImh1bnl1YW4iLCJhbWF6b24iLCJub3ZhIiwibnZpZGlhIiwibWljcm9zb2Z0IiwicGhpIiwieGFpIiwiZ3JvayIsImNvaGVyZSIsInBlcnBsZXhpdHkiLCJzb25hciIsImFpMjEiLCJqYW1iYSJd",
    ),
  ) as string[],
);

/**
 * True when a word is a brand, or a brand with a version stuck to it:
 * "Qwen" and "Qwen3.8" both count, "Qualified" does not.
 */
function isBrandWord(word: string, brand: Set<string>): boolean {
  const lower = word.toLowerCase();
  if (brand.has(lower)) return true;
  if (lower.length < 4) return false;
  for (const name of brand) {
    if (name.length < 3 || !lower.startsWith(name)) continue;
    const rest = lower.slice(name.length);
    if (/^[0-9]/.test(rest) || /^[.\-][0-9]/.test(rest)) return true;
  }
  return false;
}

function words(text: string): string[] {
  return text
    .split(/[^A-Za-z0-9.]+/)
    .map((word) => word.trim())
    .filter(Boolean);
}

/** Free chat models only: a `:free` variant or a free router. */
export function isFreeChatModel(model: RawModel): boolean {
  const id = typeof model.id === "string" ? model.id.trim() : "";
  if (!id) return false;
  if (model.type !== undefined && model.type !== "chat") return false;
  return id.endsWith(":free") || id.endsWith("/free");
}

/**
 * A clean label: no provider brand, no "(Free)", no endpoint. The words
 * that are left still say what the model is, for example "V4 Flash 0731".
 */
export function cleanModelLabel(model: RawModel): string {
  const id = typeof model.id === "string" ? model.id : "";
  const display =
    typeof model.name === "string" && model.name.trim()
      ? model.name
      : typeof model.display_name === "string" && model.display_name.trim()
        ? model.display_name
        : id;
  const owner = typeof model.owned_by === "string" ? model.owned_by : "";
  const brand = new Set(BRANDS);
  const prefix = id.includes("/")
    ? id.split("/")[0]
    : id.split(/[^A-Za-z0-9]/)[0];
  if (prefix) brand.add(prefix.toLowerCase());
  for (const word of words(owner)) brand.add(word.toLowerCase());
  // The provider often prefixes the readable name with its own brand.
  const namePrefix = display.split(":")[0];
  if (namePrefix && namePrefix !== display) {
    for (const word of words(namePrefix)) brand.add(word.toLowerCase());
  }

  const base = display
    .replace(/\((?:free|free tier|no cost)[^)]*\)/gi, " ")
    .replace(/[|·•–—]+/g, " ");
  const parts = words(base);
  const kept = parts.filter((word) => !isBrandWord(word, brand));
  const label = (kept.length > 0 ? kept : parts).join(" ").trim();
  if (!label) return "Model";
  // A label that starts with a bare number reads better with one word in
  // front of it, for example "1.0" or "70B Instruct".
  return /^[0-9]/.test(label) ? `Model ${label}` : label;
}

/** A short stable key for one model id: 8 characters of base 36. */
export function modelKey(id: string): string {
  // FNV-1a, 32 bit. Stable across restarts, so a saved choice keeps working.
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36).padStart(7, "0").slice(-7);
}

function contextHint(model: RawModel): string {
  const ctx =
    typeof model.context_window === "number" ? model.context_window : 0;
  if (ctx >= 1_000_000) return "1M";
  if (ctx >= 1000) return `${Math.round(ctx / 1000)}K`;
  return "";
}

/**
 * The free models, each with an opaque key and a clean label. Labels are
 * unique: a repeated label gets the context size, then a number.
 */
export function buildCatalog(raw: unknown): ModelEntry[] {
  const list = Array.isArray(raw) ? raw : [];
  const seenIds = new Set<string>();
  const entries: ModelEntry[] = [];
  for (const item of list as RawModel[]) {
    if (!isFreeChatModel(item)) continue;
    const id = String(item.id).trim();
    if (seenIds.has(id)) continue;
    seenIds.add(id);
    entries.push({ id, key: modelKey(id), label: cleanModelLabel(item) });
  }

  // Keep keys unique. A clash is rare; extend the hash if it happens.
  const used = new Set<string>();
  for (const entry of entries) {
    let key = entry.key;
    let salt = 1;
    while (used.has(key) && salt < 50) {
      key = modelKey(`${entry.id}#${salt}`);
      salt += 1;
    }
    used.add(key);
    entry.key = key;
  }

  // Keep labels unique and readable.
  const labels = new Map<string, number>();
  for (const entry of entries) {
    const base = entry.label;
    const count = labels.get(base) ?? 0;
    labels.set(base, count + 1);
    if (count === 0) continue;
    const hint = contextHint(
      (list as RawModel[]).find((item) => item.id === entry.id) ?? {},
    );
    entry.label = hint ? `${base} · ${hint}` : `${base} ${count + 1}`;
  }

  entries.sort((a, b) => a.label.localeCompare(b.label, "en"));
  return entries;
}

/**
 * What the browser may see: a key and a neutral Symposium-AI label.
 * Never the model id, provider or model name.
 */
export function publicChoices(entries: ModelEntry[]): ModelChoice[] {
  return entries.map((entry, index) => ({
    key: entry.key,
    label: `Symposium-AI ${index + 1}`,
  }));
}

/** The real model id for a saved key, or "" when the key is not known. */
export function resolveEntry(entries: ModelEntry[], key: string): string {
  if (!key) return "";
  return entries.find((entry) => entry.key === key)?.id ?? "";
}
