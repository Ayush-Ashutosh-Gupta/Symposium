import Link from "next/link";
import { builderCredit, navLinks, siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
      <div className="glass-quiet flex flex-col items-start justify-between gap-3 rounded-2xl px-5 py-4 text-xs text-muted-foreground sm:flex-row sm:items-center">
        <span>
          {siteConfig.name} — {siteConfig.tagline}
        </span>
        <div className="flex items-center gap-4">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="link-underline transition-colors duration-300 hover:text-foreground"
            >
              {link.label}
            </Link>
          ))}
          <span className="font-mono text-[0.6rem] tracking-[0.2em] uppercase">
            {builderCredit}
          </span>
        </div>
      </div>
    </footer>
  );
}
