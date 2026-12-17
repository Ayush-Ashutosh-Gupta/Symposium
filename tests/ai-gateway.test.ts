import { describe, expect, it } from "vitest";
import {
  AUTO_MODEL_ID,
  DEFAULT_ANONYMOUS_MODEL,
  buildModelChain,
  classifyUpstreamError,
  extractReply,
  parseJsonObjectLoose,
  parseRetryAfterMs,
  validateChatRequest,
} from "@/lib/ai/gateway-pure";

describe("gateway model chain", () => {
  it("uses the configured chain for Automatic instead of pinning kilo-auto/free", () => {
    const chain = buildModelChain({
      requested: AUTO_MODEL_ID,
      primary: DEFAULT_ANONYMOUS_MODEL,
      fallbacks: ["nvidia/nemotron-3.5-lightning:free"],
      maxAttempts: 4,
    });
    expect(chain[0]).toBe(DEFAULT_ANONYMOUS_MODEL);
    expect(chain).not.toContain(AUTO_MODEL_ID);
    expect(chain.length).toBe(4);
  });

  it("tries a requested free model first, then the configured fallbacks", () => {
    const chain = buildModelChain({
      requested: "z-ai/glm-4.5-air:free",
      primary: DEFAULT_ANONYMOUS_MODEL,
      fallbacks: ["nvidia/nemotron-3.5-lightning:free"],
      maxAttempts: 3,
    });
    expect(chain).toEqual([
      "z-ai/glm-4.5-air:free",
      DEFAULT_ANONYMOUS_MODEL,
      "nvidia/nemotron-3.5-lightning:free",
    ]);
  });

  it("ignores paid or malformed requested models", () => {
    const chain = buildModelChain({
      requested: "openai/gpt-4.1",
      primary: DEFAULT_ANONYMOUS_MODEL,
      fallbacks: ["nvidia/nemotron-3.5-lightning:free"],
      maxAttempts: 2,
    });
    expect(chain).toEqual([
      DEFAULT_ANONYMOUS_MODEL,
      "nvidia/nemotron-3.5-lightning:free",
    ]);
    const bad = buildModelChain({
      requested: "bad model with spaces",
      primary: DEFAULT_ANONYMOUS_MODEL,
      maxAttempts: 1,
    });
    expect(bad).toEqual([DEFAULT_ANONYMOUS_MODEL]);
  });
});

describe("gateway request validation", () => {
  it("accepts a system and user message and drops an unknown model later", () => {
    const result = validateChatRequest({
      purpose: "observation",
      messages: [
        { role: "system", content: "Rules" },
        { role: "user", content: "Topic" },
      ],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.messages).toHaveLength(2);
      expect(result.value.model).toBeUndefined();
    }
  });

  it("rejects assistant roles, extra fields, empty text and oversized prompts", () => {
    expect(
      validateChatRequest({
        messages: [
          { role: "user", content: "hi" },
          { role: "assistant", content: "no" },
        ],
      }).ok,
    ).toBe(false);
    expect(
      validateChatRequest({
        messages: [{ role: "user", content: "hi" }],
        temperature: 1,
      }).ok,
    ).toBe(false);
    expect(
      validateChatRequest({ messages: [{ role: "user", content: "  " }] }).ok,
    ).toBe(false);
    expect(
      validateChatRequest({
        messages: [{ role: "user", content: "x".repeat(40001) }],
      }).ok,
    ).toBe(false);
    expect(
      validateChatRequest({
        messages: [{ role: "system", content: "rules" }],
      }).ok,
    ).toBe(false);
  });

  it("rejects a body that is not an object or has too many messages", () => {
    expect(validateChatRequest("hello").ok).toBe(false);
    expect(validateChatRequest(null).ok).toBe(false);
    expect(
      validateChatRequest({
        messages: Array.from({ length: 9 }, () => ({
          role: "user",
          content: "hi",
        })),
      }).ok,
    ).toBe(false);
  });
});

describe("gateway reply extraction and JSON repair", () => {
  it("reads assistant content, strips think tags and ignores reasoning", () => {
    const reply = extractReply({
      model: "some/free-model",
      choices: [
        {
          finish_reason: "stop",
          message: {
            content: '<think>hidden chain</think>\n```json\n{"hook":"A"}\n```',
            reasoning_content: "more hidden text",
          },
        },
      ],
    });
    expect(reply).not.toBeNull();
    expect(reply?.text).toBe('```json\n{"hook":"A"}\n```');
    expect(reply?.finishReason).toBe("stop");
    expect(reply?.reasoningChars).toBeGreaterThan(0);
  });

  it("returns null when there is no choice", () => {
    expect(extractReply({ choices: [] })).toBeNull();
    expect(extractReply(null)).toBeNull();
  });

  it("parses fenced, comma-trailing and truncated JSON objects", () => {
    expect(
      parseJsonObjectLoose('```json\n{"a": 1, "b": [1, 2,],}\n```'),
    ).toEqual({ a: 1, b: [1, 2] });

    const truncated = parseJsonObjectLoose(
      '{"stage1":{"hook":"Plants are the original solar panels","points":["one","two',
    );
    expect(truncated).not.toBeNull();
    expect(truncated).toMatchObject({
      stage1: { hook: "Plants are the original solar panels" },
    });

    expect(parseJsonObjectLoose("not json at all")).toBeNull();
  });

  it("classifies rate limits and reasoning-mandatory errors", () => {
    const limited = classifyUpstreamError({
      status: 429,
      bodyText: '{"error":{"message":"Too many requests"}}',
      retryAfter: "7",
      model: "openrouter/free",
      nowMs: 0,
    });
    expect(limited.rateLimited).toBe(true);
    expect(limited.retryable).toBe(true);
    expect(limited.retryAfterMs).toBe(7000);

    const reasoning = classifyUpstreamError({
      status: 400,
      bodyText:
        '{"error":{"message":"Reasoning is mandatory for this endpoint and cannot be disabled."}}',
      model: "z-ai/glm-5.3:free",
    });
    expect(reasoning.reasoningMandatory).toBe(true);
    expect(reasoning.retryable).toBe(false);
    expect(reasoning.code).toBe("reasoning_mandatory");
  });

  it("parses Retry-After seconds, dates and invalid values", () => {
    expect(parseRetryAfterMs("5")).toBe(5000);
    expect(parseRetryAfterMs("999")).toBe(120000);
    expect(parseRetryAfterMs("nonsense")).toBe(0);
    expect(parseRetryAfterMs(null)).toBe(0);
    expect(parseRetryAfterMs("Thu, 01 Jan 1970 00:00:10 GMT", 4000)).toBe(6000);
  });
});
