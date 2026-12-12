"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import { navLinks } from "@/config/site";
import { cn } from "@/lib/utils";

function NavLinksInner() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main" className="flex items-center gap-1 overflow-x-auto">
      {navLinks.map((link) => {
        const active =
          link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-full px-2.5 py-1.5 text-[0.65rem] tracking-[0.14em] whitespace-nowrap uppercase transition-all duration-300 sm:px-3 sm:text-xs",
              "hideOnMobile" in link &&
                link.hideOnMobile &&
                "hidden sm:inline-flex",
              active
                ? "bg-white/10 text-foreground shadow-[inset_0_1px_0_oklch(1_0_0_/_22%)]"
                : "text-muted-foreground hover:bg-white/5 hover:text-foreground",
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
    <nav
      aria-label="Main"
      className="flex items-center gap-1 overflow-x-auto"
      aria-hidden="true"
    >
      {navLinks.map((link) => (
        <span
          key={link.href}
          className={cn(
            "rounded-full px-2.5 py-1.5 text-[0.65rem] tracking-[0.14em] whitespace-nowrap text-muted-foreground uppercase sm:px-3 sm:text-xs",
            "hideOnMobile" in link &&
              link.hideOnMobile &&
              "hidden sm:inline-flex",
          )}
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
