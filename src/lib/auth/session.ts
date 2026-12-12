import "server-only";

import { getSupabaseServerClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
};

/**
 * The single place that answers "who is signed in".
 *
 * `auth.getUser()` validates the token against the auth server. Reading the
 * session cookie alone is not authorization: a cookie can be stale or forged.
 * Callers must treat null as "not signed in".
 */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await getSupabaseServerClient();
  if (!supabase) return null;

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;

  return {
    id: data.user.id,
    email: data.user.email ?? "",
  };
}
