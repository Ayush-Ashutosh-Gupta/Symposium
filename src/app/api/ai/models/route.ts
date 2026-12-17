import { AI_ERROR_HTTP_STATUS, AI_ERROR_MESSAGES } from "@/lib/ai/messages";
import { listModelChoices } from "@/lib/ai/server-catalog";
import { modelFromCookieHeader } from "@/lib/ai/model-choice";

/**
 * GET /api/ai/models
 *
 * Reply: { "ok": true, "choices": [{ "key": "...", "label": "..." }],
 *          "selected": "<opaque key or empty>" }
 *
 * Only opaque keys and neutral labels leave the server. The upstream model
 * list and raw model ids stay in the server catalog.
 */

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Content-Type-Options": "nosniff",
      ...extraHeaders,
    },
  });
}

function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get("origin");
  if (!origin) return true;
  const host = (headers.get("x-forwarded-host") || headers.get("host") || "")
    .split(",")[0]
    ?.trim()
    .toLowerCase();
  if (!host) return true;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

export async function GET(request: Request): Promise<Response> {
  if (!isSameOrigin(request.headers)) {
    return jsonResponse(
      {
        ok: false,
        code: "bad_request",
        message: AI_ERROR_MESSAGES.bad_request,
      },
      AI_ERROR_HTTP_STATUS.bad_request,
    );
  }
  try {
    const choices = await listModelChoices();
    const selected = modelFromCookieHeader(request.headers.get("cookie"));
    return jsonResponse({ ok: true, choices, selected }, 200);
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: "internal_error",
        message: AI_ERROR_MESSAGES.internal_error,
      },
      AI_ERROR_HTTP_STATUS.internal_error,
    );
  }
}

export function POST(): Response {
  return new Response(
    JSON.stringify({
      ok: false,
      code: "bad_request",
      message: AI_ERROR_MESSAGES.bad_request,
    }),
    {
      status: 405,
      headers: {
        Allow: "GET",
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}
