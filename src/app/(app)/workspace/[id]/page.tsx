import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { GuestDetail } from "@/components/guest/guest-screens";
import { DetailScreen } from "@/components/workspace/detail-screen";
import { getSessionUser } from "@/lib/auth/session";
import { getEntity, listEntities } from "@/lib/entities/queries";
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
          className="link-underline inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground"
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
          className="link-underline inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground"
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

  return (
    <div className="flex flex-col gap-5">
      <Link
        href="/workspace"
        className="link-underline inline-flex w-fit items-center gap-1.5 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" /> Back to workspace
      </Link>
      <DetailScreen entity={entity.data} all={all.data} />
    </div>
  );
}
