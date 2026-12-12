"use client";

import { useState } from "react";
import { MagneticSave } from "@/components/liquid-glass/magnetic-save";
import { createEntityAction } from "@/app/(app)/workspace/actions";
import type { GuestApi } from "@/lib/guest/api";
import { entityTypeMeta, entityTypes } from "@/lib/entities/format";
import {
  entityTitleSchema,
  entityNoteSchema,
  type FieldErrors,
} from "@/lib/entities/validation";
import type { EntityType } from "@/lib/supabase/database.types";
import type { Stage2 } from "@/lib/entities/content";
import { cn } from "@/lib/utils";

const inputClass =
  "h-11 w-full rounded-xl border border-white/10 bg-white/4 px-3.5 text-sm text-foreground transition-all duration-300 placeholder:text-muted-foreground/70 hover:border-white/18 focus:border-white/30 focus:bg-white/7 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/25";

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
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [message, setMessage] = useState<string | null>(null);

  const dirty = title.trim().length > 0 || note.trim().length > 0;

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
    setAiBusy(entityType === "observation" && generateWithAi);
    try {
      let result;
      if (guest) {
        let stage1: unknown;
        let stage2;
        let extras:
          | {
              tags?: string[];
              summary?: string;
              selfString?: { title: string; interpretation: string };
              relatedTitles?: string[];
            }
          | undefined;
        let aiWarning: string | undefined;
        if (entityType === "observation" && generateWithAi) {
          try {
            const response = await fetch("/api/guest-ai", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                entityId: "00000000-0000-4000-8000-000000000000",
                target: "observation",
                consent: true,
                title,
                text: note,
                entityType,
                aiConsentForPersonal: guest.stats.profile.aiConsentForPersonal,
                relatedTitles: guest.stats.entities.map((e) => e.title),
              }),
            });
            const data = (await response.json().catch(() => ({}))) as {
              ok: boolean;
              message?: string;
              draft?: {
                stage1?: unknown;
                stage2?: Stage2;
                tags?: string[];
                summary?: string;
                selfString?: { title: string; interpretation: string };
                relatedTitles?: string[];
              };
            };
            if (data.ok && data.draft) {
              stage1 = data.draft.stage1;
              stage2 = data.draft.stage2;
              aiWarning = data.message;
              extras = {
                tags: data.draft.tags,
                summary: data.draft.summary,
                selfString: data.draft.selfString,
                relatedTitles: data.draft.relatedTitles,
              };
            } else {
              aiWarning =
                "The entry was saved without AI text. Open it and use Generate whole Observation, or write it yourself.";
            }
          } catch {
            aiWarning =
              "The entry was saved without AI text. Open it and use Generate whole Observation, or write it yourself.";
          } finally {
            setAiBusy(false);
          }
        }
        result = await guest.createEntity({
          entityType,
          title,
          note,
          stage1,
          stage2,
          ...(extras ?? {}),
        });
        if (result.status === "saved") result.aiWarning = aiWarning;
      } else {
        result = await createEntityAction({
          entityType,
          title,
          note,
          generateWithAi: entityType === "observation" && generateWithAi,
        });
        setAiBusy(false);
      }
      if (result.status === "saved") {
        const savedTitle = title.trim();
        setAiBusy(false);
        setSaved(true);
        if (result.aiWarning) setMessage(result.aiWarning);
        setTitle("");
        setNote("");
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
              "rounded-full border px-2.5 py-1.5 text-[0.68rem] transition-all duration-300",
              "hover:-translate-y-0.5 focus-visible:ring-2 focus-visible:ring-white/35 focus-visible:outline-none",
              entityType === type
                ? "border-white/30 bg-white/14 text-foreground"
                : "border-white/10 bg-white/4 text-muted-foreground hover:border-white/20 hover:text-foreground/85",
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
          className={cn(inputClass, errors.title && "border-white/40")}
        />
        {errors.title ? (
          <span className="text-xs text-foreground/80">{errors.title}</span>
        ) : null}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className="font-mono text-[0.55rem] tracking-[0.2em] text-muted-foreground uppercase">
          Note (optional)
        </span>
        <textarea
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
            "h-auto resize-y py-3",
            errors.note && "border-white/40",
          )}
        />
        <span className="text-[0.6rem] text-muted-foreground">
          {note.length}/2000 · stored as plain text in your workspace
        </span>
        {errors.note ? (
          <span className="text-xs text-foreground/80">{errors.note}</span>
        ) : null}
      </label>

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
              "relative h-7 w-12 shrink-0 rounded-full border transition-all duration-300 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none",
              generateWithAi
                ? "border-white/35 bg-white/25"
                : "border-white/12 bg-white/5 hover:border-white/22",
            )}
          >
            <span
              className={cn(
                "absolute top-1/2 size-5 -translate-y-1/2 rounded-full bg-white shadow transition-all duration-300",
                generateWithAi ? "left-6" : "left-1",
              )}
            />
          </button>
        </label>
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
