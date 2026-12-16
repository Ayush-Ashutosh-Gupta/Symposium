"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense } from "react";
import { navLinks } from "@/config/site";
import { LiquidTabs } from "@/components/liquid-glass/liquid-tabs";

const navClassName =
  "scrollbar-none relative flex min-w-0 w-full items-center gap-1 sm:w-auto sm:flex-none sm:flex-nowrap";

function NavLinksInner() {
  const pathname = usePathname();
  const router = useRouter();

  const labels = navLinks.map((link) => link.label);
  const hrefs = navLinks.map((link) => link.href);

  const activeIndex = Math.max(
    0,
    navLinks.findIndex((link) =>
      link.href === "/" ? pathname === "/" : pathname.startsWith(link.href),
    ),
  );

  return (
    <nav aria-label="Main" className={navClassName}>
      <LiquidTabs
        items={labels}
        hrefs={hrefs}
        ariaLabel="Main"
        activeIndex={activeIndex}
        onIndexChange={(index) => router.push(hrefs[index])}
        caption=""
        hint=""
        className="w-full sm:w-auto"
      />
    </nav>
  );
}

function NavFallback() {
  return (
    <nav aria-label="Main" className={navClassName} aria-hidden="true">
      <div className="flex w-full items-center gap-1 sm:w-auto">
        {navLinks.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className="inline-flex min-h-11 items-center rounded-full px-3 py-1.5 text-xs tracking-[0.14em] whitespace-nowrap text-muted-foreground uppercase transition-colors duration-300 sm:min-h-0 sm:px-4 sm:text-sm"
          >
            {link.label}
          </Link>
        ))}
      </div>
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
