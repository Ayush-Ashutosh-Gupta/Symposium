import "server-only";

/**
 * Symposium-AI server settings.
 *
 * This module is server-only. The base address and the model names never
 * reach the browser: no page, no HTML, no bundle. A server variable can
 * replace the base address and the default model, and then the default
 * here is not used.
 */

/** Default base address for the AI service. Server-only, never sent out. */
export const DEFAULT_AI_BASE_URL = "https://api.literouter.com/v1";

/**
 * Default model when the reader has picked none. It is one of the free
 * models; the catalog confirms it before use and falls back to the first
 * free model when it is gone.
 */
export const DEFAULT_AI_MODEL = "deepseek-v3.1:free";

/** Base address without a trailing slash. */
export function aiBaseUrl(): string {
  const raw = process.env.AI_URL?.trim();
  return (raw || DEFAULT_AI_BASE_URL).replace(/\/+$/, "");
}

/** Default model id. A picked model replaces it for that one draft. */
export function defaultModelId(): string {
  return process.env.AI_MODEL?.trim() || DEFAULT_AI_MODEL;
}
