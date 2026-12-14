"use client";

import { useActionState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Mail } from "lucide-react";
import {
  initialAuthState,
  signInAction,
  signUpAction,
} from "@/app/(auth)/actions";
import { cn } from "@/lib/utils";

type Mode = "sign-in" | "sign-up";

const inputClass =
  "h-11 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

export function AuthForm({ mode }: { mode: Mode }) {
  const isSignUp = mode === "sign-up";
  const [state, formAction, pending] = useActionState(
    isSignUp ? signUpAction : signInAction,
    initialAuthState,
  );

  if (state.status === "check-email") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <span className="glass-raised grid size-12 place-items-center rounded-full">
          <Mail className="size-5" />
        </span>
        <h2 className="text-base font-medium">Check your email</h2>
        <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
          {state.message}
        </p>
        <Link
          href="/sign-in"
          className="link-underline text-xs text-foreground/80 hover:text-foreground"
        >
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {isSignUp ? (
        <label className="flex flex-col gap-1.5">
          <span className="font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase">
            Name (optional)
          </span>
          <input
            name="displayName"
            type="text"
            autoComplete="name"
            maxLength={80}
            placeholder="How the workspace greets you"
            className={inputClass}
          />
        </label>
      ) : null}

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase">
          Email
        </span>
        <input
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="you@example.com"
          aria-invalid={Boolean(state.fieldErrors?.email)}
          className={cn(
            inputClass,
            state.fieldErrors?.email && "border-border/40",
          )}
        />
        {state.fieldErrors?.email ? (
          <span className="text-xs text-foreground/80">
            {state.fieldErrors.email}
          </span>
        ) : null}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase">
          Password
        </span>
        <input
          name="password"
          type="password"
          required
          minLength={8}
          maxLength={72}
          autoComplete={isSignUp ? "new-password" : "current-password"}
          placeholder="At least 8 characters"
          aria-invalid={Boolean(state.fieldErrors?.password)}
          className={cn(
            inputClass,
            state.fieldErrors?.password && "border-border/40",
          )}
        />
        {state.fieldErrors?.password ? (
          <span className="text-xs text-foreground/80">
            {state.fieldErrors.password}
          </span>
        ) : null}
      </label>

      <div aria-live="polite" className="min-h-5">
        {state.status === "error" && state.message ? (
          <p className="rounded-xl border border-border/15 bg-foreground/5 px-3 py-2 text-xs leading-relaxed text-foreground/85">
            {state.message}
          </p>
        ) : null}
      </div>

      <button
        type="submit"
        disabled={pending}
        aria-busy={pending}
        className="glass-raised sheen group relative flex h-11 items-center justify-center gap-2 rounded-xl text-sm text-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            {isSignUp ? "Creating account…" : "Signing in…"}
          </>
        ) : (
          <>
            {isSignUp ? "Create account" : "Sign in"}
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
          </>
        )}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        {isSignUp ? "Already have an account? " : "No account yet? "}
        <Link
          href={isSignUp ? "/sign-in" : "/sign-up"}
          className="link-underline inline-flex min-h-11 items-center text-foreground/85 hover:text-foreground sm:min-h-0"
        >
          {isSignUp ? "Sign in" : "Create one"}
        </Link>
      </p>
    </form>
  );
}
