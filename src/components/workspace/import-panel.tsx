"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Loader2 } from "lucide-react";
import { DownloadDial } from "@/components/liquid-glass/download-dial";
import { createEntityAction } from "@/app/(app)/workspace/actions";
import type { GuestApi } from "@/lib/guest/api";

type Props = {
  onDone: (message: string) => void;
  onError: (message: string) => void;
  guest?: GuestApi;
};

type ImportRow = { entityType: string; title: string; note?: string };

export function ImportPanel({ onDone, onError, guest }: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<"idle" | "done" | "error">("idle");
  const [fileName, setFileName] = useState("");

  async function handleFile(file: File) {
    setBusy(true);
    setStatus("idle");
    setProgress(0.05);
    setFileName(file.name);
    try {
      const text = await file.text();
      setProgress(0.35);
      const parsed: unknown = JSON.parse(text);
      const rows: ImportRow[] = Array.isArray(parsed)
        ? (parsed as ImportRow[])
        : ((parsed as { entities?: ImportRow[] }).entities ?? []);
      if (rows.length === 0) throw new Error("empty");
      if (guest) {
        const count = await guest.importRows(
          rows.map((r) => ({
            entityType: r.entityType,
            title: r.title,
            note: typeof r.note === "string" ? r.note : "",
          })),
        );
        setProgress(1);
        setStatus(count > 0 ? "done" : "error");
        onDone(
          count > 0
            ? `Imported ${count} ${count === 1 ? "entry" : "entries"} into this browser.`
            : "No valid entries were found in that file.",
        );
        if (count > 0) router.refresh();
        return;
      }
      let count = 0;
      for (const [i, row] of rows.slice(0, 200).entries()) {
        if (!row || typeof row.title !== "string" || !row.title.trim())
          continue;
        const type = [
          "observation",
          "self_observation",
          "connection",
          "self_string",
        ].includes(row.entityType)
          ? row.entityType
          : "self_observation";
        const result = await createEntityAction({
          entityType: type,
          title: row.title,
          note: typeof row.note === "string" ? row.note : "",
        });
        if (result.status === "saved") count += 1;
        setProgress(0.35 + (0.6 * (i + 1)) / Math.min(rows.length, 200));
      }
      setProgress(1);
      setStatus(count > 0 ? "done" : "error");
      onDone(
        count > 0
          ? `Imported ${count} ${count === 1 ? "entry" : "entries"}.`
          : "No valid entries were found in that file.",
      );
      if (count > 0) router.refresh();
    } catch {
      setStatus("error");
      onError(
        "That file could not be read as a Symposium export. Nothing was imported.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="glass glass-edge-line flex flex-col items-center gap-4 rounded-3xl p-5 sm:p-6"
      aria-label="Import"
    >
      <header className="flex w-full items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">Import</h2>
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          JSON
        </span>
      </header>
      <DownloadDial
        progress={progress}
        label={
          busy
            ? "Reading file"
            : status === "done"
              ? "Import ready"
              : status === "error"
                ? "Import failed"
                : "Ready"
        }
        detail={fileName ? fileName.slice(0, 24) : "No file"}
        className="scale-[0.86]"
      />
      <input
        ref={inputRef}
        type="file"
        accept="application/json,.json"
        className="sr-only"
        aria-label="Choose a JSON file to import"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleFile(f);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => inputRef.current?.click()}
        aria-busy={busy}
        className="glass-raised sheen group inline-flex w-full items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-70"
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <FileUp className="size-4 transition-transform duration-300 group-hover:-translate-y-0.5" />
        )}
        {busy ? "Importing…" : "Import a JSON file"}
      </button>
      <p className="text-center text-[0.65rem] leading-relaxed text-muted-foreground">
        Accepts your own Symposium export. Invalid rows are skipped.
      </p>
    </section>
  );
}
