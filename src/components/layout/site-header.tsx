"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { NavLinks } from "@/components/layout/nav-links";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { BrandName } from "@/components/brand/brand-name";
import { siteConfig } from "@/config/site";

/** Scroll distance, in px, at which the bar is fully frosted. */
const FROST_DISTANCE = 220;
/** Smoothing time constant, in ms. Larger values make the morph slower. */
const FROST_TIME_CONSTANT = 180;

function scrollProgress(): number {
  if (typeof window === "undefined") return 0;
  return Math.min(1, Math.max(0, window.scrollY / FROST_DISTANCE));
}

export function SiteHeader() {
  const pillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pill = pillRef.current;
    if (!pill) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = scrollProgress();
    let target = current;
    let frame = 0;
    let lastTime = 0;
    let running = false;

    const apply = (value: number) => {
      pill.style.setProperty("--nav-progress", value.toFixed(4));
      pill.dataset.frosted = value > 0.5 ? "true" : "false";
    };

    const tick = (now: number) => {
      const dt = Math.min(64, Math.max(0, now - lastTime));
      lastTime = now;
      const k = reduce.matches ? 1 : 1 - Math.exp(-dt / FROST_TIME_CONSTANT);
      current += (target - current) * k;
      if (Math.abs(target - current) < 0.001) {
        current = target;
        apply(current);
        running = false;
        frame = 0;
        return;
      }
      apply(current);
      frame = requestAnimationFrame(tick);
    };

    const update = () => {
      target = scrollProgress();
      if (reduce.matches) {
        current = target;
        apply(current);
        return;
      }
      if (running) return;
      running = true;
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    };

    apply(current);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    reduce.addEventListener("change", update);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      reduce.removeEventListener("change", update);
    };
  }, []);

  return (
    <header className="sticky top-0 z-40">
      <div className="mx-auto w-full max-w-6xl px-4 pt-3 pb-2 sm:px-6">
        <div
          ref={pillRef}
          data-frosted="false"
          className="site-nav-glass relative flex flex-col overflow-hidden rounded-3xl px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:rounded-full sm:px-4"
        >
          <span aria-hidden="true" className="site-nav-frost" />
          <span aria-hidden="true" className="site-nav-sheen" />
          <span aria-hidden="true" className="site-nav-rim" />
          <Link
            href="/"
            className="relative z-10 flex w-fit items-center gap-2.5 rounded-full px-1 py-1 sm:min-h-0"
            aria-label={siteConfig.name}
          >
            <Image
              src="/favicon.ico"
              alt=""
              width={20}
              height={20}
              className="size-5 shrink-0 rounded-full"
            />
            <span className="site-nav-ink hidden text-sm font-medium tracking-[0.26em] text-foreground uppercase sm:inline">
              <BrandName />
            </span>
          </Link>

          <span className="site-nav-ink relative z-10 hidden font-mono text-[0.7rem] tracking-[0.24em] text-muted-foreground uppercase lg:inline">
            {siteConfig.tagline}
          </span>

          <div className="relative z-10 flex items-center gap-1.5">
            <ThemeToggle />
            <NavLinks />
          </div>
        </div>
      </div>
    </header>
  );
}
