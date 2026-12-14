import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your Symposium workspace.",
};

export default function SignInPage() {
  const configured = isSupabaseConfigured();

  return (
    <div className="glass glass-edge-line w-full rounded-3xl p-6 sm:p-8">
      <div className="mb-6 flex flex-col gap-1.5">
        <h1 className="text-xl font-medium tracking-tight">Sign in</h1>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Your workspace is stored in your own Supabase project.
        </p>
      </div>

      {configured ? null : (
        <div className="mb-5 flex flex-col gap-2 rounded-2xl border border-dashed border-border/15 p-4">
          <p className="text-sm text-foreground/90">No Supabase project yet</p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Add your project URL and publishable key to .env.local, restart the
            server, apply the migrations, then return to this page.
          </p>
          <Link
            href="/setup"
            className="link-underline inline-flex min-h-11 w-fit items-center text-xs text-foreground/85 hover:text-foreground"
          >
            Open the setup guide
          </Link>
        </div>
      )}

      <AuthForm mode="sign-in" />
      <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
        <span>Or</span>
        <Link
          href="/workspace"
          className="link-underline inline-flex min-h-11 items-center text-foreground/85 hover:text-foreground"
        >
          continue as guest in this browser
        </Link>
      </div>
    </div>
  );
}
