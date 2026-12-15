/**
 * Symposium-AI client settings.
 *
 * Every AI call goes out from the user's own browser. There is no server
 * proxy and no key. The endpoint and the default model are constants.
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
