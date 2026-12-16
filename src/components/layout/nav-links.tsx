"use client";

import Link from "next/link";
import { Suspense, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { navLinks } from "@/config/site";
import { cn } from "@/lib/utils";

const navClassName =
  "scrollbar-none relative flex min-w-0 w-full items-center gap-1 sm:w-auto sm:flex-none sm:flex-nowrap";

function NavLinksInner() {
  const pathname = usePathname();
  const listRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ left: 0, width: 0 });

  const activeIndex = navLinks.findIndex((link) =>
    link.href === "/" ? pathname === "/" : pathname.startsWith(link.href),
  );

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const node = list.querySelector<HTMLAnchorElement>(
      `[data-nav-index="${activeIndex}"]`,
    );
    if (!node) return;
    setBox({ left: node.offsetLeft, width: node.offsetWidth });
  }, [activeIndex, pathname]);

  return (
    <nav aria-label="Main" className={navClassName}>
      <div
        ref={listRef}
        className="relative flex w-full items-center gap-1 sm:w-auto"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1 bottom-1 rounded-full border border-border/20 bg-foreground/10 shadow-[inset_0_1px_0_var(--glass-highlight)] transition-all duration-300 ease-out"
          style={{ left: box.left, width: box.width }}
        />
        {navLinks.map((link, index) => {
          const active = index === activeIndex;
          return (
            <Link
              key={link.href}
              href={link.href}
              data-nav-index={index}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative z-10 inline-flex min-h-11 items-center rounded-full px-3 py-1.5 text-xs tracking-[0.14em] whitespace-nowrap uppercase transition-colors duration-300 sm:min-h-0 sm:px-4 sm:text-sm",
                active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function NavFallback() {
  return (
    <nav aria-label="Main" className={navClassName} aria-hidden="true">
      <div className="flex w-full items-center gap-1 sm:w-auto">
        {navLinks.map((link) => (
          <span
            key={link.href}
            className="inline-flex min-h-11 items-center rounded-full px-3 py-1.5 text-xs tracking-[0.14em] whitespace-nowrap text-muted-foreground uppercase sm:min-h-0 sm:px-4 sm:text-sm"
          >
            {link.label}
          </span>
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
