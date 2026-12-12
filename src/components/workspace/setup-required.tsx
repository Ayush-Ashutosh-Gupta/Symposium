import Link from "next/link";
import { Database } from "lucide-react";

/** Shown when the deployment has no Supabase values. No fake data, no form. */
export function SetupRequired() {
  return (
    <div className="glass glass-edge-line flex flex-col gap-5 rounded-3xl p-6 sm:p-8">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Database className="size-4" />
        <span className="font-mono text-[0.6rem] tracking-[0.26em] uppercase">
          Workspace
        </span>
      </div>
      <h1 className="max-w-xl text-2xl leading-tight font-medium tracking-tight">
        Use Guest mode, or connect a database.
      </h1>
      <p className="max-w-xl text-sm leading-relaxed text-muted-foreground">
        Guest mode runs the whole system in this browser — entries, notebook,
        checklist, profile settings and the playground — with no account. To
        save in Supabase instead, add your project URL and publishable key, run
        the three migrations, then create an account.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/workspace"
          className="glass-raised sheen inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5"
        >
          Continue as guest
        </Link>
        <Link
          href="/setup"
          className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
        >
          Open the setup guide
        </Link>
        <Link
          href="/"
          className="glass inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
        >
          Back to start
        </Link>
      </div>
    </div>
  );
}
