import { NextResponse } from "next/server";
import { z } from "zod";
import {
  draftStage1,
  draftStage2,
  draftExpansion,
  draftObservation,
} from "@/lib/ai/vireonix";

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
  target: z.enum(["stage1", "stage2", "expand", "observation"]),
  consent: z.boolean().default(false),
  title: z.string().trim().max(500).default(""),
  text: z.string().trim().max(20000).default(""),
  entityType: z
    .enum(["observation", "self_observation", "connection", "self_string"])
    .optional(),
  aiConsentForPersonal: z.boolean().default(false),
  relatedTitles: z.array(z.string().trim().max(160)).max(40).default([]),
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
  } = parsed.data;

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
    const draft = await draftObservation({ title, note: text, relatedTitles });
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
    const draft = await draftStage1(title);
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
    const draft = await draftStage2(title);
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

  if (!text.trim()) {
    return NextResponse.json(
      {
        ok: false,
        message: "Write some text first, then ask AI to expand it.",
      },
      { status: 400 },
    );
  }
  const draft = await draftExpansion(text);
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
