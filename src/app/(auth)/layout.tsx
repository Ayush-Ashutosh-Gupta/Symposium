import type { ReactNode } from "react";
import Link from "next/link";
import { studioCredit, siteConfig } from "@/config/site";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="mx-auto w-full max-w-6xl px-6 py-6">
        <Link href="/" className="group inline-flex items-center gap-2.5">
          <span className="relative grid size-7 place-items-center rounded-full border border-border/15 bg-foreground/8 transition-all duration-500 group-hover:border-border-strong/30">
            <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_20%,var(--glass-highlight),transparent_60%)]" />
            <span className="relative size-1.5 rounded-full bg-foreground shadow-[0_0_10px_2px_var(--glass-highlight)]" />
          </span>
          <span className="text-xs font-medium tracking-[0.26em] text-foreground uppercase">
            {siteConfig.name}
          </span>
        </Link>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 items-center px-4 pb-16">
        {children}
      </main>
      <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
        <p className="text-center font-mono text-[0.6rem] tracking-[0.2em] text-muted-foreground uppercase">
          {studioCredit}
        </p>
      </footer>
    </div>
  );
}
