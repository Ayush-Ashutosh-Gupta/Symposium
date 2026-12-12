import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GuestDetail } from "@/components/guest/guest-screens";
import { DetailScreen } from "@/components/workspace/detail-screen";
import { getSessionUser } from "@/lib/auth/session";
import {
  getEntity,
  getComparison,
  listAttachments,
  listEntities,
  revealStage2,
} from "@/lib/entities/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = { title: "Entry" };

export default async function EntityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  // Guest ids live only in the browser; unconfigured or signed-out visitors
  // get the guest detail screen, which explains if the entry is not here.
  if (!isSupabaseConfigured()) {
    return (
      <div className="flex flex-col gap-5">
        <Link
          href="/workspace"
          className="link-underline inline-flex min-h-11 w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground sm:min-h-0"
        >
          <ArrowLeft className="size-3.5" /> Back to workspace
        </Link>
        <GuestDetail id={id} />
      </div>
    );
  }
  const user = await getSessionUser();
  if (!user) {
    return (
      <div className="flex flex-col gap-5">
        <Link
          href="/workspace"
          className="link-underline inline-flex min-h-11 w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground sm:min-h-0"
        >
          <ArrowLeft className="size-3.5" /> Back to workspace
        </Link>
        <GuestDetail id={id} />
      </div>
    );
  }
  const [entity, all] = await Promise.all([
    getEntity(user.id, id),
    listEntities(user.id),
  ]);
  if (!entity.ok) notFound();
  if (!all.ok) notFound();
  // After reveal, the record is available for the comparison section.
  // Before reveal, nothing here returns the Stage 2 body.
  let revealedStage2 = null;
  let savedComparison = null;
  if (entity.data.revealedAt) {
    const revealed = await revealStage2(user.id, id);
    if (revealed.ok) revealedStage2 = revealed.data.stage2;
    const comparison = await getComparison(user.id, id);
    if (comparison.ok) savedComparison = comparison.data;
  }
  const attachmentsResult = await listAttachments(user.id, id);
  const attachments = attachmentsResult.ok ? attachmentsResult.data : [];
  const entityWithAttachments = {
    ...entity.data,
    content: {
      ...(entity.data.content as Record<string, unknown>),
      attachments,
    },
  } as typeof entity.data;

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/workspace"
        className="link-underline inline-flex min-h-11 w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground sm:min-h-0"
      >
        <ArrowLeft className="size-3.5" /> Back to workspace
      </Link>
      <DetailScreen
        entity={entityWithAttachments}
        all={all.data}
        guestStage2={
          revealedStage2
            ? { ...revealedStage2, comparison: savedComparison ?? undefined }
            : null
        }
      />
    </div>
  );
}
