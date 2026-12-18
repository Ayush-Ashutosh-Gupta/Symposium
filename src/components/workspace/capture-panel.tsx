"use client";

import { useRef, useState } from "react";
import { UploadCloud } from "lucide-react";
import { MagneticSave } from "@/components/liquid-glass/magnetic-save";
import { AutoTextarea } from "@/components/workspace/auto-textarea";
import { createEntityAction } from "@/app/(app)/workspace/actions";
import { draftObservation } from "@/lib/ai/service";
import { resolveModelId } from "@/lib/ai/model-store";
import type { GuestApi } from "@/lib/guest/api";
import { entityTypeMeta, entityTypes } from "@/lib/entities/format";
import {
  entityTitleSchema,
  entityNoteSchema,
  type FieldErrors,
} from "@/lib/entities/validation";
import type { EntityType } from "@/lib/supabase/database.types";
import { cn } from "@/lib/utils";
import {
  attachmentError,
  attachmentKindOf,
  attachmentTextForContext,
  formatBytes,
  type Attachment,
} from "@/lib/entities/attachments";
import {
  extractAttachmentText,
  readAudioDuration,
  summariseAttachment,
} from "@/lib/entities/attachment-files";
import { uploadAttachmentAction } from "@/app/(app)/workspace/actions";
import type { CreateEntityState } from "@/app/(app)/workspace/actions";
import { runObservationFlow } from "@/lib/ai/observation-flow";

const inputClass =
  "h-11 w-full rounded-xl border border-border/10 bg-foreground/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-border-strong/18 focus:border-border-strong/30 focus:bg-foreground/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring/25";

type Props = {
  onSaved: (title: string) => void;
  onError: (message: string) => void;
  onCreated: () => void;
  guest?: GuestApi;
};

