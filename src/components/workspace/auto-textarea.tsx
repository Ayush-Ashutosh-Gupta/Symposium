"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

type Props = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  minLines?: number;
  maxHeight?: number;
};

/**
 * A text box that grows with its text.
 *
 * - Height follows the content (auto height).
 * - Minimum height comes from minLines (default 3 lines).
 * - Scrolling starts only after maxHeight (default 320px).
 * - The line length stays readable: wrap on, no side scroll, and a
 *   max width through the parent container in callers.
 *
 * Nothing typed is ever clipped: overflow is visible while the box grows,
 * and only inside the box after the cap.
 */
export function AutoTextarea({
  className,
  minLines = 3,
  maxHeight = 320,
  value,
  onChange,
  rows,
  ...rest
}: Props) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    const lineHeight = parseFloat(getComputedStyle(el).lineHeight) || 22;
    const minH = lineHeight * minLines + 24;
    const next = Math.max(minH, el.scrollHeight);
    el.style.height = `${next}px`;
    el.style.overflowY = next >= maxHeight ? "auto" : "hidden";
  }, [value, minLines, maxHeight]);

  return (
    <textarea
      {...rest}
      ref={ref}
      value={value}
      onChange={onChange}
      rows={rows ?? minLines}
      className={cn(
        "w-full max-w-prose min-w-0 resize-none leading-relaxed wrap-break-word",
        className,
      )}
      style={{ maxHeight, ...rest.style }}
    />
  );
}
