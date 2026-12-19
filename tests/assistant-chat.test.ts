import { describe, expect, it } from "vitest";
import {
  appendAssistantDelta,
  canSendChat,
  chatTurns,
  completeAssistantMessage,
  createChatState,
  failAssistantMessage,
  retryAssistantMessage,
  startChatTurn,
} from "@/lib/assistant/chat-state";
import {
  CHAT_SYSTEM_PROMPT,
  buildChatBody,
  requestChatReply,
  type ChatTurn,
} from "@/lib/assistant/chat-client";
import { MAX_SYSTEM_CHARS } from "@/lib/ai/gateway-pure";

function sse(chunks: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
}

function streamResponse(chunks: string[], status = 200): Response {
  return new Response(sse(chunks), {
    status,
    headers: { "Content-Type": "text/event-stream" },
  });
}

describe("assistant chat state", () => {
  it("adds a user turn and a loading assistant bubble, then streams text", () => {
    const initial = createChatState();
    expect(canSendChat(initial, "   ")).toBe(false);
    expect(canSendChat(initial, "Hi")).toBe(true);

    const started = startChatTurn(initial, "  What is Symposium? ");
    expect(started.state.busy).toBe(true);
    expect(started.state.messages).toHaveLength(2);
    expect(started.state.messages[0]).toMatchObject({
      role: "user",
      content: "What is Symposium?",
      status: "done",
    });
    expect(started.state.messages[1]).toMatchObject({
      role: "assistant",
      content: "",
      status: "loading",
    });
    expect(canSendChat(started.state, "Again")).toBe(false);

    const partial = appendAssistantDelta(
      started.state,
      started.assistantMessageId,
      "A place ",
    );
    const more = appendAssistantDelta(
      partial,
      started.assistantMessageId,
      "to think.",
    );
    expect(more.messages[1].content).toBe("A place to think.");

    const done = completeAssistantMessage(
      more,
      started.assistantMessageId,
      "  A place to think.  ",
    );
    expect(done.busy).toBe(false);
    expect(done.messages[1]).toMatchObject({
      content: "A place to think.",
      status: "done",
    });
    expect(canSendChat(done, "Next")).toBe(true);
  });

  it("marks a failed reply and retries it with a clean bubble", () => {
    const started = startChatTurn(createChatState(), "Hello");
    const failed = failAssistantMessage(
      started.state,
      started.assistantMessageId,
      "Symposium-AI is busy right now.",
    );
    expect(failed.busy).toBe(false);
    expect(failed.messages[1]).toMatchObject({
      status: "error",
      error: "Symposium-AI is busy right now.",
    });

    const retried = retryAssistantMessage(failed, started.assistantMessageId);
    expect(retried.busy).toBe(true);
    expect(retried.messages[1]).toMatchObject({
      content: "",
      status: "loading",
    });
    expect(retried.messages[1].error).toBeUndefined();
  });

  it("sends only completed turns and keeps the recent history", () => {
    let state = createChatState();
    for (let i = 0; i < 7; i += 1) {
      const started = startChatTurn(state, `Question ${i}`);
      state = completeAssistantMessage(
        started.state,
        started.assistantMessageId,
        `Answer ${i}`,
      );
    }
    const started = startChatTurn(state, "Last question");
    const turns = chatTurns(started.state.messages);
    expect(turns).toHaveLength(10);
    expect(turns[turns.length - 1]).toEqual({
      role: "user",
      content: "Last question",
    });
    expect(turns.some((t) => t.content === "Answer 0")).toBe(false);
  });
});

