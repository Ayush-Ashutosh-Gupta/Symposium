import Link from "next/link";
import { studioCredit, navLinks, siteConfig } from "@/config/site";
import { BrandName } from "@/components/brand/brand-name";

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
      <div className="glass-quiet flex flex-col items-start justify-between gap-3 rounded-2xl px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <span>
          <BrandName /> — {siteConfig.tagline}
        </span>
        <nav
          aria-label="Footer"
          className="flex flex-wrap items-center gap-x-4 gap-y-2"
        >
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="link-underline inline-flex min-h-11 items-center transition-colors duration-300 hover:text-foreground sm:min-h-0"
            >
              {link.label}
            </Link>
          ))}
          <span className="font-mono text-[0.6rem] tracking-[0.2em] uppercase">
            {studioCredit}
          </span>
        </nav>
      </div>
    </footer>
  );
}
