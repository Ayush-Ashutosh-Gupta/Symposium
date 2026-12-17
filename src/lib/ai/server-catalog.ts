import "server-only";

import { automaticModelId } from "@/lib/ai/config";
import { readGatewayConfig } from "@/lib/ai/gateway";
import {
  buildCatalog,
  publicChoices,
  resolveEntry,
  type ModelChoice,
  type ModelEntry,
} from "@/lib/ai/catalog-pure";

/**
 * Server-side Symposium-AI model catalog.
 *
 * The upstream model list is fetched and cleaned on the server. Browsers
 * receive only opaque keys and neutral labels; raw model ids never leave
 * this module.
 */

const CACHE_TTL_MS = 10 * 60_000;
// Keep the catalog lookup short so a slow upstream list never eats the
// request's generation budget. Unknown keys fall back to the default chain.
const FETCH_TIMEOUT_MS = 2_500;

type Cache = { at: number; entries: ModelEntry[] };

let cache: Cache | null = null;

function isRawList(payload: unknown): payload is { data: unknown[] } {
  return (
    typeof payload === "object" &&
    payload !== null &&
    "data" in payload &&
    Array.isArray((payload as { data: unknown }).data)
  );
}

async function fetchEntries(now: number): Promise<ModelEntry[]> {
  if (cache && now - cache.at < CACHE_TTL_MS) return cache.entries;

  const config = readGatewayConfig();
  const base = config.endpoint.replace(/\/chat\/completions$/, "");
  const url = `${base}/models`;
  const headers: Record<string, string> = { Accept: "application/json" };
  const key = config.keys[0];
  if (key) headers.Authorization = `Bearer ${key}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers,
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return cache?.entries ?? [];
    const payload: unknown = await response.json();
    const list = isRawList(payload) ? payload.data : payload;
    const auto = automaticModelId();
    const entries = buildCatalog(list).filter((entry) => entry.id !== auto);
    cache = { at: now, entries };
    return entries;
  } catch {
    return cache?.entries ?? [];
  } finally {
    clearTimeout(timer);
  }
}

/** Opaque choices for the profile picker. Never includes raw ids. */
export async function listModelChoices(): Promise<ModelChoice[]> {
  const entries = await fetchEntries(Date.now());
  return publicChoices(entries);
}

/**
 * Resolve an opaque key to a raw id on the server. An unknown or empty key
 * returns "" so the gateway uses its configured default chain.
 */
export async function resolveCatalogModel(key: string): Promise<string> {
  if (!key) return "";
  const entries = await fetchEntries(Date.now());
  return resolveEntry(entries, key) || "";
}

/**
 * Resolve a key chosen by the browser, falling back to the request cookie
 * when the body has no key. Unknown keys are ignored, not an error.
 */
export async function resolveRequestedModel(
  bodyKey: string | null | undefined,
  cookieKey: string,
): Promise<string> {
  const key = (bodyKey ?? "").trim() || cookieKey;
  if (!key) return "";
  return resolveCatalogModel(key);
}

export function clearCatalogCacheForTests(): void {
  cache = null;
}
