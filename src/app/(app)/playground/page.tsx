import type { Metadata } from "next";
import { GuestCanvas } from "@/components/guest/guest-screens";
import { CanvasScreen } from "@/components/canvas/canvas-screen";
import { getSessionUser } from "@/lib/auth/session";
import { listEntities } from "@/lib/entities/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Playground",
  description:
    "Your observations on one playground — the graph and the playground, together.",
};

export default async function PlaygroundPage() {
  if (!isSupabaseConfigured()) return <GuestCanvas />;
  const user = await getSessionUser();
  if (!user) return <GuestCanvas />;
  const entities = await listEntities(user.id);
  return <CanvasScreen entities={entities.ok ? entities.data : []} />;
}
