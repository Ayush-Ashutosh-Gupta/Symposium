/**
 * Supabase configuration.
 *
 * Each deployment brings its own Supabase project. Nothing here contains a
 * secret: the URL and the publishable (anon) key are public values that the
 * browser needs. Access control lives in Row Level Security, never in the key.
 *
 * The client itself arrives in M01. Until then this module only reports whether
 * the environment is ready.
 */
export type SupabaseEnv = {
  url: string;
  anonKey: string;
};

export function readSupabaseEnv(): SupabaseEnv {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "",
  };
}

export function isSupabaseConfigured(env: SupabaseEnv = readSupabaseEnv()) {
  return Boolean(env.url && env.anonKey);
}

/** Host name only, so the setup page never prints a full project URL. */
export function supabaseHost(url: string) {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}
