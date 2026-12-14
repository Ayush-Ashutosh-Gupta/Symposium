import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isSupabaseConfigured, readSupabaseEnv } from "@/lib/supabase/env";

/**
 * Request-scoped server client.
 *
 * Returns null when the deployment has no Supabase values. Every caller must
 * handle null and show the setup state. The cookies are read per request, so
 * this must never be cached across requests.
 */
export async function getSupabaseServerClient(): Promise<SupabaseClient<Database> | null> {
  const env = readSupabaseEnv();
  if (!isSupabaseConfigured(env)) return null;

  // Static builds have no request cookies. Treat that as signed out.
  let cookieStore: Awaited<ReturnType<typeof cookies>>;
  try {
    cookieStore = await cookies();
  } catch {
    return null;
  }

  return createServerClient<Database>(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Components cannot set cookies. The proxy refreshes the
          // session, so this path only runs where setting is not allowed.
        }
      },
    },
  });
}
