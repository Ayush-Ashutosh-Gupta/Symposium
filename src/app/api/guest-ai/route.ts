import { NextResponse } from "next/server";
import { z } from "zod";
import { modelIdForKey } from "@/lib/ai/catalog";
import { modelFromCookieHeader } from "@/lib/ai/model-choice";
import {
  draftStage1,
  draftStage2,
  draftComparison,
  draftExpansion,
  draftObservation,
} from "@/lib/ai/service";

/**
 * Guest AI drafts (ADR 0007).
 *
 * Guest data never leaves the browser except for the text the user asks to
 * draft. The same consent rule as the account path applies: personal text
 * needs `consent: true` in the request, and the guest profile setting is
 * checked by the editor before it calls. Drafts land in the editor only.
 */

const bodySchema = z.object({
  entityId: z.uuid(),
  target: z.enum(["stage1", "stage2", "expand", "observation", "comparison"]),
  consent: z.boolean().default(false),
  title: z.string().trim().max(500).default(""),
  text: z.string().trim().max(20000).default(""),
  entityType: z
    .enum(["observation", "self_observation", "connection", "self_string"])
    .optional(),
  aiConsentForPersonal: z.boolean().default(false),
  relatedTitles: z.array(z.string().trim().max(160)).max(40).default([]),
  /** Text read from attachments and research notes (ADR 0009). */
  context: z.string().trim().max(24000).default(""),
  researchNotes: z.string().trim().max(20000).default(""),
  recordText: z.string().trim().max(24000).default(""),
  source: z.enum(["typed", "stage2"]).default("typed"),
});

export async function POST(request: Request) {
  const raw: unknown = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, message: "Check the request and try again." },
      { status: 400 },
    );
  }
  const {
    target,
    consent,
    title,
    text,
    entityType,
    aiConsentForPersonal,
    relatedTitles,
    context,
    researchNotes,
    recordText,
    source,
  } = parsed.data;
  const aiContext = [
    context,
    researchNotes ? `[Research notes]\n${researchNotes}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  // The reader's pick, resolved to a real model id on the server. No
  // cookie or an unknown key means the server default.
  const chosenModel = await modelIdForKey(
    modelFromCookieHeader(request.headers.get("cookie")),
  );

  const personal =
    entityType === "self_observation" || entityType === "self_string";
  if (personal && !(consent && aiConsentForPersonal)) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Personal entries are never sent to AI without your consent. Turn on AI consent in Profile and confirm it here.",
      },
      { status: 403 },
    );
  }

  if (target === "observation") {
    if (!title) {
      return NextResponse.json(
        { ok: false, message: "Give the entry a title first." },
        { status: 400 },
      );
    }
    const draft = await draftObservation({
      title,
      note: text,
      relatedTitles,
      context: aiContext,
      model: chosenModel,
    });
    if (!draft.ok)
      return NextResponse.json(
        { ok: false, message: draft.message },
        { status: 502 },
      );
    return NextResponse.json(
      { ok: true, draft: draft.data, message: draft.data.partial },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (target === "stage1") {
    if (!title) {
      return NextResponse.json(
        { ok: false, message: "Give the entry a title first." },
        { status: 400 },
      );
    }
    const draft = await draftStage1(title, aiContext, chosenModel);
    if (!draft.ok)
      return NextResponse.json(
        { ok: false, message: draft.message },
        { status: 502 },
      );
    return NextResponse.json(
      { ok: true, draft: draft.data },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (target === "stage2") {
    if (!title) {
      return NextResponse.json(
        { ok: false, message: "Give the entry a title first." },
        { status: 400 },
      );
    }
    const draft = await draftStage2(title, aiContext, chosenModel);
    if (!draft.ok)
      return NextResponse.json(
        { ok: false, message: draft.message },
        { status: 502 },
      );
    return NextResponse.json(
      { ok: true, draft: draft.data },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (target === "comparison") {
    if (!title) {
      return NextResponse.json(
        { ok: false, message: "Give the entry a title first." },
        { status: 400 },
      );
    }
    if (!text.trim()) {
      return NextResponse.json(
        {
          ok: false,
          message: "Write your answer first, or use your Stage 2 answer.",
        },
        { status: 400 },
      );
    }
    if (!recordText.trim()) {
      return NextResponse.json(
        { ok: false, message: "There is no record to compare with yet." },
        { status: 400 },
      );
    }
    const draft = await draftComparison({
      title,
      recordText,
      answerText: text,
      source,
      model: chosenModel,
    });
    if (!draft.ok)
      return NextResponse.json(
        { ok: false, message: draft.message },
        { status: 502 },
      );
    return NextResponse.json(
      { ok: true, comparison: draft.data },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!text.trim()) {
    return NextResponse.json(
      {
        ok: false,
        message: "Write some text first, then ask AI to expand it.",
      },
      { status: 400 },
    );
  }
  const draft = await draftExpansion(text, chosenModel);
  if (!draft.ok)
    return NextResponse.json(
      { ok: false, message: draft.message },
      { status: 502 },
    );
  return NextResponse.json(
    { ok: true, draft: draft.data },
    { headers: { "Cache-Control": "no-store" } },
  );
}
