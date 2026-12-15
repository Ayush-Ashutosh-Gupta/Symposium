import Link from "next/link";
import Image from "next/image";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BrandName } from "@/components/brand/brand-name";
import { siteConfig } from "@/config/site";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40">
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-2 sm:px-6">
        <div className="glass relative flex flex-col overflow-hidden rounded-3xl px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:px-4">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-background/25"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-transparent via-foreground/10 to-transparent"
          />
          <Link
            href="/"
            className="group flex w-fit items-center gap-2.5 rounded-full px-1 py-1 sm:min-h-0"
            aria-label={siteConfig.name}
          >
            <Image
              src="/favicon.ico"
              alt=""
              width={20}
              height={20}
              className="size-5 shrink-0 rounded-full"
            />
            <span className="hidden text-xs font-medium tracking-[0.26em] text-foreground uppercase sm:inline">
              <BrandName />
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
