/**
 * The reader's model choice, carried in one small cookie.
 *
 * Only an opaque key travels: the real model id stays on the server (see
 * `catalog.ts`). The cookie is read by the AI route to pick the model for
 * the next draft, and by the profile page to show the current choice.
 * No key set means the server default.
 *
 * This module has no React and no DOM code at the top level, so tests and
 * the server can import it.
 */

export const MODEL_COOKIE = "symposium_model";
export const MODEL_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

const MODEL_KEY = /^[a-z0-9]{4,16}$/;

/** A model key is a short lowercase code. Anything else means "default". */
export function parseModelKey(raw: string | null | undefined): string {
  const key = (raw ?? "").trim().toLowerCase();
  return MODEL_KEY.test(key) ? key : "";
}

/** Read one cookie value out of a raw Cookie header. No DOM needed. */
export function readCookie(
  header: string | null | undefined,
  name: string,
): string {
  if (!header) return "";
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== name) continue;
    return decodeURIComponent(part.slice(index + 1).trim());
  }
  return "";
}

/** The choice from this browser's cookies, or "" for the default. */
export function browserModelChoice(): string {
  if (typeof document === "undefined") return "";
  return parseModelKey(readCookie(document.cookie, MODEL_COOKIE));
}

/** The choice from a request's Cookie header, or "" for the default. */ export function modelFromCookieHeader(
  header: string | null | undefined,
): string {
  return parseModelKey(readCookie(header, MODEL_COOKIE));
}

/** Save the choice in this browser. Server code never calls this. */
export function saveModelChoice(key: string): void {
  if (typeof document === "undefined") return;
  const value = parseModelKey(key);
  const base = `${MODEL_COOKIE}=${value}; Path=/; Max-Age=${MODEL_COOKIE_MAX_AGE}; SameSite=Lax`;
  document.cookie = value
    ? base
    : `${MODEL_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`;
}