/** Capture form. Magnetic Save is the save control of a real entry. */
export function CapturePanel({ onSaved, onError, onCreated, guest }: Props) {
  const [entityType, setEntityType] = useState<EntityType>("observation");
  const [generateWithAi, setGenerateWithAi] = useState(true);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiProgress, setAiProgress] = useState(0);
  const [aiLabel, setAiLabel] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [staged, setStaged] = useState<
    { file: File; attachment: Attachment }[]
  >([]);
  const [stageError, setStageError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const stageInputRef = useRef<HTMLInputElement>(null);

  const dirty =
    title.trim().length > 0 || note.trim().length > 0 || staged.length > 0;

  async function stageFiles(list: FileList | File[]) {
    setStageError(null);
    for (const file of Array.from(list)) {
      const error = attachmentError({
        name: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        currentCount: staged.length,
      });
      if (error) {
        setStageError(error);
        continue;
      }
      const kind = attachmentKindOf(file.name, file.type);
      if (!kind) {
        setStageError(`“${file.name}” is not a type this app accepts.`);
        continue;
      }
      const text = await extractAttachmentText(file);
      const duration =
        kind === "audio" ? await readAudioDuration(file) : undefined;
      const attachment: Attachment = {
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
      setStaged((prev) => [...prev, { file, attachment }]);
    }
  }

  function removeStaged(id: string) {
    setStaged((prev) => prev.filter((item) => item.attachment.id !== id));
  }

  async function save() {
    const titleCheck = entityTitleSchema.safeParse(title);
    const noteCheck = entityNoteSchema.safeParse(note);
    const nextErrors: FieldErrors = {};
    if (!titleCheck.success) {
      nextErrors.title =
        titleCheck.error.issues[0]?.message ?? "Check the title.";
    }
    if (!noteCheck.success) {
      nextErrors.note = noteCheck.error.issues[0]?.message ?? "Check the note.";
    }
    setErrors(nextErrors);
    setMessage(null);

    if (Object.keys(nextErrors).length > 0) {
      setSaved(false);
      return;
    }

    setSaving(true);
    setMessage(null);
    const wantsAi = entityType === "observation" && generateWithAi;
    const context = attachmentTextForContext(staged.map((s) => s.attachment));
    let result: CreateEntityState | undefined;
    try {
      // One click makes and saves the whole Observation. The draft step
      // retries a stalled or failed request by itself, then every save step
      // runs to the end without another click.
      if (wantsAi) {
        setAiBusy(true);
        setAiProgress(0);
        setAiLabel("Starting the Observation");
        const flow = await runObservationFlow({
          draft: (report) =>
            draftObservation({
              title,
              note,
              relatedTitles: guest
                ? guest.stats.entities.map((e) => e.title)
                : [],
              context,
              model: resolveModelId(),
              onProgress: report,
            }),
          save: async (draft, step) => {
            if (guest) {
              step(70, "Creating the entry");
              const created = await guest.createEntity({
                entityType,
                title,
                note,
                stage1: draft.stage1,
                stage2: draft.stage2,
                tags: draft.tags,
                summary: draft.summary,
                selfString: draft.selfString,
                relatedTitles: draft.relatedTitles,
              });
              if (created.status !== "saved" || !created.entityId) {
                return {
                  ok: false,
                  message:
                    created.message ?? "The entry was not saved. Try again.",
                };
              }
              const { putGuestFile } =
                await import("@/lib/guest/attachment-store");
              for (let i = 0; i < staged.length; i += 1) {
                const item = staged[i];
                step(
                  78 + Math.round(((i + 1) / staged.length) * 18),
                  "Adding attachments",
                );
                await putGuestFile({
                  id: item.attachment.id,
                  blob: item.file,
                  name: item.attachment.name,
                  mimeType: item.attachment.mimeType,
                });
                await guest.addAttachment({
                  id: created.entityId,
                  attachment: item.attachment,
                });
              }
              created.aiWarning = draft.partial;
              result = created;
              return { ok: true };
            }
            step(70, "Creating the entry");
            const created = await createEntityAction({
              entityType,
              title,
              note,
              generateWithAi: false,
              attachmentContextText: context,
            });
            if (created.status !== "saved" || !created.entityId) {
              return {
                ok: false,
                message:
                  created.message ?? "The entry was not saved. Try again.",
              };
            }
            const id = created.entityId;
            const {
              saveStage1Action,
              saveStage2Action,
              saveObservationExtrasAction,
            } = await import("@/app/(app)/workspace/actions");
            step(78, "Saving Stage 1");
            const stage1Saved = await saveStage1Action({
              id,
              stage1: draft.stage1,
            });
            if (!stage1Saved.ok) {
              return {
                ok: false,
                message: stage1Saved.message ?? "Stage 1 was not saved.",
              };
            }
            step(85, "Saving hidden Stage 2");
            const stage2Saved = await saveStage2Action({
              id,
              stage2: draft.stage2,
            });
            if (!stage2Saved.ok) {
              return {
                ok: false,
                message: stage2Saved.message ?? "Stage 2 was not saved.",
              };
            }
            step(92, "Saving tags, links and summary");
            const extrasSaved = await saveObservationExtrasAction({
              id,
              tags: draft.tags,
              summary: draft.summary,
              selfString: draft.selfString,
              relatedTitles: draft.relatedTitles,
            });
            if (!extrasSaved.ok) {
              return {
                ok: false,
                message: extrasSaved.message ?? "The details were not saved.",
              };
            }
            for (let i = 0; i < staged.length; i += 1) {
              const item = staged[i];
              step(
                94 + Math.round(((i + 1) / staged.length) * 5),
                "Uploading attachments",
              );
              const base64 = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () =>
                  resolve(String(reader.result ?? "").split(",")[1] ?? "");
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(item.file);
              });
              await uploadAttachmentAction({
                entityId: id,
                attachment: item.attachment,
                fileBase64: base64,
              });
            }
            created.aiWarning = draft.partial;
            result = created;
            return { ok: true };
          },
          onProgress: (update) => {
            setAiProgress(update.percent);
            setAiLabel(update.label);
          },
        });
        if (!flow.ok) {
          setAiProgress(0);
          setMessage(flow.message);
          onError(flow.message);
          return;
        }
      } else if (guest) {
        result = await guest.createEntity({ entityType, title, note });
        if (result.status === "saved" && result.entityId) {
          const { putGuestFile } = await import("@/lib/guest/attachment-store");
          for (const item of staged) {
            await putGuestFile({
              id: item.attachment.id,
              blob: item.file,
              name: item.attachment.name,
              mimeType: item.attachment.mimeType,
            });
            await guest.addAttachment({
              id: result.entityId,
              attachment: item.attachment,
            });
          }
        }
      } else {
        result = await createEntityAction({
          entityType,
          title,
          note,
          generateWithAi: false,
          attachmentContextText: context,
        });
        if (result.status === "saved" && result.entityId) {
          for (const item of staged) {
            const base64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                resolve(String(reader.result ?? "").split(",")[1] ?? "");
              reader.onerror = () => reject(reader.error);
              reader.readAsDataURL(item.file);
            });
            await uploadAttachmentAction({
              entityId: result.entityId,
              attachment: item.attachment,
              fileBase64: base64,
            });
          }
        }
      }
      if (!result) {
        setSaved(false);
        setMessage("The entry was not saved. Try again.");
        onError("The entry was not saved. Try again.");
        return;
      }
      if (result.status === "saved") {
        const savedTitle = title.trim();
        setAiBusy(false);
        setSaved(true);
        if (result.aiWarning) setMessage(result.aiWarning);
        setTitle("");
        setNote("");
        setStaged([]);
        onSaved(savedTitle);
        onCreated();
        window.setTimeout(() => setSaved(false), 2400);
        return;
      }

      if (result.fieldErrors) setErrors(result.fieldErrors);
      if (result.message) {
        setMessage(result.message);
        onError(result.message);
      }
      setSaved(false);
    } catch {
      setSaved(false);
      setMessage("The entry was not saved. Try again.");
      onError("The entry was not saved. Try again.");
    } finally {
      setSaving(false);
      setAiBusy(false);
      window.setTimeout(() => {
        setAiProgress(0);
        setAiLabel("");
      }, 800);
    }
  }

  return (
    <section className="glass glass-edge-line flex flex-col gap-4 rounded-3xl p-5 sm:p-6">
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium tracking-tight">Capture</h2>
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          New entry
        </span>
      </header>

      <div
        role="group"
        aria-label="Entity type"
        className="flex flex-wrap gap-1.5"
      >
        {entityTypes.map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={entityType === type}
            onClick={() => setEntityType(type)}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-[0.68rem] transition-all duration-300 sm:min-h-0",
              "hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none",
              entityType === type
                ? "border-border/30 bg-foreground/14 text-foreground"
                : "border-border/10 bg-foreground/4 text-muted-foreground hover:border-border-strong/20 hover:text-foreground/85",
            )}
          >
            {entityTypeMeta[type].label}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Title
        </span>
        <input
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            setSaved(false);
          }}
          maxLength={160}
          placeholder={entityTypeMeta[entityType].summary}
          aria-invalid={Boolean(errors.title)}
          className={cn(inputClass, errors.title && "border-border/40")}
        />
        {errors.title ? (
          <span className="text-xs text-foreground/80">{errors.title}</span>
        ) : null}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Note (optional)
        </span>
        <AutoTextarea
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setSaved(false);
          }}
          rows={3}
          maxLength={2000}
          placeholder="What do you want to remember about it?"
          aria-invalid={Boolean(errors.note)}
          className={cn(
            inputClass,
            "h-auto py-3",
            errors.note && "border-border/40",
          )}
        />
        <span className="text-[0.6rem] text-muted-foreground">
          {note.length}/2000 · stored as plain text in your workspace
        </span>
        {errors.note ? (
          <span className="text-xs text-foreground/80">{errors.note}</span>
        ) : null}
      </label>

      <div className="flex flex-col gap-2">
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Attachments (optional)
        </span>
        <div
          role="button"
          tabIndex={0}
          aria-label="Drop files here, or press Enter to pick files while creating"
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            if (e.dataTransfer.files.length)
              void stageFiles(e.dataTransfer.files);
          }}
          onClick={() => stageInputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              stageInputRef.current?.click();
            }
          }}
          className={cn(
            "flex flex-col items-center gap-1.5 rounded-2xl border border-dashed px-4 py-5 text-center transition-all duration-300 hover:border-border-strong/30 focus-visible:ring-2 focus-visible:ring-ring/35 focus-visible:outline-none",
            dragging
              ? "border-border/50 bg-foreground/10"
              : "border-border/18 bg-foreground/3",
          )}
        >
          <UploadCloud className="size-5 text-muted-foreground" aria-hidden />
          <span className="text-sm">Drag files here, or tap to pick</span>
          <span className="text-xs text-muted-foreground">
            Documents, images and audio. These files become attachments of the
            new entry, and their text helps the AI step.
          </span>
          <input
            ref={stageInputRef}
            type="file"
            multiple
            accept=".pdf,.txt,.md,.markdown,.csv,.tsv,.xls,.xlsx,.ods,.doc,.docx,.rtf,.odt,.json,.png,.jpg,.jpeg,.gif,.webp,.bmp,.avif,.svg,.mp3,.wav,.ogg,.m4a,.webm,.aac,.flac"
            className="sr-only"
            aria-label="Pick files to attach to the new entry"
            onChange={(e) => {
              if (e.target.files) void stageFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>
        {stageError ? (
          <p role="alert" className="text-xs text-foreground/85">
            {stageError}
          </p>
        ) : null}
        {staged.length ? (
          <ul className="flex flex-col gap-1.5">
            {staged.map((item) => (
              <li
                key={item.attachment.id}
                className="glass-quiet flex items-center justify-between gap-3 rounded-xl px-3 py-2"
              >
                <span className="min-w-0 truncate text-xs">
                  {item.attachment.name}{" "}
                  <span className="text-muted-foreground">
                    · {formatBytes(item.attachment.sizeBytes)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => removeStaged(item.attachment.id)}
                  className="text-xs text-muted-foreground hover:text-foreground"
                  aria-label={`Remove ${item.attachment.name}`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <MagneticSave
        saved={saved}
        busy={saving}
        disabled={!dirty || saving}
        idleLabel={
          aiBusy
            ? "Generating …"
            : entityType === "observation" && generateWithAi
              ? "Create + generate"
              : "Save entry"
        }
        savedLabel="Saved"
        detailIdle={
          aiBusy
            ? "AI making Stage 1 + 2"
            : entityType === "observation" && generateWithAi
              ? "Whole Observation in one step"
              : "Store it"
        }
        detailSaved="In workspace"
        onToggle={save}
        className="items-stretch"
      />

      {entityType === "observation" ? (
        <label className="glass-quiet flex items-start justify-between gap-4 rounded-2xl p-4">
          <span className="flex flex-col gap-1">
            <span className="inline-flex items-center gap-1.5 text-sm">
              Generate the whole Observation with AI
            </span>
            <span className="max-w-md text-xs leading-relaxed text-muted-foreground">
              One step makes Stage 1 and Stage 2, plus tags, a summary, links to
              related entries and a suggested Self-String. Stage 2 stays hidden
              until you reveal it. Turn this off to write it yourself.
              Everything stays editable.
            </span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={generateWithAi}
            aria-label="Generate the whole Observation with AI"
            onClick={() => setGenerateWithAi(!generateWithAi)}
            className={cn(
              "relative h-7 w-12 shrink-0 rounded-full border transition-all duration-300 focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none",
              generateWithAi
                ? "border-border/35 bg-foreground/25"
                : "border-border/12 bg-foreground/5 hover:border-border-strong/22",
            )}
          >
            <span
              className={cn(
                "absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-foreground shadow transition-all duration-300",
                generateWithAi ? "left-6" : "left-1",
              )}
            />
          </button>
        </label>
      ) : null}

      {aiBusy || aiProgress > 0 ? (
        <div className="flex flex-col gap-1.5">
          <div
            role="progressbar"
            aria-label="Generating whole Observation"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={aiProgress}
            className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10"
          >
            <div
              className="h-full rounded-full bg-[var(--accent-signal)] transition-all duration-300"
              style={{ width: `${aiProgress}%` }}
            />
          </div>
          <span className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
            {aiLabel || "Generating whole Observation"}… {aiProgress}%
          </span>
        </div>
      ) : null}

      <div aria-live="polite" className="min-h-4">
        {message ? (
          <p className="text-xs leading-relaxed text-foreground/85">
            {message}
          </p>
        ) : null}
      </div>
    </section>
  );
}
