import { NextResponse } from "next/server";
import { modelChoices } from "@/lib/ai/catalog";

/**
 * The free-model list for the profile picker.
 *
 * The list is made on the server (see catalog.ts) and cached for an hour
 * (`"use cache"`), so the browser never waits on the provider twice.
 * The response carries keys and clean labels only — never a real model
 * id, provider name or endpoint. When the list cannot be made, the
 * picker shows one quiet line and drafts keep working on the default.
 */
export async function GET() {
  const choices = await modelChoices();
  return NextResponse.json(
    { choices },
    {
      headers: {
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    },
  );
}
