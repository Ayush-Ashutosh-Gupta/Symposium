import "server-only";
import { headers } from "next/headers";
import {
  draftComparisonWith,
  type AiResult,
  type AskJson,
  type ComparisonInput,
} from "@/lib/ai/service";
import { runGatewayChat } from "@/lib/ai/gateway";
import { AI_ERROR_MESSAGES } from "@/lib/ai/messages";
import { modelFromCookieHeader } from "@/lib/ai/model-choice";
import { resolveRequestedModel } from "@/lib/ai/server-catalog";
import type { Comparison } from "@/lib/ai/schemas";

/**
 * Server action transport for the comparison draft.
 *
 * Signed-in comparisons run inside the server action, so they call the
 * server-only gateway directly instead of making an HTTP loop back through
 * `/api/ai/chat`. Rate limiting uses the same forwarded client address as
 * the route so both entry points share one budget per visitor.
 */
async function requestContext(): Promise<{
  clientId: string;
  cookieKey: string;
}> {
  try {
    const store = await headers();
    const forwarded = store.get("x-forwarded-for")?.split(",")[0]?.trim();
    const real = store.get("x-real-ip")?.trim();
    const address = forwarded || real;
    const cookieKey = modelFromCookieHeader(store.get("cookie"));
    if (address)
      return { clientId: `action:${address.slice(0, 64)}`, cookieKey };
    const ua = store.get("user-agent")?.slice(0, 48);
    return {
      clientId: ua ? `action-ua:${ua}` : "action:anonymous",
      cookieKey,
    };
  } catch {
    return { clientId: "action:anonymous", cookieKey: "" };
  }
}

function transportFor(clientId: string, cookieKey: string): AskJson {
  return async (system, user, model) => {
    const resolved = await resolveRequestedModel(model, cookieKey);
    const result = await runGatewayChat({
      rawBody: {
        model: resolved || undefined,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      },
      clientId,
    });
    if (result.ok) return { ok: true, data: result.data };
    return {
      ok: false,
      code: result.code,
      retryAfterMs: result.retryAfterMs,
      message: AI_ERROR_MESSAGES[result.code],
    } satisfies AiResult<never>;
  };
}

export async function draftComparisonServer(
  input: ComparisonInput,
): Promise<AiResult<Comparison>> {
  const { clientId, cookieKey } = await requestContext();
  return draftComparisonWith(input, transportFor(clientId, cookieKey));
}
