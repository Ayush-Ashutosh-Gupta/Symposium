import { describe, expect, it } from "vitest";
import {
  attachmentError,
  attachmentKindOf,
  attachmentTextForContext,
  attachmentTypeLabel,
  cleanAttachments,
  formatBytes,
  formatDuration,
  MAX_ATTACHMENT_BYTES,
  MAX_ATTACHMENTS_PER_ENTRY,
} from "@/lib/entities/attachments";
import { attachmentTermsOf, linkSubjectOf } from "@/lib/entities/domain";
import {
  addGuestAttachment,
  createGuestEntity,
  emptyGuestState,
  removeGuestAttachment,
  type GuestState,
} from "@/lib/guest/store";

function makeObservation(title: string): GuestState {
  const created = createGuestEntity(emptyGuestState(), {
    entityType: "observation",
    title,
    note: "",
  });
  if (!created.ok) throw new Error("setup failed");
  return created.state;
}

const base = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "notes.md",
  mimeType: "text/markdown",
  kind: "document" as const,
  sizeBytes: 1200,
  storagePath: "",
  url: "",
  extractedText: "Rayleigh scattering makes the sky blue at noon.",
  summary: "A note about blue light.",
  createdAt: "2026-12-12T00:00:00.000Z",
};

describe("attachment kinds and limits", () => {
  it("accepts documents, images and audio, and names the kind", () => {
    expect(attachmentKindOf("a.pdf", "application/pdf")).toBe("document");
    expect(attachmentKindOf("a.md", "text/markdown")).toBe("document");
    expect(attachmentKindOf("a.xlsx", "application/vnd.ms-excel")).toBe(
      "document",
    );
    expect(attachmentKindOf("photo.JPG", "")).toBe("image");
    expect(attachmentKindOf("voice.webm", "audio/webm")).toBe("audio");
    expect(
      attachmentKindOf("setup.exe", "application/octet-stream"),
    ).toBeNull();
  });

  it("gives a plain error for size, type and count limits", () => {
    expect(
      attachmentError({
        name: "big.pdf",
        mimeType: "application/pdf",
        sizeBytes: MAX_ATTACHMENT_BYTES + 1,
        currentCount: 0,
      }),
    ).toContain("too large");
    expect(
      attachmentError({
        name: "x.exe",
        mimeType: "application/octet-stream",
        sizeBytes: 10,
        currentCount: 0,
      }),
    ).toContain("not a type this app accepts");
    expect(
      attachmentError({
        name: "a.txt",
        mimeType: "text/plain",
        sizeBytes: 10,
        currentCount: MAX_ATTACHMENTS_PER_ENTRY,
      }),
    ).toContain("already has");
    expect(
      attachmentError({
        name: "a.txt",
        mimeType: "text/plain",
        sizeBytes: 10,
        currentCount: 0,
      }),
    ).toBeNull();
  });

  it("formats bytes and durations for the list", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2.0 KB");
    expect(formatDuration(65)).toBe("1:05");
    expect(
      attachmentTypeLabel({
        name: "notes.md",
        mimeType: "text/markdown",
        kind: "document",
      }),
    ).toBe("MD");
  });

  it("drops invalid rows instead of trusting them", () => {
    const cleaned = cleanAttachments([
      base,
      {
        ...base,
        id: "nope",
        name: "bad.exe",
        mimeType: "application/octet-stream",
      },
      null,
      "text",
    ]);
    expect(cleaned).toHaveLength(1);
    expect(cleaned[0].name).toBe("notes.md");
  });

  it("builds AI context from extracted text and summaries", () => {
    const context = attachmentTextForContext([
      { name: "notes.md", extractedText: "Blue light scatters.", summary: "" },
      { name: "photo.png", extractedText: "", summary: "A blue sky photo." },
    ]);
    expect(context).toContain("[notes.md]");
    expect(context).toContain("Blue light scatters.");
    expect(context).toContain("A blue sky photo.");
  });
});

describe("attachment text supports shared ground", () => {
  it("terms from an uploaded note can back a link explanation", () => {
    const terms = attachmentTermsOf({ attachments: [base] });
    expect(terms.has("rayleigh")).toBe(true);
    expect(terms.has("blue")).toBe(true);

    const subject = linkSubjectOf({
      id: "22222222-2222-4222-8222-222222222222",
      entityType: "observation",
      title: "Why is the sky blue?",
      note: "",
      content: { attachments: [base] },
    });
    expect(subject.terms.has("rayleigh")).toBe(true);
  });

  it("signed links and storage paths never count as words", () => {
    const subject = linkSubjectOf({
      id: "22222222-2222-4222-8222-222222222222",
      entityType: "observation",
      title: "Plain title",
      note: "",
      content: {
        attachments: [
          {
            ...base,
            url: "https://example.test/rayleigh-secret-token",
            storagePath: "user/rayleigh/path",
          },
        ],
      },
    });
    // "rayleigh" still appears via extractedText; the test below isolates
    // the path fields by removing the text.
    const bare = linkSubjectOf({
      id: "22222222-2222-4222-8222-222222222222",
      entityType: "observation",
      title: "Plain title",
      note: "",
      content: {
        attachments: [
          {
            ...base,
            name: "plain.txt",
            extractedText: "",
            summary: "",
            url: "https://example.test/rayleigh-token",
            storagePath: "user/rayleigh/path",
          },
        ],
      },
    });
    expect(subject.terms.has("rayleigh")).toBe(true);
    expect(bare.terms.has("rayleigh")).toBe(false);
    expect(bare.terms.has("token")).toBe(false);
  });
});

describe("guest attachments survive the store rules", () => {
  it("adds and removes attachment metadata on an entry", () => {
    const s1 = makeObservation("With files");
    const id = s1.entities[0].id;
    const added = addGuestAttachment(s1, id, base);
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    const content = added.data.content as unknown as {
      attachments: { name: string }[];
    };
    expect(content.attachments).toHaveLength(1);

    const removed = removeGuestAttachment(added.state, id, base.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    const after = removed.data.content as unknown as {
      attachments: unknown[];
    };
    expect(after.attachments).toHaveLength(0);
  });

  it("enforces the same limits in guest mode", () => {
    const s1 = makeObservation("Limited");
    const id = s1.entities[0].id;
    const tooBig = addGuestAttachment(s1, id, {
      ...base,
      sizeBytes: MAX_ATTACHMENT_BYTES + 1,
    });
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.message).toContain("too large");
  });
});
