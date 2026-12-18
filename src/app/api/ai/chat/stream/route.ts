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
 * POST /api/ai/chat/stream
 *
 * Same keyless Symposium-AI chain as /api/ai/chat, but the answer streams
 * back as Server-Sent Events: `data: {"delta":"..."}` and a final
 * `data: {"done":true,"text":"..."}` or `data: {"error":{...}}`.
 * No endpoint, model id, key or wait leaves the server.
 */

export const maxDuration = 60;

const MAX_BODY_BYTES = 160_000;

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  requestId: string,
): Response {
  return new Response(JSON.stringify({ ...body, requestId }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "X-Request-Id": requestId,
      "X-Content-Type-Options": "nosniff",
    },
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
  if (!isSameOrigin(request)) {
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

  const config = readGatewayConfig();
  const clientId = clientIdFromHeaders(request.headers);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let closed = false;
      const send = (value: Record<string, unknown>) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(value)}\n\n`),
          );
        } catch {
          closed = true;
        }
      };
      try {
        const result = await runGatewayChat({
          rawBody: body,
          clientId,
          requestId,
          config,
          mode: "text",
          onDelta: (delta) => send({ delta }),
          onReset: () => send({ reset: true }),
        });
        if (result.ok) {
          send({ done: true, text: result.data.text });
        } else {
          send({
            error: {
              code: result.code,
              message: gatewayFailureMessage(result.code),
            },
          });
        }
      } catch {
        send({
          error: {
            code: "internal_error",
            message: AI_ERROR_MESSAGES.internal_error,
          },
        });
      } finally {
        if (!closed) {
          try {
            controller.close();
          } catch {
            // Already closed by the client.
          }
        }
      }
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
      "X-Request-Id": requestId,
    },
  });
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
