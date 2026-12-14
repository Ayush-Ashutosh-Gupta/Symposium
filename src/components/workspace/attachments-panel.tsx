"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  FileText,
  Image as ImageIcon,
  Mic,
  Square,
  Trash2,
  UploadCloud,
  Volume2,
  X,
} from "lucide-react";
import { AutoTextarea } from "@/components/workspace/auto-textarea";
import {
  uploadAttachmentAction,
  removeAttachmentAction,
} from "@/app/(app)/workspace/actions";
import {
  attachmentError,
  attachmentKindOf,
  attachmentTypeLabel,
  cleanAttachments,
  formatBytes,
  formatDuration,
  type Attachment,
} from "@/lib/entities/attachments";
import {
  extractAttachmentText,
  readAudioDuration,
  summariseAttachment,
} from "@/lib/entities/attachment-files";
import {
  deleteGuestFile,
  getGuestFile,
  putGuestFile,
} from "@/lib/guest/attachment-store";
import type { GuestApi } from "@/lib/guest/api";
import { cn } from "@/lib/utils";

type Props = {
  entityId: string;
  /** Current attachments (metadata). Account signed links were made on load. */
  initialAttachments: Attachment[];
  guest?: GuestApi;
  onError?: (message: string) => void;
  onDone?: (message: string) => void;
  /** Called with a snapshot so the AI step can use the attachment text. */
  onAttachmentsChange?: (attachments: Attachment[]) => void;
};

const ACCEPT =
  ".pdf,.txt,.md,.markdown,.csv,.tsv,.xls,.xlsx,.ods,.doc,.docx,.rtf,.odt,.json,.png,.jpg,.jpeg,.gif,.webp,.bmp,.avif,.svg,.mp3,.wav,.ogg,.m4a,.webm,.aac,.flac";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.split(",")[1] ?? "");
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function humanError(err: unknown, fallback: string): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

/**
 * Upload area + list for one entry (ADR 0009).
 *
 * Account mode stores bytes in the private Supabase bucket and metadata
 * with the entry. Guest mode stores bytes in IndexedDB in this browser.
 * Both show the same list, progress, previews and delete.
 */
