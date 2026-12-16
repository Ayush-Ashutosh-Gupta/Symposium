"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useSpringValue } from "@/hooks/use-spring-value";

const DEMO_TABS = ["Feed", "Explore", "Reels", "You"];

type Props = {
  items?: string[];
  /** When set, items render as links instead of tabs. */
  hrefs?: string[];
  /** Accessible label for the rail. */
  ariaLabel?: string;
  /** Full names for screen readers when the visible labels are shortened. */
  ariaLabels?: string[];
  /** Controlled index. Omit it for the demo rail. */
  activeIndex?: number;
  onIndexChange?: (index: number) => void;
  caption?: string;
  hint?: string;
  className?: string;
};

/**
 * Liquid tabs: one glass drop slides between labels and stretches while it
 * travels. The stretch comes from the spring velocity, not a keyframe, so fast
 * moves stretch more than slow ones.
 */
export function LiquidTabs({
  items = DEMO_TABS,
  hrefs,
  ariaLabel = "Sections",
  ariaLabels,
  activeIndex,
  onIndexChange,
  caption,
  hint = "Move the pointer across the rail. The indicator lags, stretches and settles like a drop of liquid.",
  className,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null);
  const [internalIndex, setInternalIndex] = useState(2);
  const active = activeIndex ?? internalIndex;
  const [box, setBox] = useState({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;

    const measure = () => {
      const node = list.querySelector<HTMLButtonElement>(
        `[data-index="${active}"]`,
      );
      if (!node) return;
      setBox({ left: node.offsetLeft, width: node.offsetWidth });
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [active, items.length]);

  // Keep the selected label visible when the rail scrolls on narrow screens.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || list.scrollWidth <= list.clientWidth) return;
    list
      .querySelector<HTMLButtonElement>(`[data-index="${active}"]`)
      ?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [active]);

  const dropRef = useRef<HTMLSpanElement>(null);
  const posRef = useRef({ left: 0, width: 0, velocity: 0 });

  // One painter for both springs: each spring updates its own field, then
  // paints. Two callbacks writing transform independently would clobber
  // each other every frame.
  const paint = () => {
    const node = dropRef.current;
    if (!node) return;
    const { left, width, velocity } = posRef.current;
    const stretch = Math.min(Math.abs(velocity) * 0.006, 0.24);
    node.style.width = `${width || 0}px`;
    node.style.transform = `translateX(${left}px) scaleX(${1 + stretch})`;
  };

  useSpringValue(
    box.left,
    (value, velocity) => {
      posRef.current.left = value;
      posRef.current.velocity = velocity;
      paint();
    },
    { stiffness: 260, damping: 24 },
  );
  useSpringValue(
    box.width,
    (value) => {
      posRef.current.width = value;
      paint();
    },
    { stiffness: 240, damping: 26 },
  );

  return (
    <div className={cn("flex flex-col items-center gap-5", className)}>
      {(caption === undefined ? items[active] : caption) ? (
        <p className="text-[0.65rem] tracking-[0.34em] text-muted-foreground uppercase">
          {caption === undefined ? items[active] : caption}
        </p>
      ) : null}

      <div
        ref={listRef}
        role={hrefs ? "navigation" : "tablist"}
        aria-label={ariaLabel}
        className="glass flex max-w-full items-center gap-1 overflow-x-auto overscroll-x-contain rounded-full p-1.5"
      >
        <span
          ref={dropRef}
          aria-hidden="true"
          className="absolute top-1.5 bottom-1.5 left-0 rounded-full border border-border/30 bg-foreground/20 shadow-[inset_0_1px_0_var(--glass-highlight),inset_0_-6px_14px_-8px_var(--glass-highlight),0_12px_32px_-12px_var(--glass-highlight)]"
          style={{
            width: box.width || 0,
            transform: `translateX(${box.left}px)`,
            transformOrigin: "center",
          }}
        />
        {items.map((item, index) =>
          hrefs ? (
            <Link
              key={item}
              href={hrefs[index]}
              aria-current={index === active ? "page" : undefined}
              aria-label={ariaLabels?.[index]}
              data-index={index}
              onClick={() => onIndexChange?.(index)}
              className={cn(
                "relative z-10 inline-flex min-h-11 items-center rounded-full px-2.5 py-2 text-[0.68rem] whitespace-nowrap transition-colors duration-300 sm:min-h-0 sm:px-5 sm:text-sm",
                index === active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground/80",
              )}
            >
              {item}
            </Link>
          ) : (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={index === active}
              aria-label={ariaLabels?.[index]}
              data-index={index}
              onClick={() => {
                if (onIndexChange) onIndexChange(index);
                else setInternalIndex(index);
              }}
              className={cn(
                "relative z-10 inline-flex min-h-11 items-center rounded-full px-2.5 py-2 text-[0.68rem] whitespace-nowrap transition-colors duration-300 sm:min-h-0 sm:px-5 sm:text-sm",
                index === active
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground/80",
              )}
            >
              {item}
            </button>
          ),
        )}
      </div>

      {hint ? (
        <p className="max-w-xs text-center text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
