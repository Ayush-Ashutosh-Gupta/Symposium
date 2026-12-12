/**
 * Reading text out of an uploaded file, in the browser.
 *
 * Text, Markdown and CSV files give their text directly. PDFs and office
 * files give what a plain read can find; images and audio keep a short
 * summary line only. Nothing here uploads anything. The panel sends the
 * file bytes to storage and stores this text with the attachment.
 */

import {
  MAX_ATTACHMENT_TEXT_CHARS,
  attachmentKindOf,
  type Attachment,
} from "@/lib/entities/attachments";

const TEXTY_MIMES = [
  "text/",
  "application/json",
  "application/xml",
  "application/javascript",
];

/** True when the file body itself can be read as text in the browser. */
export function fileIsTextLike(name: string, mimeType: string): boolean {
  const mime = mimeType.trim().toLowerCase();
  const lower = name.toLowerCase();
  if (
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".markdown") ||
    lower.endsWith(".csv") ||
    lower.endsWith(".tsv") ||
    lower.endsWith(".json") ||
    lower.endsWith(".log")
  ) {
    return true;
  }
  return TEXTY_MIMES.some((prefix) => mime.startsWith(prefix));
}

function printableText(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const parts: string[] = [];
  let run = "";
  for (const byte of bytes) {
    if (byte >= 32 && byte < 127) {
      run += String.fromCharCode(byte);
    } else if (byte === 10 || byte === 13 || byte === 9) {
      run += " ";
    } else {
      if (run.length >= 12) parts.push(run);
      run = "";
    }
  }
  if (run.length >= 12) parts.push(run);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** Read text from a file. Returns empty when the file gives no text. */
export async function extractAttachmentText(file: File): Promise<string> {
  const kind = attachmentKindOf(file.name, file.type);
  if (kind === "image" || kind === "audio") return "";
  try {
    if (fileIsTextLike(file.name, file.type)) {
      const text = await file.text();
      return text
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, MAX_ATTACHMENT_TEXT_CHARS);
    }
    const buffer = await file.arrayBuffer();
    const text = printableText(buffer);
    return text.slice(0, MAX_ATTACHMENT_TEXT_CHARS);
  } catch {
    return "";
  }
}

/** One short line that sums a file up for the AI step. */
export function summariseAttachment(input: {
  name: string;
  kind: Attachment["kind"];
  extractedText: string;
}): string {
  const text = input.extractedText.trim();
  if (text) {
    const first = text.split(/(?<=[.!?])\s+/)[0]?.trim() ?? text;
    return first.slice(0, 600);
  }
  if (input.kind === "image") return `Image “${input.name}”.`;
  if (input.kind === "audio") return `Voice note “${input.name}”.`;
  return `File “${input.name}”.`;
}

/** Audio length in seconds from a stored file, when the browser can read it. */
export function readAudioDuration(file: File): Promise<number | undefined> {
  return new Promise((resolve) => {
    if (typeof URL === "undefined" || typeof Audio === "undefined") {
      resolve(undefined);
      return;
    }
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    let done = false;
    const finish = (value?: number) => {
      if (done) return;
      done = true;
      URL.revokeObjectURL(url);
      resolve(value);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => {
      const seconds = audio.duration;
      finish(Number.isFinite(seconds) ? seconds : undefined);
    };
    audio.onerror = () => finish(undefined);
    audio.src = url;
    window.setTimeout(() => finish(undefined), 5000);
  });
}
