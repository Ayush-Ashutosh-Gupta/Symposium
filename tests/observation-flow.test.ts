import { describe, expect, it } from "vitest";
import {
  createProgressTracker,
  isRetryableFailure,
  runObservationFlow,
  runWithRetry,
  type FlowResult,
} from "@/lib/ai/observation-flow";
import { draftObservation, type AskJson } from "@/lib/ai/service";
import type { ObservationDraft } from "@/lib/ai/schemas";

const ok = <T>(data: T): FlowResult<T> => ({ ok: true, data });

describe("observation progress tracker", () => {
  it("never goes down and never repeats the same step", () => {
    const seen: { percent: number; label: string }[] = [];
    const tracker = createProgressTracker((update) => seen.push(update));
    tracker.report(5, "Start");
    tracker.report(20, "Generating");
    tracker.report(20, "Generating");
    tracker.report(10, "Old step");
    tracker.report(20, "Generating");
    tracker.report(20, "Retrying");
    tracker.report(100, "Saved");
    expect(seen.map((s) => s.percent)).toEqual([5, 20, 20, 100]);
    expect(seen.map((s) => s.label)).toEqual([
      "Start",
      "Generating",
      "Retrying",
      "Saved",
    ]);
  });
});

describe("automatic request retries", () => {
  it("retries a stalled request and finishes on a later try", async () => {
    const delays: number[] = [];
    const retries: number[] = [];
    let calls = 0;
    const result = await runWithRetry<string>(
      async () => {
        calls += 1;
        if (calls < 3) {
          return { ok: false, code: "timeout", message: "Took too long." };
        }
        return ok("done");
      },
      {
        maxAttempts: 3,
        baseDelayMs: 100,
        sleep: async (ms) => {
          delays.push(ms);
        },
        onRetry: (info) => retries.push(info.nextAttempt),
      },
    );
    expect(result).toEqual({ ok: true, data: "done" });
    expect(calls).toBe(3);
    expect(delays).toEqual([100, 200]);
    expect(retries).toEqual([2, 3]);
  });

  it("retries upstream and busy failures but stops on a bad request", async () => {
    const make = (code: "upstream_error" | "busy" | "bad_request") => {
      let calls = 0;
      return {
        attempt: async () => {
          calls += 1;
          return { ok: false as const, code, message: code };
        },
        calls: () => calls,
      };
    };
    const upstream = make("upstream_error");
    const a = await runWithRetry(upstream.attempt, {
      maxAttempts: 2,
      sleep: async () => {},
    });
    expect(a.ok).toBe(false);
    expect(upstream.calls()).toBe(2);

    const busy = make("busy");
    const b = await runWithRetry(busy.attempt, {
      maxAttempts: 3,
      sleep: async () => {},
    });
    expect(b.ok).toBe(false);
    expect(busy.calls()).toBe(3);

    const bad = make("bad_request");
    const c = await runWithRetry(bad.attempt, {
      maxAttempts: 3,
      sleep: async () => {},
    });
    expect(c.ok).toBe(false);
    expect(bad.calls()).toBe(1);

    expect(
      isRetryableFailure({
        ok: false,
        code: "rate_limited",
        message: "",
        retryAfterMs: 999_000,
      }),
    ).toBe(false);
    expect(
      isRetryableFailure({
        ok: false,
        code: "rate_limited",
        message: "",
        retryAfterMs: 2000,
      }),
    ).toBe(true);
  });
});