describe("assistant chat request helper", () => {
  it("puts the full app knowledge base in the chat system context", () => {
    expect(CHAT_SYSTEM_PROMPT.length).toBeLessThanOrEqual(MAX_SYSTEM_CHARS);
    for (const fact of [
      "Symposium",
      "Stage 1",
      "Stage 2",
      "Porcelain Light",
      "Plum Velvet",
      "Grid",
      "Strings",
      "Playground",
      "historical guide",
      "helper chat",
      "Row Level Security",
      "AAG Studios - AAG AI Maniac Builder",
    ]) {
      expect(CHAT_SYSTEM_PROMPT.toLowerCase()).toContain(fact.toLowerCase());
    }
    expect(CHAT_SYSTEM_PROMPT).toContain("do not have that detail");
  });

  it("packs the visible conversation into a system and a user message", () => {
    const turns: ChatTurn[] = [
      { role: "user", content: "What is an Observation?" },
      { role: "assistant", content: "A personal research entry." },
    ];
    const body = buildChatBody(turns);
    expect(body.messages).toHaveLength(2);
    expect(body.messages[0].role).toBe("system");
    expect(body.messages[0].content).toContain("Symposium-AI");
    expect(body.messages[0].content).toContain(
      "OBSERVATIONS: STAGE 1 AND HIDDEN STAGE 2",
    );
    expect(body.messages[1].role).toBe("user");
    expect(body.messages[1].content).toContain("What is an Observation?");
    expect(body.messages[1].content).toContain("A personal research entry.");
  });

  it("streams deltas and returns the full reply", async () => {
    const deltas: string[] = [];
    const fetchImpl = (async () =>
      streamResponse([
        'data: {"delta":"Hello"}\n\n',
        'data: {"delta":" there"}\n\n',
        'data: {"done":true,"text":"Hello there"}\n\n',
      ])) as unknown as typeof fetch;
    const result = await requestChatReply({
      messages: [{ role: "user", content: "Hi" }],
      fetchImpl,
      onDelta: (delta) => deltas.push(delta),
    });
    expect(result).toEqual({ ok: true, text: "Hello there" });
    expect(deltas.join("")).toContain("Hello there");
  });

  it("retries a stalled stream and finishes on the next try", async () => {
    let calls = 0;
    let retries = 0;
    const fetchImpl = (async (
      _url: string,
      init?: RequestInit,
    ): Promise<Response> => {
      calls += 1;
      if (calls === 1) {
        // A reply that sends nothing: the stream stays open until abort.
        const body = new ReadableStream<Uint8Array>({
          start(controller) {
            init?.signal?.addEventListener("abort", () => {
              controller.error(new Error("aborted"));
            });
          },
        });
        return new Response(body, { status: 200 });
      }
      return streamResponse([
        'data: {"delta":"Recovered"}\n\n',
        'data: {"done":true,"text":"Recovered"}\n\n',
      ]);
    }) as unknown as typeof fetch;
    const result = await requestChatReply({
      messages: [{ role: "user", content: "Hi" }],
      fetchImpl,
      idleTimeoutMs: 40,
      retryDelayMs: 5,
      onRetry: () => {
        retries += 1;
      },
    });
    expect(result).toEqual({ ok: true, text: "Recovered" });
    expect(calls).toBe(2);
    expect(retries).toBe(1);
  });

  it("clears earlier partial text when the server starts a fresh attempt", async () => {
    let resets = 0;
    const deltas: string[] = [];
    const fetchImpl = (async () =>
      streamResponse([
        'data: {"delta":"Old"}\n\n',
        'data: {"reset":true}\n\n',
        'data: {"delta":"New"}\n\n',
        'data: {"done":true,"text":"New"}\n\n',
      ])) as unknown as typeof fetch;
    const result = await requestChatReply({
      messages: [{ role: "user", content: "Hi" }],
      fetchImpl,
      onDelta: (delta) => deltas.push(delta),
      onReset: () => {
        deltas.length = 0;
        resets += 1;
      },
    });
    expect(result).toEqual({ ok: true, text: "New" });
    expect(resets).toBe(1);
    expect(deltas.join("")).toBe("New");
  });

  it("keeps a long reply safe while chunks keep arriving", async () => {
    const fetchImpl = (async () => {
      const encoder = new TextEncoder();
      const body = new ReadableStream<Uint8Array>({
        async start(controller) {
          for (let i = 0; i < 5; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 25));
            controller.enqueue(
              encoder.encode(`data: {"delta":"part${i} "}\n\n`),
            );
          }
          controller.enqueue(encoder.encode('data: {"done":true}\n\n'));
          controller.close();
        },
      });
      return new Response(body, { status: 200 });
    }) as unknown as typeof fetch;
    const result = await requestChatReply({
      messages: [{ role: "user", content: "Tell me a long story" }],
      fetchImpl,
      idleTimeoutMs: 80,
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.text).toContain("part4");
  });

  it("does not retry a bad request and returns the error message", async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls += 1;
      return new Response(
        JSON.stringify({
          ok: false,
          code: "bad_request",
          message: "The AI request was not valid.",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;
    const result = await requestChatReply({
      messages: [{ role: "user", content: "Hi" }],
      fetchImpl,
      retryDelayMs: 1,
    });
    expect(calls).toBe(1);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.code).toBe("bad_request");
      expect(result.message).toContain("not valid");
    }
  });
});
