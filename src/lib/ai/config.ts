/**
 * Symposium-AI client settings.
 *
 * Browser calls go to the same-origin route `/api/ai/chat`, never to the
 * upstream gateway. A real upstream model id only arrives from the model
 * picker; the route validates it and drops anything that is not free. The
 * constants here remain as the upstream defaults and the catalog source.
 */

/** Default base address for the AI service. */
export const DEFAULT_AI_BASE_URL = "https://ai-gateway.kilo.ai/api/v1";

/** Default model: Automatic. */
export const DEFAULT_AI_MODEL = "kilo-auto/free";

/** Base address without a trailing slash. */
export function aiBaseUrl(): string {
  return DEFAULT_AI_BASE_URL;
}

/** Default model id. */
export function defaultModelId(): string {
  return DEFAULT_AI_MODEL;
}
