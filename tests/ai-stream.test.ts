import { describe, expect, it } from "vitest";
import { createStreamReplyAccumulator } from "@/lib/ai/gateway-pure";

describe("streamed upstream reply accumulator", () => {
  it("joins text deltas split across chunks and ignores reasoning", () => {
    const acc = createStreamReplyAccumulator();
    const deltas: string[] = [];
    acc.push(
      'data: {"model":"some/free","choices":[{"delta":{"reasoning_content":"think',
    );
    acc.push(
      'ing hard","content":"Hel"}}]}\n\ndata: {"choices":[{"delta":{"content":"lo "}}]}\n\n',
    );
    acc.push(
      'data: {"choices":[{"delta":{"content":"world"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n',
    );
    // The final flush also delivers the complete accumulated text.
    const reply = acc.result();
    expect(reply?.text).toBe("Hello world");
    expect(reply?.finishReason).toBe("stop");
    expect(reply?.resolvedModel).toBe("some/free");
    expect(reply?.reasoningChars).toBeGreaterThan(0);
    // Deltas are delivered live when a callback is given.
    const live = createStreamReplyAccumulator();
    live.push('data: {"choices":[{"delta":{"content":"Hi"}}]}\n\n', (d) =>
      deltas.push(d),
    );
    expect(deltas).toEqual(["Hi"]);
  });

  it("falls back to a plain JSON body when the upstream does not stream", () => {
    const acc = createStreamReplyAccumulator();
    acc.push(
      JSON.stringify({
        model: "some/free",
        choices: [
          { message: { content: "Plain answer" }, finish_reason: "stop" },
        ],
      }),
    );
    const reply = acc.result();
    expect(reply?.text).toBe("Plain answer");
    expect(reply?.finishReason).toBe("stop");
  });

  it("returns null for an empty stream", () => {
    const acc = createStreamReplyAccumulator();
    acc.push("data: [DONE]\n\n");
    expect(acc.result()).toBeNull();
  });
});
