"use client";

import { useState } from "react";
import { ArrowDownToLine, Loader2 } from "lucide-react";
import { DownloadDial } from "@/components/liquid-glass/download-dial";
import type { GuestApi } from "@/lib/guest/api";
import { guestExport } from "@/lib/guest/store";

type Props = {
  count: number;
  onDone: (message: string) => void;
  onError: (message: string) => void;
  guest?: GuestApi;
};

/**
 * Export panel. The dial follows the bytes actually received, so the progress
 * is the transfer, not a decorative timer.
 */
export function ExportPanel({ count, onDone, onError, guest }: Props) {
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");

  async function runExport() {
    if (busy) return;
    setBusy(true);
    setStatus("idle");
    setProgress(0);

    try {
      if (guest) {
        const payload = guestExport(guest.stats);
        const blob = new Blob([JSON.stringify(payload, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "symposium-guest-export.json";
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
        setProgress(1);
        setStatus("done");
        onDone(
          `Exported ${count} ${count === 1 ? "entry" : "entries"} from this browser.`,
        );
        return;
      }
      const response = await fetch("/api/export", { cache: "no-store" });
      if (!response.ok) {
        onError(
          response.status === 401
            ? "Sign in again to export your entries."
            : "The export could not be prepared.",
        );
        setStatus("error");
        return;
      }

      const total = Number(response.headers.get("content-length") ?? 0);
      const reader = response.body?.getReader();
      const chunks: Uint8Array[] = [];
      let received = 0;

      if (reader) {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            setProgress(total > 0 ? Math.min(0.98, received / total) : 0.5);
          }
        }
      }

      const blob = new Blob(chunks as BlobPart[], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "symposium-export.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      setProgress(1);
      setStatus("done");
      onDone(`Exported ${count} ${count === 1 ? "entry" : "entries"}.`);
    } catch {
      setStatus("error");
      onError("The export failed. Check the connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="glass glass-edge-line flex flex-col items-center gap-4 rounded-3xl p-5 sm:p-6">
      <header className="flex w-full items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">Export</h2>
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          JSON
        </span>
      </header>

      <DownloadDial
        progress={progress}
        label={
          busy
            ? "Preparing export"
            : status === "done"
              ? "Download ready"
              : status === "error"
                ? "Export failed"
                : "Ready"
        }
        detail={`${count} ${count === 1 ? "entry" : "entries"}`}
        className="scale-[0.86]"
      />

      <button
        type="button"
        onClick={runExport}
        disabled={busy}
        aria-busy={busy}
        className="glass-raised sheen group inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <ArrowDownToLine className="size-4 transition-transform duration-300 group-hover:translate-y-0.5" />
        )}
        {busy ? "Exporting…" : "Export everything"}
      </button>
    </section>
  );
}