describe("one-click Observation pipeline", () => {
  it("drafts once, saves once and keeps progress tied to the work", async () => {
    const updates: { percent: number; label: string }[] = [];
    let saves = 0;
    const result = await runObservationFlow<{ title: string }>({
      draft: async (report) => {
        report(15);
        report(50);
        report(100);
        return ok({ title: "Sky" });
      },
      save: async (data, step) => {
        saves += 1;
        step(72, "Creating the entry");
        step(85, "Saving hidden Stage 2");
        expect(data.title).toBe("Sky");
        return { ok: true };
      },
      onProgress: (update) => updates.push(update),
    });
    expect(result.ok).toBe(true);
    expect(saves).toBe(1);
    for (let i = 1; i < updates.length; i += 1) {
      expect(updates[i].percent).toBeGreaterThanOrEqual(updates[i - 1].percent);
    }
    expect(updates[updates.length - 1]).toEqual({
      percent: 100,
      label: "Saved",
    });
    // No duplicate step: each percent/label pair is unique.
    const keys = updates.map((u) => `${u.percent}|${u.label}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("never saves when the draft fails after all retries", async () => {
    let saves = 0;
    const result = await runObservationFlow<ObservationDraft>({
      draft: async () => ({
        ok: false,
        code: "timeout",
        message: "Symposium-AI took too long.",
      }),
      save: async () => {
        saves += 1;
        return { ok: true };
      },
    });
    expect(result.ok).toBe(false);
    expect(saves).toBe(0);
  });

  it("stops and reports when a save step fails", async () => {
    const result = await runObservationFlow<{ title: string }>({
      draft: async () => ok({ title: "Sky" }),
      save: async (_data, step) => {
        step(72, "Saving Stage 1");
        return { ok: false, message: "Stage 1 was not saved." };
      },
    });
    expect(result).toEqual({ ok: false, message: "Stage 1 was not saved." });
  });
});

const fullDraft = {
  stage1: { hook: "Why is the sky blue?", questions: ["Light?"] },
  stage2: {
    explanation:
      "Short wavelengths of light scatter more in the air than long ones, so the sky looks blue.",
    principles: ["Short waves scatter more"],
    visuals: [
      {
        kind: "table",
        title: "Scattering by colour",
        columns: ["Colour", "Relative scattering"],
        rows: [
          ["Blue", 5.5],
          ["Red", 1],
        ],
      },
      {
        kind: "graph",
        chart: "bar",
        title: "Scattering strength",
        labels: ["Blue", "Red"],
        series: [{ name: "Relative", values: [5.5, 1] }],
      },
      {
        kind: "diagram",
        diagram: "flow",
        title: "Light path",
        nodes: [
          { id: "a", label: "Sunlight enters air" },
          { id: "b", label: "Blue scatters more" },
        ],
      },
    ],
  },
  tags: ["light", "sky"],
  summary: "Why the sky looks blue.",
  selfString: { title: "Blue mornings", interpretation: "I notice light." },
  relatedTitles: [],
};

function kindOf(system: string): string {
  if (system.includes("Make one whole Observation")) return "whole";
  if (system.includes("heuristic introductions")) return "stage1";
  if (system.includes("deep explanations")) return "stage2";
  if (system.includes("Suggest tags")) return "extras";
  return "other";
}

type FakeAsk = {
  ask: AskJson;
  counts: Record<string, number>;
  callCount: () => number;
};

function makeAsk(
  handler: (kind: string, attempt: number) => Awaited<ReturnType<AskJson>>,
  includeWhole = true,
): FakeAsk {
  const counts: Record<string, number> = {};
  let total = 0;
  const ask: AskJson = async (system) => {
    total += 1;
    const kind = kindOf(system);
    counts[kind] = (counts[kind] ?? 0) + 1;
    if (kind === "whole" && !includeWhole) {
      return { ok: false, code: "bad_reply", message: "No whole reply." };
    }
    return handler(kind, counts[kind] ?? 1);
  };
  return { ask, counts, callCount: () => total };
}

describe("whole Observation draft service", () => {
  it("retries a stalled whole request and never repeats save steps", async () => {
    const fake = makeAsk((_kind, attempt) => {
      if (attempt < 3) {
        return { ok: false, code: "timeout", message: "Took too long." };
      }
      return { ok: true, data: fullDraft };
    });
    const progress: number[] = [];
    const sleeps: number[] = [];
    let saves = 0;
    const result = await runObservationFlow<ObservationDraft>({
      draft: (report) =>
        draftObservation({
          title: "Sky",
          ask: fake.ask,
          retry: {
            maxAttempts: 3,
            baseDelayMs: 10,
            sleep: async (ms) => {
              sleeps.push(ms);
            },
          },
          onProgress: report,
        }),
      save: async () => {
        saves += 1;
        return { ok: true };
      },
      onProgress: (update) => progress.push(update.percent),
    });
    expect(result.ok).toBe(true);
    expect(fake.counts).toEqual({ whole: 3 });
    expect(fake.callCount()).toBe(3);
    expect(sleeps).toEqual([10, 20]);
    expect(saves).toBe(1);
    for (let i = 1; i < progress.length; i += 1) {
      expect(progress[i]).toBeGreaterThanOrEqual(progress[i - 1]);
    }
    expect(progress[progress.length - 1]).toBe(100);
  });

  it("uses the fallback steps once when the whole reply misses fields", async () => {
    const fake = makeAsk((kind) => {
      if (kind === "whole") return { ok: true, data: { nonsense: true } };
      if (kind === "stage1") {
        return { ok: true, data: { hook: "A hook", questions: ["Why?"] } };
      }
      if (kind === "extras") {
        return {
          ok: true,
          data: {
            tags: ["sky"],
            summary: "A summary",
            selfString: { title: "", interpretation: "" },
            relatedTitles: [],
          },
        };
      }
      return {
        ok: true,
        data: {
          explanation: fullDraft.stage2.explanation,
          visuals: fullDraft.stage2.visuals,
        },
      };
    });
    const progress: number[] = [];
    const result = await draftObservation({
      title: "Sky",
      ask: fake.ask,
      retry: { maxAttempts: 2, sleep: async () => {} },
      onProgress: (value) => progress.push(value),
    });
    expect(result.ok).toBe(true);
    expect(fake.counts).toEqual({
      whole: 1,
      stage1: 1,
      extras: 1,
      stage2: 1,
    });
    for (let i = 1; i < progress.length; i += 1) {
      expect(progress[i]).toBeGreaterThanOrEqual(progress[i - 1]);
    }
    expect(progress[progress.length - 1]).toBe(100);
  });

  it("retries only the empty Stage 2 step, not Stage 1 or extras", async () => {
    const fake = makeAsk((kind, attempt) => {
      if (kind === "whole") return { ok: true, data: {} };
      if (kind === "stage1") {
        return { ok: true, data: { hook: "A hook" } };
      }
      if (kind === "extras") {
        return {
          ok: true,
          data: {
            tags: [],
            summary: "",
            selfString: { title: "", interpretation: "" },
            relatedTitles: [],
          },
        };
      }
      return {
        ok: true,
        data: {
          explanation: attempt === 1 ? "" : fullDraft.stage2.explanation,
          visuals: fullDraft.stage2.visuals,
        },
      };
    });
    const result = await draftObservation({
      title: "Sky",
      ask: fake.ask,
      retry: { maxAttempts: 2, sleep: async () => {} },
    });
    expect(result.ok).toBe(true);
    expect(fake.counts).toEqual({
      whole: 1,
      stage1: 1,
      extras: 1,
      stage2: 2,
    });
  });

  it("keeps progress honest when every retry fails", async () => {
    const fake = makeAsk(() => ({
      ok: false,
      code: "upstream_error",
      message: "Not reachable.",
    }));
    const progress: number[] = [];
    const result = await draftObservation({
      title: "Sky",
      ask: fake.ask,
      retry: { maxAttempts: 3, baseDelayMs: 1, sleep: async () => {} },
      onProgress: (value) => progress.push(value),
    });
    expect(result.ok).toBe(false);
    expect(fake.counts.whole).toBe(3);
    expect(fake.counts.stage1).toBeUndefined();
    expect(progress).not.toContain(100);
    for (let i = 1; i < progress.length; i += 1) {
      expect(progress[i]).toBeGreaterThanOrEqual(progress[i - 1]);
    }
  });
});
