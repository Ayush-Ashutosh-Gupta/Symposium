const STORAGE_KEY = "symposium:kilo-models:v1";
const SELECTED_KEY = "symposium:kilo-model:v1";
const MODELS_URL = "https://ai-gateway.kilo.ai/api/v1/models";

export type StoredModels = { date: string; raw: unknown };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function readStoredModels(): StoredModels | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredModels;
    if (!parsed || typeof parsed.date !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeStoredModels(raw: unknown): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ date: today(), raw } as StoredModels),
    );
  } catch {
    // ignore
  }
}

export async function fetchKiloModels(): Promise<unknown | null> {
  try {
    const response = await fetch(MODELS_URL, {
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

/** Returns the raw payload, refreshing once per day. Falls back to stored or null. */
export async function ensureKiloModels(): Promise<unknown | null> {
  const stored = readStoredModels();
  const isNewDay = !stored || stored.date !== today();
  if (isNewDay) {
    const fresh = await fetchKiloModels();
    if (fresh) {
      writeStoredModels(fresh);
      return fresh;
    }
    // fetch failed: keep stored if any
    return stored ? stored.raw : null;
  }
  return stored!.raw;
}

export function getSelectedModelId(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(SELECTED_KEY) || "";
  } catch {
    return "";
  }
}

export function setSelectedModelId(id: string): void {
  if (typeof window === "undefined") return;
  try {
    if (!id || id === "kilo-auto/free") {
      window.localStorage.removeItem(SELECTED_KEY);
    } else {
      window.localStorage.setItem(SELECTED_KEY, id);
    }
  } catch {
    // ignore
  }
}

export function resolveModelId(): string {
  const selected = getSelectedModelId();
  return selected || "kilo-auto/free";
}
