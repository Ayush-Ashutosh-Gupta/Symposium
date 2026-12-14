"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { navLinks } from "@/config/site";
import { cn } from "@/lib/utils";

const navClassName =
  "scrollbar-none flex min-w-0 w-full flex-wrap items-center gap-1 sm:w-auto sm:flex-none sm:flex-nowrap";

function NavLinksInner() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className={navClassName}>
      {navLinks.map((link) => {
        const active =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative inline-flex min-h-11 items-center rounded-full px-2.5 py-1.5 text-[0.65rem] tracking-[0.14em] whitespace-nowrap uppercase transition-all duration-300 sm:min-h-0 sm:px-3 sm:text-xs",
              active
                ? "bg-foreground/10 text-foreground shadow-[inset_0_1px_0_var(--glass-highlight)]"
                : "text-muted-foreground hover:bg-foreground/5 hover:text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function NavFallback() {
  return (
    <nav aria-label="Main" className={navClassName} aria-hidden="true">
      {navLinks.map((link) => (
        <span
          key={link.href}
          className={
            "inline-flex min-h-11 items-center rounded-full px-2.5 py-1.5 text-[0.65rem] tracking-[0.14em] whitespace-nowrap text-muted-foreground uppercase sm:min-h-0 sm:px-3 sm:text-xs"
          }
        >
          {link.label}
        </span>
      ))}
    </nav>
  );
}

export function NavLinks() {
  return (
    <Suspense fallback={<NavFallback />}>
      <NavLinksInner />
    </Suspense>
  );
}
