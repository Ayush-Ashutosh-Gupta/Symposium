import type { ModelChoice } from "@/lib/ai/catalog-pure";
import {
  browserModelChoice,
  parseModelKey,
  saveModelChoice,
} from "@/lib/ai/model-choice";

/**
 * Browser-side model choice.
 *
 * The picker asks the same-origin `/api/ai/models` route for opaque choices.
 * Only a short key is kept, in one cookie. Raw model ids never reach the
 * browser.
 */

const MODELS_URL = "/api/ai/models";

export async function fetchModelChoices(): Promise<ModelChoice[]> {
  try {
    const response = await fetch(MODELS_URL, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!response.ok) return [];
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== "object") return [];
    const choices = (payload as { choices?: unknown }).choices;
    if (!Array.isArray(choices)) return [];
    return choices.filter(
      (choice): choice is ModelChoice =>
        !!choice &&
        typeof choice === "object" &&
        typeof (choice as ModelChoice).key === "string" &&
        typeof (choice as ModelChoice).label === "string",
    );
  } catch {
    return [];
  }
}

/** The current opaque key from the cookie, or "" for Automatic. */
export function getSelectedModelId(): string {
  return browserModelChoice();
}

/** Save or clear the opaque key in the cookie. */
export function setSelectedModelId(key: string): void {
  saveModelChoice(parseModelKey(key));
}

/** The key sent with AI calls. Empty means the server default chain. */
export function resolveModelId(): string {
  return browserModelChoice();
}
