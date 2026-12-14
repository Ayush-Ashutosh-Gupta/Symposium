"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useGlassPointer } from "@/hooks/use-glass-pointer";

export type NotificationItem = {
  id: string;
  label: string;
  meta: string;
};

type Props = {
  /** Controlled list. When omitted the component keeps a small demo stack. */
  items?: NotificationItem[];
  onDismiss?: (id: string) => void;
  onPush?: () => void;
  pushLabel?: string;
  emptyLabel?: string;
  pushIt?: boolean;
};

const SEED: NotificationItem[] = [
  { id: "notice-1", label: "Scope created", meta: "2m" },
  { id: "notice-2", label: "Stage 1 outline ready", meta: "5m" },
  { id: "notice-3", label: "Connection draft saved", meta: "9m" },
];

const POOL = [
  "Self-observation captured",
  "Reveal gate approved",
  "String linked to scope",
  "Source attached",
];

type CardProps = {
  item: NotificationItem;
  leaving: boolean;
  onDismiss: (id: string) => void;
};

function NoticeCard({ item, leaving, onDismiss }: CardProps) {
  const { ref, handlers } = useGlassPointer<HTMLDivElement>();

  return (
    <div
      ref={ref}
      {...handlers}
      className={cn(
        "glass glass-spec glass-edge-line group/notice relative flex items-center gap-3 rounded-2xl py-3.5 pr-12 pl-4",
        "transition-[transform,opacity,filter,border-color] duration-400 ease-[cubic-bezier(0.22,1,0.36,1)]",
        "hover:-translate-y-0.5 hover:border-border-strong/16",
        leaving && "pointer-events-none translate-y-3 scale-[0.94] opacity-0",
      )}
    >
      <span
        aria-hidden="true"
        className="size-2.5 shrink-0 rounded-full bg-foreground shadow-[0_0_14px_2px_var(--glass-highlight)]"
      />
      <p className="flex-1 truncate text-sm text-foreground/90">{item.label}</p>
      <span className="font-mono text-xs text-muted-foreground tabular-nums">
        {item.meta}
      </span>
      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        aria-label={`Dismiss ${item.label}`}
        className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full border border-border/10 bg-foreground/5 text-muted-foreground opacity-0 transition-all duration-300 group-hover/notice:opacity-100 hover:bg-foreground/12 hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}

/**
 * Notification stack: cards sit in a tight pile, lift on hover and collapse
 * when dismissed. Pass `items` to drive it from real events; leave it empty for
 * the demo stack in the interface lab.
 */
export function NotificationStack({
  items,
  onDismiss,
  onPush,
  pushLabel = "Push a notification",
  emptyLabel = "No notifications. The stack is clear.",
  pushIt = true,
}: Props) {
  const [demoItems, setDemoItems] = useState<NotificationItem[]>(SEED);
  const [leaving, setLeaving] = useState<string[]>([]);
  const [pushed, setPushed] = useState(0);

  const controlled = items !== undefined;
  const list = items ?? demoItems;

  function dismiss(id: string) {
    setLeaving((current) =>
      current.includes(id) ? current : [...current, id],
    );
    onDismiss?.(id);

    window.setTimeout(() => {
      if (!controlled) {
        setDemoItems((current) => current.filter((item) => item.id !== id));
      }
      setLeaving((current) => current.filter((entry) => entry !== id));
    }, 340);
  }

  function push() {
    if (onPush) {
      onPush();
      return;
    }
    const label = POOL[pushed % POOL.length];
    setPushed((count) => count + 1);
    setDemoItems((current) => [
      { id: `notice-${Date.now()}`, label, meta: "now" },
      ...current,
    ]);
  }

  const showPush = pushIt && (!controlled || Boolean(onPush));

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2.5" role="list">
        {list.map((item) => (
          <div key={item.id} role="listitem">
            <NoticeCard
              item={item}
              leaving={leaving.includes(item.id)}
              onDismiss={dismiss}
            />
          </div>
        ))}
        {list.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border/12 px-4 py-6 text-center text-sm text-muted-foreground">
            {emptyLabel}
          </p>
        ) : null}
      </div>

      {showPush ? (
        <button
          type="button"
          onClick={push}
          className="glass-quiet group inline-flex w-fit items-center gap-2 rounded-full px-3.5 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:text-foreground"
        >
          <Plus className="size-3.5 transition-transform duration-300 group-hover:rotate-90" />
          {pushLabel}
        </button>
      ) : null}
    </div>
  );
}
