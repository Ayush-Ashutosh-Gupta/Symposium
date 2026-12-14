import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Database,
  FileKey2,
  Globe,
  KeyRound,
  ShieldCheck,
  Sparkles,
  Terminal,
  TriangleAlert,
} from "lucide-react";
import { CopyButton } from "@/components/setup/copy-button";
import {
  isSupabaseConfigured,
  readSupabaseEnv,
  supabaseHost,
} from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: "Setup",
  description:
    "Connect your own Supabase project to Symposium. Each deployment uses its own project URL and publishable key.",
};

const envBlock = `NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key`;

const steps = [
  {
    title: "Create a Supabase project",
    time: "About 2 minutes",
    body: "Open supabase.com and sign in (email, GitHub or Google). Choose New project, pick a name such as symposium, set a strong database password and keep it in your password manager. Choose the region closest to you — a closer region gives faster answers. Wait until the dashboard says the database is ready.",
    detail:
      "The database password is for admin work only. The app never needs it. You can pause or delete the project later from the dashboard.",
  },
  {
    title: "Copy the project URL and the publishable key",
    time: "About 1 minute",
    body: "Open Project Settings, then API. Copy the Project URL and the publishable key (older dashboards call it the anon key). The URL looks like https://abcdef.supabase.co. The publishable key is public by design: it says which project the app talks to. It grants nothing by itself. Row Level Security decides what each signed-in user may read or write.",
    detail:
      "Do not copy the service_role key here. That key bypasses every security rule. It belongs only in a server-side test file, never in code the browser can see.",
  },
  {
    title: "Write your local environment file",
    time: "About 1 minute",
    body: "In the project folder, copy .env.example to .env.local and paste both values. .env.local stays on your machine and is ignored by git, so your values never reach the repository. One file, two lines, no quotes, no spaces.",
    detail:
      "Make sure the file sits in the project root, next to package.json. A file in the wrong folder is the most common reason the status below stays Not configured.",
  },
  {
    title: "Restart the development server",
    time: "Less than 1 minute",
    body: "Stop the running server with Ctrl+C and run npm run dev again. Next.js reads environment values only when the server starts, so old values stay in memory until you restart. Reload this page afterwards. The status card below turns to Configured when both values are present and the URL is valid.",
    detail:
      "If the status still says Not configured, check the file location first, then the URL format, then restart once more.",
  },
  {
    title: "Create the database tables",
    time: "About 3 minutes",
    body: "Open the SQL editor in your Supabase dashboard and run the three files in supabase/migrations in order: identity, then entities, then Stage 2 and sessions. They create the profiles, workspaces and entries tables, the signup trigger and every Row Level Security policy. Prefer the command line? Run npx supabase link --project-ref your-ref, then npx supabase db push. Each file turns on Row Level Security in the same step that creates its tables, so no table is ever left open.",
    detail:
      "Run them in timestamp order and run each file fully before the next. If one fails, fix that file first — later files build on earlier tables.",
  },
  {
    title: "Create your account",
    time: "About 1 minute",
    body: "Open /sign-up, create an account with email and password, then sign in. A database trigger adds your profile and one personal workspace automatically. If your project asks for email confirmation, open the link in the email first, then sign in.",
    detail:
      "Check the database before you sign up. If the trigger did not load, there is no workspace yet. Re-run the identity migration if sign-up succeeds but the workspace stays empty.",
  },
];

const safetyRules = [
  {
    title: "The publishable key is safe to share",
    body: "It identifies the project but grants nothing. Every read and write still needs a signed-in user and a matching Row Level Security policy.",
  },
  {
    title: "The service_role key is a master key",
    body: "It bypasses all Row Level Security. Never put it in a NEXT_PUBLIC_ variable, in client code or in git. It belongs only in a server-side test file such as .env.local for npm run test:rls.",
  },
  {
    title: "Row Level Security is the lock",
    body: "Every user-owned table has it on from creation. The interface is not the lock — the database is. Even a wrong client cannot read another person's entries.",
  },
  {
    title: "One project per person",
    body: "Each deployment points at its own project. There is no shared database between people, and no shared account in this repository.",
  },
  {
    title: "If a value leaks, rotate it",
    body: "In the dashboard, reset the key, paste the new value into .env.local and your host settings, then restart. Old sessions stop working with the new key.",
  },
];

const trouble = [
  {
    symptom: "Status stays “Not configured”",
    fix: ".env.local is in the wrong folder, or the server was not restarted. Put the file in the project root and restart.",
  },
  {
    symptom: "The URL shows “invalid URL”",
    fix: "The value is missing https://, or has quotes or a trailing slash. Paste the plain Project URL.",
  },
  {
    symptom: "Sign-in returns 401",
    fix: "The key is wrong or belongs to another project. Copy the URL and publishable key again from the same project.",
  },
  {
    symptom: "Sign-up works but there is no workspace",
    fix: "The signup trigger did not load. Re-run the identity migration in the SQL editor.",
  },
  {
    symptom: "The app says the database did not answer",
    fix: "The project may be paused. Open the dashboard and restore it, then reload.",
  },
  {
    symptom: "Entries look empty for one user",
    fix: "Row Level Security is doing its job. Check that you are signed in as the owner of those entries.",
  },
];

