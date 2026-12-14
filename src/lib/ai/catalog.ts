import "server-only";

import { cacheLife } from "next/cache";
import { aiBaseUrl, defaultModelId } from "@/lib/ai/config";
import {
  buildCatalog,
  publicChoices,
  resolveEntry,
  type ModelChoice,
  type ModelEntry,
} from "@/lib/ai/catalog-pure";
import { readKeys } from "@/lib/ai/keys";

/**
 * The free-model list, fetched on the server and cached.
 *
 * The list is made once and kept for an hour by the server cache, so the
 * phone never fetches it and a page load never waits on it twice. When the
 * list cannot be fetched, the result is an empty list and the caller shows
 * one quiet line. The app keeps using the default model.
 */

const TIMEOUT_MS = 6000;

async function fetchCatalog(): Promise<ModelEntry[]> {
  const key = readKeys()[0];
  if (!key) return [];
  try {
    const response = await fetch(`${aiBaseUrl()}/models`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    const list =
      payload && typeof payload === "object" && "data" in payload
        ? (payload as { data: unknown }).data
        : payload;
    return buildCatalog(list);
  } catch {
    return [];
  }
}

/** What the profile page shows: keys and clean labels only. Never throws. */
export async function modelChoices(): Promise<ModelChoice[]> {
  "use cache";
  cacheLife({ revalidate: 3600 });
  return publicChoices(await fetchCatalog());
}

/**
 * The real model id for a saved key. An unknown key means the default, so
 * a removed model never breaks a draft.
 */
export async function modelIdForKey(key: string): Promise<string> {
  "use cache";
  cacheLife({ revalidate: 3600 });
  if (!key) return defaultModelId();
  const entries = await fetchCatalog();
  return resolveEntry(entries, key) || defaultModelId();
}
