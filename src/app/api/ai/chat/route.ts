import {
  gatewayFailureMessage,
  newRequestId,
  readGatewayConfig,
  runGatewayChat,
} from "@/lib/ai/gateway";
import { AI_ERROR_HTTP_STATUS, AI_ERROR_MESSAGES } from "@/lib/ai/messages";
import { modelFromCookieHeader, parseModelKey } from "@/lib/ai/model-choice";
import { resolveRequestedModel } from "@/lib/ai/server-catalog";

/**
 * POST /api/ai/chat
 *
 * Body: { "messages": [{ "role": "system" | "user", "content": "..." }],
 *         "model": "optional opaque model key" }
 * Reply: { "ok": true, "data": { ...json object }, "requestId": "..." }
 *    or: { "ok": false, "code": "...", "message": "...", "requestId": "..." }
 *
 * The upstream endpoint, optional keys, model chain and logs stay on the
 * server. The opaque key is resolved on the server. Errors and replies never
 * include the upstream endpoint, model id, key or wait.
 */

export const maxDuration = 60;

const MAX_BODY_BYTES = 160_000;

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  requestId: string,
  extraHeaders?: Record<string, string>,
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, max-age=0",
    "X-Request-Id": requestId,
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  };
  return new Response(JSON.stringify({ ...body, requestId }), {
    status,
    headers,
  });
}

function clientIdFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (
    headers.get("x-nf-client-connection-ip")?.trim() ||
    headers.get("x-real-ip")?.trim() ||
    "anonymous"
  );
}

function hostFromValue(value: string | null): string {
  const raw = (value ?? "").split(",")[0]?.trim();
  if (!raw) return "";
  try {
    return new URL(
      raw.includes("://") ? raw : `https://${raw}`,
    ).host.toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

/**
 * Accept the request when the browser Origin matches any host this deploy
 * answers on: the request URL, the forwarded host, the host header, or the
 * Netlify site URL. Proxies sometimes rewrite one of these, so a mismatch on
 * one header must not block a same-site call.
 */
function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  let originHost: string;
  try {
    originHost = new URL(origin).host.toLowerCase();
  } catch {
    return false;
  }
  if (!originHost) return true;
  // Browsers set Sec-Fetch-Site and scripts cannot change it. A reverse proxy
  // may replace Host headers, so trust a same-origin fetch signal in that case.
  if (
    request.headers.get("sec-fetch-site")?.trim().toLowerCase() ===
    "same-origin"
  ) {
    return true;
  }
  const candidates = new Set<string>();
  const add = (host: string) => {
    if (host) candidates.add(host);
  };
  try {
    add(new URL(request.url).host.toLowerCase());
  } catch {
    // Ignore an unparseable request URL.
  }
  add(hostFromValue(request.headers.get("x-forwarded-host")));
  add(hostFromValue(request.headers.get("host")));
  add(hostFromValue(request.headers.get("x-nf-site-url")));
  if (candidates.size === 0) return true;
  return candidates.has(originHost);
}

export async function POST(request: Request): Promise<Response> {
  const requestId = newRequestId();
  const config = readGatewayConfig();

  if (!isSameOrigin(request)) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "symposium-ai",
        event: "request.bad_origin",
        requestId,
      }),
    );
    return jsonResponse(
      {
        ok: false,
        code: "bad_request",
        message: AI_ERROR_MESSAGES.bad_request,
      },
      AI_ERROR_HTTP_STATUS.bad_request,
      requestId,
    );
  }

  const declaredLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return jsonResponse(
      {
        ok: false,
        code: "bad_request",
        message: AI_ERROR_MESSAGES.bad_request,
      },
      AI_ERROR_HTTP_STATUS.bad_request,
      requestId,
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: "bad_request",
        message: AI_ERROR_MESSAGES.bad_request,
      },
      AI_ERROR_HTTP_STATUS.bad_request,
      requestId,
    );
  }
  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse(
      {
        ok: false,
        code: "bad_request",
        message: AI_ERROR_MESSAGES.bad_request,
      },
      AI_ERROR_HTTP_STATUS.bad_request,
      requestId,
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: "bad_request",
        message: AI_ERROR_MESSAGES.bad_request,
      },
      AI_ERROR_HTTP_STATUS.bad_request,
      requestId,
    );
  }

  try {
    let body = rawBody;
    if (rawBody && typeof rawBody === "object" && !Array.isArray(rawBody)) {
      const input = rawBody as Record<string, unknown>;
      const bodyKey =
        typeof input.model === "string" ? parseModelKey(input.model) : "";
      const cookieKey = modelFromCookieHeader(request.headers.get("cookie"));
      const resolved = await resolveRequestedModel(bodyKey, cookieKey);
      const next: Record<string, unknown> = { ...input };
      if (resolved) next.model = resolved;
      else delete next.model;
      body = next;
    }
    const result = await runGatewayChat({
      rawBody: body,
      clientId: clientIdFromHeaders(request.headers),
      requestId,
      config,
    });
    if (result.ok) {
      return jsonResponse(
        {
          ok: true,
          data: result.data,
        },
        200,
        requestId,
      );
    }
    const headers: Record<string, string> = {};
    if (result.retryAfterMs && result.retryAfterMs > 0) {
      headers["Retry-After"] = String(Math.ceil(result.retryAfterMs / 1000));
    }
    return jsonResponse(
      {
        ok: false,
        code: result.code,
        message: gatewayFailureMessage(result.code),
      },
      result.status,
      requestId,
      headers,
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: "symposium-ai",
        event: "request.exception",
        requestId,
        detail:
          error instanceof Error
            ? `${error.name}: ${error.message}`.slice(0, 200)
            : "unknown",
      }),
    );
    return jsonResponse(
      {
        ok: false,
        code: "internal_error",
        message: AI_ERROR_MESSAGES.internal_error,
      },
      AI_ERROR_HTTP_STATUS.internal_error,
      requestId,
    );
  }
}

export function GET(): Response {
  return new Response(
    JSON.stringify({
      ok: false,
      code: "bad_request",
      message: AI_ERROR_MESSAGES.bad_request,
    }),
    {
      status: 405,
      headers: {
        Allow: "POST",
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      },
    },
  );
}
