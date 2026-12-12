import type { Metadata } from "next";
import { GuestGraph } from "@/components/guest/guest-screens";
import { GraphScreen } from "@/components/graph/graph-screen";
import { getSessionUser } from "@/lib/auth/session";
import { listEntities } from "@/lib/entities/queries";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Graph",
  description: "Your knowledge graph, built from your own links.",
};

export default async function GraphPage() {
  if (!isSupabaseConfigured()) return <GuestGraph />;
  const user = await getSessionUser();
  if (!user) return <GuestGraph />;
  const entities = await listEntities(user.id);
  return <GraphScreen entities={entities.ok ? entities.data : []} />;
}
