import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared glass surface. Server-safe: no state, no pointer tracking. */
export function GlassPanel({
  children,
  className,
  ...rest
}: React.ComponentProps<"div"> & { children?: ReactNode }) {
  return (
    <div className={cn("glass rounded-3xl", className)} {...rest}>
      {children}
    </div>
  );
}
