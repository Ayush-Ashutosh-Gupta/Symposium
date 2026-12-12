import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { isSupabaseConfigured, readSupabaseEnv } from "@/lib/supabase/env";

const PROTECTED_PREFIX = "/workspace";
const AUTH_ROUTES = ["/sign-in", "/sign-up"];

/**
 * Proxy (Next.js 16 name for middleware).
 *
 * Its only job is to refresh the Supabase session cookie and to make an
 * optimistic redirect. It is not the authorization boundary: every page and
 * server action reads the verified user again, close to the data.
 *
 * When the deployment has no project values, this does nothing and the
 * interface explains the setup instead.
 */
export async function proxy(request: NextRequest) {
  const env = readSupabaseEnv();

  let response = NextResponse.next({ request });

  if (!isSupabaseConfigured(env)) return response;

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && pathname.startsWith(PROTECTED_PREFIX)) {
    const url = request.nextUrl.clone();
    url.pathname = "/sign-in";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (user && AUTH_ROUTES.includes(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/workspace";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/workspace/:path*", "/sign-in", "/sign-up"],
};
