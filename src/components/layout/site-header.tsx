import Link from "next/link";
import { NavLinks } from "@/components/layout/nav-links";
import { siteConfig } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40">
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-2 sm:px-6">
        <div className="glass flex items-center justify-between gap-3 rounded-full px-3 py-2 sm:px-4">
          <Link
            href="/"
            className="group flex items-center gap-2.5 rounded-full px-1 py-1"
          >
            <span className="relative grid size-7 place-items-center rounded-full border border-white/15 bg-white/8 transition-all duration-500 group-hover:border-white/30 group-hover:bg-white/12">
              <span className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_20%,oklch(1_0_0_/_35%),transparent_60%)]" />
              <span className="relative size-1.5 rounded-full bg-white shadow-[0_0_10px_2px_oklch(1_0_0_/_60%)]" />
            </span>
            <span className="hidden text-xs font-medium tracking-[0.26em] text-foreground uppercase sm:inline">
              {siteConfig.name}
            </span>
          </Link>

          <span className="hidden font-mono text-[0.6rem] tracking-[0.24em] text-muted-foreground uppercase lg:inline">
            {siteConfig.tagline}
          </span>

          <NavLinks />
        </div>
      </div>
    </header>
  );
}