export default function SetupPage() {
  const env = readSupabaseEnv();
  const configured = isSupabaseConfigured(env);
  const host = supabaseHost(env.url);

  return (
    <div className="flex flex-col gap-12">
      <header className="flex flex-col gap-4">
        <span className="glass inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-1.5 text-[0.62rem] tracking-[0.26em] text-muted-foreground uppercase">
          Setup
        </span>
        <h1 className="max-w-2xl text-3xl leading-tight font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
          Your data lives in your own database.
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Symposium is built so you own the data, not us. There is no shared
          account and no shared database in this repository. You create a free
          Supabase project, paste two public values into a local file, run three
          small database scripts, and the workspace is yours. It takes about ten
          minutes. Until you do this, the app still works: use guest mode in
          this browser, with the same workspace, graph and playground, saved
          only on this device.
        </p>
        <div className="flex flex-wrap gap-2">
          <span className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground">
            <Database className="size-3.5" /> Your project, your data
          </span>
          <span className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" /> Row Level Security on every
            table
          </span>
          <span className="glass-quiet inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-muted-foreground">
            <Sparkles className="size-3.5" /> Guest mode needs no account
          </span>
        </div>
      </header>

      {/* Status */}
      <section className="glass glass-edge-line relative overflow-hidden rounded-3xl p-6">
        <div
          aria-hidden="true"
          className="absolute -top-20 -right-10 size-56 rounded-full bg-[radial-gradient(circle,var(--glass-highlight),transparent_65%)]"
        />
        <div className="relative flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <Database className="size-4 text-muted-foreground" />
            <h2 className="text-sm font-medium tracking-tight">
              Connection status
            </h2>
            <span
              className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.6rem] tracking-[0.18em] uppercase ${
                configured
                  ? "border-border/25 bg-foreground/12 text-foreground"
                  : "border-border/10 bg-foreground/4 text-muted-foreground"
              }`}
            >
              <span
                className={`size-1.5 rounded-full ${
                  configured
                    ? "bg-foreground shadow-[0_0_10px_2px_var(--glass-highlight)]"
                    : "bg-foreground/40"
                }`}
              />
              {configured ? "Configured" : "Not configured"}
            </span>
          </div>

          <dl className="grid gap-2 font-mono text-xs sm:grid-cols-2">
            <div className="glass-quiet flex items-center justify-between gap-3 rounded-xl px-3 py-2.5">
              <dt className="text-muted-foreground">
                NEXT_PUBLIC_SUPABASE_URL
              </dt>
              <dd className="truncate text-foreground/90">
                {env.url ? (host ?? "invalid URL") : "missing"}
              </dd>
            </div>
            <div className="glass-quiet flex items-center justify-between gap-3 rounded-xl px-3 py-2.5">
              <dt className="text-muted-foreground">
                NEXT_PUBLIC_SUPABASE_ANON_KEY
              </dt>
              <dd className="text-foreground/90">
                {env.anonKey ? "present" : "missing"}
              </dd>
            </div>
          </dl>

          <p className="text-xs leading-relaxed text-muted-foreground">
            {configured
              ? "Both values are present. Run the three migrations in supabase/migrations, then create an account. Row Level Security protects every table, so the publishable key is safe in the browser."
              : "Add both values to .env.local, restart the server, then reload this page. The app runs without Supabase: the workspace falls back to guest mode in this browser instead of showing an error."}
          </p>
        </div>
      </section>

      {/* What you need */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
            Before you start
          </span>
          <h2 className="text-xl font-medium tracking-tight">
            You need three things
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="glass-quiet flex flex-col gap-2 rounded-2xl p-4">
            <Globe className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium tracking-tight">
              A free Supabase account
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Sign up at supabase.com. The free tier is enough for personal use.
            </p>
          </div>
          <div className="glass-quiet flex flex-col gap-2 rounded-2xl p-4">
            <FileKey2 className="size-4 text-muted-foreground" />
            <h3 className="text-sm font-medium tracking-tight">
              A local copy of this project
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Clone the repository and run npm install once. The .env.local file
              lives here, on your machine only.
            </p>
          </div>
          <div className="glass-quiet flex flex-col gap-2 rounded-2xl p-4">
            <Terminal className="size-3.5 text-muted-foreground" />
            <h3 className="text-sm font-medium tracking-tight">
              Ten quiet minutes
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Six short steps below. Most of the time is waiting for the project
              to start.
            </p>
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
            01 — Walkthrough
          </span>
          <h2 className="text-xl font-medium tracking-tight">
            Six steps, about ten minutes
          </h2>
        </div>

        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="glass glass-spec lift group flex gap-4 rounded-2xl p-5 hover:border-border-strong/16 sm:p-6"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-full border border-border/10 bg-foreground/5 font-mono text-[0.65rem] text-muted-foreground transition-colors duration-400 group-hover:border-border-strong/25 group-hover:text-foreground">
                {String(index + 1).padStart(2, "0")}
              </span>
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <h3 className="text-sm font-medium tracking-tight">
                    {step.title}
                  </h3>
                  <span className="font-mono text-[0.6rem] tracking-[0.16em] text-muted-foreground uppercase">
                    {step.time}
                  </span>
                </div>
                <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
                <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground/80">
                  {step.detail}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* Environment */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
            02 — Environment
          </span>
          <h2 className="text-xl font-medium tracking-tight">
            What goes in .env.local
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Only two values are needed for the app. The service_role key is only
            for the isolation test and never belongs in the browser.
          </p>
        </div>

        <div className="glass relative overflow-hidden rounded-2xl">
          <div className="flex items-center justify-between border-b border-border/8 px-4 py-2.5">
            <span className="inline-flex items-center gap-2 font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase">
              <Terminal className="size-3.5" />
              .env.local
            </span>
            <CopyButton value={envBlock} label="Copy environment block" />
          </div>
          <pre className="overflow-x-auto px-4 py-4 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap text-foreground/85">
            <code>{envBlock}</code>
          </pre>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="glass-quiet rounded-2xl p-4">
            <p className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
              NEXT_PUBLIC_SUPABASE_URL
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              The Project URL from Settings, then API. It starts with https://
              and ends with supabase.co. No trailing slash.
            </p>
          </div>
          <div className="glass-quiet rounded-2xl p-4">
            <p className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
              NEXT_PUBLIC_SUPABASE_ANON_KEY
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              The publishable (anon) key from the same page. Safe in the
              browser; Row Level Security does the protecting.
            </p>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          Full walkthrough, migrations and the isolation test:{" "}
          <span className="font-mono text-foreground/80">
            docs/setup/supabase.md
          </span>
          . It is in the repository, next to this page.
        </p>
      </section>

      {/* Security */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
            03 — Safety
          </span>
          <h2 className="text-xl font-medium tracking-tight">
            Key rules, before you paste anything
          </h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {safetyRules.map((rule) => (
            <div
              key={rule.title}
              className="glass-quiet flex flex-col gap-1.5 rounded-2xl p-4 transition-colors duration-300 hover:border-border-strong/16"
            >
              <h3 className="inline-flex items-center gap-2 text-sm font-medium tracking-tight">
                <ShieldCheck className="size-3.5 text-muted-foreground" />
                {rule.title}
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {rule.body}
              </p>
            </div>
          ))}
        </div>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <KeyRound className="size-3.5" />
          Rotate keys in the Supabase dashboard if a value ever leaks.
        </p>
      </section>

      {/* Guest mode */}
      <section className="glass glass-edge-line flex flex-col gap-3 rounded-3xl p-6">
        <div className="flex items-center gap-2">
          <Sparkles className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium tracking-tight">
            No account yet? Guest mode works now.
          </h2>
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Open the workspace without signing in. You get the whole system —
          capture, notebook, Stage 1 and Stage 2, graph, profile and the
          playground — saved only in this browser. Nothing is sent to a server
          except the text you ask AI to draft. When you are ready, connect
          Supabase above and your account data lives in your own project
          instead.
        </p>
        <Link
          href="/workspace"
          className="glass-raised sheen group inline-flex w-fit items-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          Open the workspace as guest
          <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
        </Link>
      </section>

      {/* Troubleshooting */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <span className="font-mono text-[0.6rem] tracking-[0.28em] text-muted-foreground uppercase">
            04 — When something goes wrong
          </span>
          <h2 className="text-xl font-medium tracking-tight">Quick fixes</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {trouble.map((item) => (
            <div
              key={item.symptom}
              className="glass-quiet flex flex-col gap-1.5 rounded-2xl p-4 transition-colors duration-300 hover:border-border-strong/16"
            >
              <h3 className="inline-flex items-center gap-2 text-sm font-medium tracking-tight">
                <TriangleAlert className="size-3.5 text-muted-foreground" />
                {item.symptom}
              </h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {item.fix}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-4 text-xs">
        <Link
          href="/"
          className="link-underline inline-flex min-h-11 items-center text-muted-foreground transition-colors duration-300 hover:text-foreground sm:min-h-0"
        >
          Back to start
        </Link>
        <Link
          href="/workspace"
          className="link-underline inline-flex min-h-11 items-center text-muted-foreground transition-colors duration-300 hover:text-foreground sm:min-h-0"
        >
          Open the workspace
        </Link>
      </div>
    </div>
  );
}
