"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import { isSupabaseConfigured, readSupabaseEnv } from "@/lib/supabase/env";

/**
 * Browser client. Returns null when this deployment has no project values, so
 * the interface can explain the setup instead of crashing. Nothing secret is
 * used here: the publishable key is public and Row Level Security guards data.
 */
export function createSupabaseBrowserClient(): SupabaseClient<Database> | null {
  const env = readSupabaseEnv();
  if (!isSupabaseConfigured(env)) return null;

  return createBrowserClient<Database>(env.url, env.anonKey);
}
