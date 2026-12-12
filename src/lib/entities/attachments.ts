import { z } from "zod";

/**
 * Attachment rules (ADR 0009).
 *
 * One shared schema in the data layer: the same limits apply in account
 * mode (Supabase Storage) and in guest mode (IndexedDB in the browser).
 * Text the app can read from a file is stored with the attachment and may
 * support a link (shared ground) and may be sent to the AI as context.
 */

/** 25 MB per file. Bigger files get a plain error, never a silent cut. */
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024;
/** At most 20 attachments per entry. */
export const MAX_ATTACHMENTS_PER_ENTRY = 20;
/** Text read from a file is capped so storage and AI calls stay sane. */
export const MAX_ATTACHMENT_TEXT_CHARS = 20000;

export const attachmentKinds = ["image", "audio", "document"] as const;
export type AttachmentKind = (typeof attachmentKinds)[number];

const shortText = (max: number) => z.string().trim().max(max);

export const attachmentSchema = z.object({
  id: z.uuid(),
  /** Original file name, trimmed for display. */
  name: shortText(300).min(1),
  /** Browser-reported type, or the detected type. */
  mimeType: shortText(200).default("application/octet-stream"),
  kind: z.enum(attachmentKinds),
  sizeBytes: z.number().int().min(0),
  /** Account mode: path inside the private bucket. Guest mode: empty. */
  storagePath: shortText(1000).default(""),
  /**
   * Account mode: a short-lived signed link, made when the list loads.
   * Guest mode: an object link to the stored file. Never persisted.
   */
  url: z.string().max(4000).default(""),
  /** Text read from the file, for links and AI context. Empty when none. */
  extractedText: shortText(MAX_ATTACHMENT_TEXT_CHARS).default(""),
  /** One short line that sums the file up, for the AI step. */
  summary: shortText(600).default(""),
  /** Audio length in seconds, when known. */
  durationSeconds: z.number().min(0).max(86400).optional(),
  createdAt: z.string(),
});

export type Attachment = z.infer<typeof attachmentSchema>;

export const DOCUMENT_EXTENSIONS = new Set([
  "pdf",
  "txt",
  "md",
  "csv",
  "tsv",
  "xls",
  "xlsx",
  "ods",
  "doc",
  "docx",
  "rtf",
  "odt",
  "json",
]);

export const IMAGE_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "bmp",
  "avif",
  "svg",
]);

export const AUDIO_EXTENSIONS = new Set([
  "mp3",
  "wav",
  "ogg",
  "m4a",
  "webm",
  "aac",
  "flac",
]);

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  if (dot < 0 || dot === name.length - 1) return "";
  return name.slice(dot + 1).toLowerCase();
}

/** The kind of a file from its name and type. Null when not allowed. */
export function attachmentKindOf(
  name: string,
  mimeType: string,
): AttachmentKind | null {
  const ext = extensionOf(name);
  const mime = mimeType.trim().toLowerCase();
  if (IMAGE_EXTENSIONS.has(ext) || mime.startsWith("image/")) return "image";
  if (AUDIO_EXTENSIONS.has(ext) || mime.startsWith("audio/")) return "audio";
  if (
    DOCUMENT_EXTENSIONS.has(ext) ||
    mime.startsWith("text/") ||
    mime === "application/pdf" ||
    mime === "application/json" ||
    mime === "application/msword" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime === "application/vnd.ms-excel" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    mime === "application/vnd.oasis.opendocument.spreadsheet" ||
    mime === "application/vnd.oasis.opendocument.text"
  ) {
    return "document";
  }
  return null;
}

/** Plain error when a file cannot be accepted, else null. */
export function attachmentError(input: {
  name: string;
  mimeType: string;
  sizeBytes: number;
  currentCount: number;
}): string | null {
  if (input.currentCount >= MAX_ATTACHMENTS_PER_ENTRY) {
    return `That entry already has ${MAX_ATTACHMENTS_PER_ENTRY} attachments. Remove one first.`;
  }
  if (!input.name.trim()) return "That file has no name.";
  if (input.sizeBytes > MAX_ATTACHMENT_BYTES) {
    return `“${input.name}” is too large. The limit is 25 MB per file.`;
  }
  if (!attachmentKindOf(input.name, input.mimeType)) {
    return `“${input.name}” is not a type this app accepts. Use a document (PDF, text, Markdown, spreadsheet), an image, or an audio file.`;
  }
  return null;
}

/** Human size, for the list. */
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

/** Audio length as m:ss, for the list. */
export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const total = Math.round(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** The small label shown for a file type. */
export function attachmentTypeLabel(attachment: {
  name: string;
  mimeType: string;
  kind: AttachmentKind;
}): string {
  const ext = extensionOf(attachment.name);
  if (ext) return ext.toUpperCase();
  const mime = attachment.mimeType.toLowerCase();
  if (mime === "application/pdf") return "PDF";
  if (mime.startsWith("image/")) return "Image";
  if (mime.startsWith("audio/")) return "Audio";
  if (mime.startsWith("text/")) return "Text";
  return attachment.kind === "document"
    ? "Document"
    : attachment.kind === "image"
      ? "Image"
      : "Audio";
}

/**
 * Text read from an attachment, capped. Used for shared ground and AI
 * context. Binary files keep their summary only.
 */
export function attachmentTextForContext(
  attachments: Pick<Attachment, "name" | "extractedText" | "summary">[],
): string {
  const parts: string[] = [];
  for (const item of attachments) {
    const text = item.extractedText.trim();
    if (text) {
      parts.push(`[${item.name}]\n${text.slice(0, MAX_ATTACHMENT_TEXT_CHARS)}`);
    } else if (item.summary.trim()) {
      parts.push(`[${item.name}] ${item.summary.trim()}`);
    }
  }
  return parts.join("\n\n").slice(0, 24000);
}

/** Clean a raw attachment list. Invalid rows are dropped, never trusted. */
export function cleanAttachments(raw: unknown): Attachment[] {
  if (!Array.isArray(raw)) return [];
  const out: Attachment[] = [];
  for (const row of raw.slice(0, MAX_ATTACHMENTS_PER_ENTRY)) {
    const parsed = attachmentSchema.safeParse(row);
    if (!parsed.success) continue;
    const error = attachmentError({
      name: parsed.data.name,
      mimeType: parsed.data.mimeType,
      sizeBytes: parsed.data.sizeBytes,
      currentCount: 0,
    });
    if (error) continue;
    out.push(parsed.data);
  }
  return out;
}