export function AttachmentsPanel({
  entityId,
  initialAttachments,
  guest,
  onError,
  onDone,
  onAttachmentsChange,
}: Props) {
  const [attachments, setAttachments] = useState<Attachment[]>(() =>
    cleanAttachments(initialAttachments),
  );
  const [guestUrls, setGuestUrls] = useState<Record<string, string>>({});
  const [busyIds, setBusyIds] = useState<Set<string>>(new Set());
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [failed, setFailed] = useState<
    { id: string; name: string; file: File }[]
  >([]);
  const [openImage, setOpenImage] = useState<Attachment | null>(null);
  const imageCloseRef = useRef<() => void>(() => setOpenImage(null));
  const imageOpenRef = useRef(false);
  useEffect(() => {
    imageCloseRef.current = () => setOpenImage(null);
  });

  // Image viewer: Escape closes, page scroll locks behind it, and Back
  // closes it (history entry pushed on open, popped on any close).
  useEffect(() => {
    if (!openImage) return;
    if (!imageOpenRef.current) {
      imageOpenRef.current = true;
      window.history.pushState({ imageViewer: true }, "");
    }
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        imageCloseRef.current();
        if (
          history.state &&
          typeof history.state === "object" &&
          (history.state as { imageViewer?: boolean }).imageViewer
        ) {
          window.history.back();
        }
      }
    }
    function onPop() {
      imageCloseRef.current();
    }
    document.addEventListener("keydown", onKey, true);
    window.addEventListener("popstate", onPop);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      window.removeEventListener("popstate", onPop);
      document.body.style.overflow = prevOverflow;
      imageOpenRef.current = false;
    };
  }, [openImage]);
  const [durations, setDurations] = useState<Record<string, number>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const reportChange = useCallback(
    (next: Attachment[]) => {
      onAttachmentsChange?.(next);
    },
    [onAttachmentsChange],
  );

  // Guest previews: object links to the stored bytes.
  useEffect(() => {
    if (!guest) return;
    let cancelled = false;
    const made: string[] = [];
    (async () => {
      const urls: Record<string, string> = {};
      for (const item of attachments) {
        const blob = await getGuestFile(item.id);
        if (!blob) continue;
        const url = URL.createObjectURL(blob);
        made.push(url);
        urls[item.id] = url;
        if (item.kind === "audio" && !durations[item.id]) {
          const file = new File([blob], item.name, { type: item.mimeType });
          const seconds = await readAudioDuration(file);
          if (seconds) {
            setDurations((prev) => ({ ...prev, [item.id]: seconds }));
          }
        }
      }
      if (!cancelled) setGuestUrls(urls);
    })();
    return () => {
      cancelled = true;
      for (const url of made) URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guest, attachments.map((a) => a.id).join(",")]);

  function markBusy(id: string, on: boolean) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function buildAttachment(file: File): Promise<Attachment | null> {
    const kind = attachmentKindOf(file.name, file.type);
    if (!kind) return null;
    const text = await extractAttachmentText(file);
    const duration =
      kind === "audio" ? await readAudioDuration(file) : undefined;
    return {
      id: crypto.randomUUID(),
      name: file.name.replace(/\s+/g, " ").trim().slice(0, 300) || "file",
      mimeType: file.type || "application/octet-stream",
      kind,
      sizeBytes: file.size,
      storagePath: "",
      url: "",
      extractedText: text,
      summary: summariseAttachment({
        name: file.name,
        kind,
        extractedText: text,
      }),
      durationSeconds: duration,
      createdAt: new Date().toISOString(),
    };
  }

  async function addFile(file: File) {
    const pendingId = crypto.randomUUID();
    setError(null);
    const limitError = attachmentError({
      name: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      currentCount: attachments.length,
    });
    if (limitError) {
      setError(limitError);
      onError?.(limitError);
      return;
    }
    markBusy(pendingId, true);
    setProgress((prev) => ({ ...prev, [pendingId]: 8 }));
    try {
      const attachment = await buildAttachment(file);
      if (!attachment) {
        setError(`“${file.name}” is not a type this app accepts.`);
        return;
      }
      setProgress((prev) => ({ ...prev, [pendingId]: 35 }));
      if (guest) {
        await putGuestFile({
          id: attachment.id,
          blob: file,
          name: attachment.name,
          mimeType: attachment.mimeType,
        });
        setProgress((prev) => ({ ...prev, [pendingId]: 80 }));
        const saved = await guest.addAttachment({
          id: entityId,
          attachment: { ...attachment, storagePath: "" },
        });
        if (!saved.ok) {
          await deleteGuestFile(attachment.id);
          setError(saved.message ?? "The file could not be saved.");
          onError?.(saved.message ?? "The file could not be saved.");
          return;
        }
        setProgress((prev) => ({ ...prev, [pendingId]: 100 }));
        const next = [...attachments, attachment];
        setAttachments(next);
        reportChange(next);
        onDone?.(`Added “${attachment.name}”.`);
      } else {
        const base64 = await fileToBase64(file);
        setProgress((prev) => ({ ...prev, [pendingId]: 70 }));
        const result = await uploadAttachmentAction({
          entityId,
          attachment: { ...attachment, storagePath: "" },
          fileBase64: base64,
        });
        if (!result.ok) {
          setError(result.message);
          onError?.(result.message);
          setFailed((prev) => [
            ...prev,
            { id: pendingId, name: file.name, file },
          ]);
          return;
        }
        setProgress((prev) => ({ ...prev, [pendingId]: 100 }));
        setAttachments(result.attachments);
        reportChange(result.attachments);
        onDone?.(`Added “${attachment.name}”.`);
      }
    } catch (err) {
      const message = humanError(err, "The file could not be uploaded.");
      setError(message);
      onError?.(message);
    } finally {
      markBusy(pendingId, false);
      setProgress((prev) => {
        const next = { ...prev };
        delete next[pendingId];
        return next;
      });
    }
  }

  async function addFiles(list: FileList | File[]) {
    const files = Array.from(list);
    for (const file of files) {
      await addFile(file);
    }
  }

  async function retryFailed(item: { id: string; name: string; file: File }) {
    setFailed((prev) => prev.filter((f) => f.id !== item.id));
    await addFile(item.file);
  }

  async function removeAttachment(attachment: Attachment) {
    setError(null);
    markBusy(attachment.id, true);
    try {
      if (guest) {
        await deleteGuestFile(attachment.id);
        const result = await guest.removeAttachment({
          id: entityId,
          attachmentId: attachment.id,
        });
        if (!result.ok) {
          setError(result.message ?? "The file could not be removed.");
          return;
        }
      } else {
        const result = await removeAttachmentAction({
          entityId,
          attachmentId: attachment.id,
        });
        if (!result.ok) {
          setError(result.message);
          onError?.(result.message);
          return;
        }
        setAttachments(result.attachments);
        reportChange(result.attachments);
        onDone?.(`Removed “${attachment.name}”.`);
        return;
      }
      const next = attachments.filter((a) => a.id !== attachment.id);
      setAttachments(next);
      reportChange(next);
      onDone?.(`Removed “${attachment.name}”.`);
    } catch {
      setError("The file could not be removed. Try again.");
    } finally {
      markBusy(attachment.id, false);
    }
  }

  async function startRecording() {
    setError(null);
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      ) {
        setError(
          "This browser cannot record voice notes. Pick an audio file instead.",
        );
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        if (timerRef.current) window.clearInterval(timerRef.current);
        setRecording(false);
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        const ext = recorder.mimeType.includes("mp4")
          ? "m4a"
          : recorder.mimeType.includes("ogg")
            ? "ogg"
            : "webm";
        const file = new File(
          [blob],
          `voice-note-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`,
          {
            type: blob.type || "audio/webm",
          },
        );
        await addFile(file);
      };
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(
        () => setRecordSeconds((s) => s + 1),
        1000,
      );
    } catch {
      setError("Microphone access was denied. Pick an audio file instead.");
    }
  }

  function stopRecording() {
    recorderRef.current?.stop();
  }

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  function hrefFor(attachment: Attachment): string {
    if (guest) return guestUrls[attachment.id] ?? "";
    return attachment.url ?? "";
  }

  return (
    <section
      aria-label="Attachments"
      className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6"
    >
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">Attachments</h2>
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          {attachments.length} file{attachments.length === 1 ? "" : "s"}
        </span>
      </header>

      <div
        role="button"
        tabIndex={0}
        aria-label="Drop files here, or press Enter to pick files"
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          if (event.dataTransfer.files.length > 0) {
            void addFiles(event.dataTransfer.files);
          }
        }}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={cn(
          "flex flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-all duration-300",
          "hover:border-border-strong/30 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none",
          dragging
            ? "border-border/50 bg-foreground/10"
            : "border-border/18 bg-foreground/3",
        )}
      >
        <UploadCloud className="size-6 text-muted-foreground" aria-hidden />
        <p className="text-sm text-foreground">
          Drag files here, or tap to pick
        </p>
        <p className="max-w-md text-xs leading-relaxed text-muted-foreground">
          Documents (PDF, text, Markdown, spreadsheets), images and audio. Up to
          25 MB per file, 20 per entry.
          {guest
            ? " Files stay in this browser."
            : " Files go to your private storage."}
        </p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          aria-label="Pick files to attach"
          onChange={(event) => {
            if (event.target.files) void addFiles(event.target.files);
            event.target.value = "";
          }}
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="glass-raised sheen inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
        >
          <UploadCloud className="size-3.5" aria-hidden /> Pick files
        </button>
        {!recording ? (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="glass-quiet inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs text-muted-foreground transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/22 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
          >
            <Mic className="size-3.5" aria-hidden /> Record voice note
          </button>
        ) : (
          <button
            type="button"
            onClick={stopRecording}
            className="glass-raised inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-xs focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
          >
            <Square className="size-3.5" aria-hidden /> Stop ·{" "}
            {formatDuration(recordSeconds)}
          </button>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-xs leading-relaxed text-foreground/85">
          {error}
        </p>
      ) : null}

      {failed.length > 0 ? (
        <div className="flex flex-col gap-2" role="alert">
          {failed.map((item) => (
            <div
              key={item.id}
              className="glass-quiet flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5"
            >
              <span className="min-w-0 truncate text-xs">
                “{item.name}” did not upload.
              </span>
              <button
                type="button"
                onClick={() => void retryFailed(item)}
                className="glass-raised inline-flex min-h-11 shrink-0 items-center rounded-full px-3 py-1.5 text-xs transition-all duration-300 hover:-translate-y-0.5 hover:border-border-strong/25 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none sm:min-h-0"
              >
                Try again
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {busyIds.size > 0 ? (
        <div className="flex flex-col gap-1.5" aria-live="polite">
          {Object.entries(progress).map(([id, value]) => (
            <div key={id} className="flex items-center gap-3">
              <span className="w-10 font-mono text-[0.65rem] text-muted-foreground">
                {value}%
              </span>
              <div
                className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10"
                role="progressbar"
                aria-valuenow={value}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="h-full rounded-full bg-foreground/70 transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {attachments.length === 0 ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          No files yet. Text read from a file can support a link and is sent to
          the AI step as your own material.
        </p>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {attachments.map((attachment) => {
            const href = hrefFor(attachment);
            const busy = busyIds.has(attachment.id);
            const duration =
              attachment.durationSeconds ?? durations[attachment.id];
            return (
              <li
                key={attachment.id}
                className="glass-quiet flex items-start gap-3 rounded-2xl p-3.5"
              >
                {attachment.kind === "image" && href ? (
                  <button
                    type="button"
                    onClick={() => setOpenImage(attachment)}
                    aria-label={`Open ${attachment.name} full size`}
                    className="focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={href}
                      alt={attachment.name}
                      className="size-14 shrink-0 rounded-xl object-cover"
                    />
                  </button>
                ) : attachment.kind === "audio" ? (
                  <Volume2
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                ) : (
                  <FileText
                    className="mt-0.5 size-5 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <span className="min-w-0 text-sm font-medium break-all">
                      {attachment.name}
                    </span>
                    <span className="font-mono text-[0.6rem] tracking-[0.14em] text-muted-foreground uppercase">
                      {attachmentTypeLabel(attachment)} ·{" "}
                      {formatBytes(attachment.sizeBytes)}
                      {attachment.kind === "audio" && duration
                        ? ` · ${formatDuration(duration)}`
                        : ""}
                    </span>
                  </div>
                  {attachment.kind === "image" && href ? (
                    <button
                      type="button"
                      onClick={() => setOpenImage(attachment)}
                      className="link-underline w-fit text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground"
                    >
                      <ImageIcon className="mr-1 inline size-3.5" aria-hidden />
                      Open full size
                    </button>
                  ) : null}
                  {attachment.kind === "audio" && href ? (
                    <audio
                      controls
                      preload="metadata"
                      src={href}
                      className="h-9 w-full max-w-md"
                      aria-label={`Player for ${attachment.name}`}
                    />
                  ) : null}
                  {attachment.kind === "document" && href ? (
                    <a
                      href={href}
                      download={attachment.name}
                      className="link-underline inline-flex w-fit items-center gap-1 text-xs text-muted-foreground transition-colors duration-300 hover:text-foreground"
                    >
                      <Download className="size-3.5" aria-hidden /> Download
                    </a>
                  ) : null}
                  {attachment.summary ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {attachment.summary}
                    </p>
                  ) : null}
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void removeAttachment(attachment)}
                  aria-label={`Remove ${attachment.name}`}
                  className="glass-quiet shrink-0 rounded-full p-2 text-muted-foreground transition-all duration-300 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {openImage ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${openImage.name} full size`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/70 p-4"
          onClick={() => setOpenImage(null)}
          onWheel={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onTouchMove={(event) => {
            if (event.target === event.currentTarget) event.preventDefault();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={hrefFor(openImage)}
            alt={openImage.name}
            className="max-h-[88vh] max-w-full rounded-2xl object-contain"
          />
          <button
            type="button"
            onClick={() => setOpenImage(null)}
            aria-label="Close full size image"
            className="glass-raised absolute top-4 right-4 rounded-full p-2.5 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ) : null}
      {/* Keep the growing box helper linked for wrapped editors. */}
      <span className="hidden">
        <AutoTextarea value="" readOnly aria-hidden />
      </span>
    </section>
  );
}
