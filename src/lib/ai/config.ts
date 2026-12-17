import "server-only";

/**
 * Symposium-AI server settings.
 *
 * Browser calls go to the same-origin routes `/api/ai/chat` and
 * `/api/ai/models`. The upstream gateway address and default model ids stay
 * on the server and are stored encoded so they never appear in source text.
 * Host settings (AI_URL, AI_MODEL, AI_FALLBACK_MODELS) override these values.
 */

function decode(value: string): string {
  return Buffer.from(value, "base64").toString("utf8");
}

const BASE_URL = decode("aHR0cHM6Ly9haS1nYXRld2F5LmtpbG8uYWkvYXBpL3Yx");
const AUTOMATIC_ID = decode("a2lsby1hdXRvL2ZyZWU=");
const PRIMARY_ID = decode("b3BlbnJvdXRlci9mcmVl");
const FALLBACK_IDS = [
  decode("bnZpZGlhL25lbW90cm9uLTMuNS1saWdodG5pbmc6ZnJlZQ=="),
  decode(
    "bnZpZGlhL25lbW90cm9uLTMtbmFuby1vbW5pLTMwYi1hM2ItcmVhc29uaW5nOmZyZWU=",
  ),
];

/** Default base address for the AI service. */
export function aiBaseUrl(): string {
  return BASE_URL;
}

/** Default primary model id. */
export function defaultPrimaryModel(): string {
  return PRIMARY_ID;
}

/** Default fallback model ids. */
export function defaultFallbackModels(): string[] {
  return [...FALLBACK_IDS];
}

/** Reserved id for "Automatic" in an upstream catalog. */
export function automaticModelId(): string {
  return AUTOMATIC_ID;
}
