import Link from "next/link";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { siteConfig } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40">
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-2 sm:px-6">
        <div className="glass flex flex-col rounded-3xl px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:px-4">
          <Link
            href="/"
            className="group flex w-fit items-center gap-2.5 rounded-full px-1 py-1 sm:min-h-0"
            aria-label={siteConfig.name}
          >
            <span className="relative grid size-7 place-items-center rounded-full border border-border/15 bg-foreground/8 transition-all duration-500 group-hover:border-border-strong/30 group-hover:bg-foreground/12">
              <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_20%,var(--glass-highlight),transparent_60%)]" />
              <span className="relative size-1.5 rounded-full bg-foreground shadow-[0_0_10px_2px_var(--glass-highlight)]" />
            </span>
            <span className="hidden text-xs font-medium tracking-[0.26em] text-foreground uppercase sm:inline">
              {siteConfig.name}
            </span>
          </Link>

          <span className="hidden font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase lg:inline">
            {siteConfig.tagline}
          </span>

          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <NavLinks />
          </div>
        </div>
      </div>
    </header>
  );
}
