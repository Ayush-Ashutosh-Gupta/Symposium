"use client";

import type { Stage2 } from "@/lib/entities/content";
import type { Attachment } from "@/lib/entities/attachments";
import type { Comparison } from "@/lib/entities/comparison";
import type { GuestState } from "@/lib/guest/store";
import {
  applyNotebookOp,
  createGuestEntity,
  deleteGuestEntity,
  saveWholeGuestObservation,
  saveGuestObservationExtras,
  guestStudyStats,
  hideGuestStage2,
  importGuestRows,
  logGuestStudy,
  revealGuestStage2,
  saveGuestStage1,
  saveGuestStage2,
  saveGuestResearchNotes,
  saveGuestGuideReview,
  updateGuestContent,
  updateGuestMeta,
  addGuestAttachment,
  removeGuestAttachment,
  saveGuestComparison,
  updateGuestNotebook,
  updateGuestProfile,
  type GuestResult,
} from "@/lib/guest/store";
import type { CreateEntityState } from "@/app/(app)/workspace/actions";
import type { EntityType } from "@/lib/supabase/database.types";
import type { ThemeId } from "@/lib/theme/presets";

/**
 * Guest API (ADR 0007).
 *
 * The account screens call server actions. In guest mode the same screens
 * call this module instead, through the `mode` prop each panel accepts.
 * Every function applies the same pure transitions the account path checks
 * on the server, then persists through the provider.
 */

export type GuestActionState = { ok: boolean; message?: string };

type ApplyFn = <T>(fn: (state: GuestState) => GuestResult<T>) => GuestResult<T>;

export type GuestApi = {
  createEntity: (input: {
    entityType: EntityType;
    title: string;
    note: string;
    stage1?: unknown;
    stage2?: Stage2;
    tags?: string[];
    summary?: string;
    selfString?: { title: string; interpretation: string };
    relatedTitles?: { title: string; shared?: string }[];
  }) => Promise<CreateEntityState>;
  deleteEntity: (id: string) => Promise<GuestActionState>;
  updateMeta: (input: {
    id: string;
    title: string;
    summary: string;
  }) => Promise<GuestActionState>;
  updateContent: (input: {
    id: string;
    content: Record<string, unknown>;
  }) => Promise<GuestActionState>;
  saveStage1: (input: {
    id: string;
    stage1: unknown;
  }) => Promise<GuestActionState>;
  saveStage2: (input: {
    id: string;
    stage2: Stage2;
  }) => Promise<GuestActionState>;
  saveResearchNotes: (input: {
    id: string;
    text: string;
  }) => Promise<GuestActionState>;
  revealStage2: (
    id: string,
  ) => Promise<{ ok: boolean; message?: string; stage2?: Stage2 | null }>;
  hideStage2: (id: string) => Promise<GuestActionState>;
  addAttachment: (input: {
    id: string;
    attachment: Attachment;
  }) => Promise<GuestActionState>;
  removeAttachment: (input: {
    id: string;
    attachmentId: string;
  }) => Promise<GuestActionState>;
  saveComparison: (input: {
    id: string;
    comparison: Comparison;
    answerText: string;
  }) => Promise<GuestActionState>;
  saveGuideReview: (input: {
    id: string;
    review: import("@/lib/entities/guide-review").GuideReview;
  }) => Promise<GuestActionState>;
  notebook: (input: {
    id: string;
    kind: "note" | "equation" | "checklist";
    op: "add" | "update" | "delete" | "toggle";
    itemId?: string;
    text?: string;
    label?: string;
  }) => Promise<GuestActionState>;
  study: (input: {
    entityId?: string;
    seconds: number;
  }) => Promise<GuestActionState>;
  profile: (input: {
    displayName?: string;
    workspaceName?: string;
    aiConsentForPersonal?: boolean;
    themeId?: ThemeId;
  }) => Promise<GuestActionState>;
  importRows: (
    rows: { entityType: string; title: string; note?: string }[],
  ) => Promise<number>;
  saveWholeObservation: (input: {
    id: string;
    stage1: unknown;
    stage2: Stage2;
    tags?: string[];
    summary?: string;
    selfString?: { title: string; interpretation: string };
    relatedTitles?: { title: string; shared?: string }[];
  }) => Promise<GuestActionState>;
  stats: GuestState;

  applyNotebookOp: typeof applyNotebookOp;
};

export function createGuestApi(apply: ApplyFn, state: GuestState): GuestApi {
  return {
    stats: state,
    applyNotebookOp,

    async createEntity(input) {
      const result = apply((s) => {
        const created = createGuestEntity(s, input);
        if (!created.ok) return created;
        if (input.stage1 != null && input.stage2 != null) {
          const whole = saveWholeGuestObservation(
            created.state,
            created.data.id,
            input.stage1,
            input.stage2,
          );
          if (!whole.ok) return whole;
          if (
            input.tags?.length ||
            input.summary?.trim() ||
            input.selfString?.title.trim() ||
            input.relatedTitles?.length
          ) {
            return saveGuestObservationExtras(
              whole.state,
              created.data.id,
              input,
            );
          }
          return whole;
        }
        return created;
      });
      if (!result.ok) return { status: "error", message: result.message };
      return { status: "saved", entityId: result.data.id };
    },

    async saveWholeObservation(input) {
      const result = apply((s) => {
        const whole = saveWholeGuestObservation(
          s,
          input.id,
          input.stage1,
          input.stage2,
        );
        if (!whole.ok) return whole;
        if (
          input.tags?.length ||
          input.summary?.trim() ||
          input.selfString?.title.trim() ||
          input.relatedTitles?.length
        ) {
          return saveGuestObservationExtras(whole.state, input.id, input);
        }
        return whole;
      });
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async deleteEntity(id) {
      const result = apply((s) => deleteGuestEntity(s, id));
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async updateMeta(input) {
      const result = apply((s) =>
        updateGuestMeta(s, input.id, input.title, input.summary),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async updateContent(input) {
      const result = apply((s) =>
        updateGuestContent(s, input.id, input.content),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async saveStage1(input) {
      const result = apply((s) => saveGuestStage1(s, input.id, input.stage1));
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async saveStage2(input) {
      const result = apply((s) => saveGuestStage2(s, input.id, input.stage2));
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async saveResearchNotes(input) {
      const result = apply((s) =>
        saveGuestResearchNotes(s, input.id, input.text),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async revealStage2(id) {
      const result = apply((s) => revealGuestStage2(s, id));
      return result.ok
        ? { ok: true, stage2: result.data }
        : { ok: false, message: result.message };
    },

    async addAttachment(input) {
      const result = apply((s) =>
        addGuestAttachment(s, input.id, input.attachment),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async removeAttachment(input) {
      const result = apply((s) =>
        removeGuestAttachment(s, input.id, input.attachmentId),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async saveComparison(input) {
      const result = apply((s) =>
        saveGuestComparison(s, input.id, input.comparison, input.answerText),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async saveGuideReview(input) {
      const result = apply((s) =>
        saveGuestGuideReview(s, input.id, input.review),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async hideStage2(id) {
      const result = apply((s) => hideGuestStage2(s, id));
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async notebook(input) {
      const result = apply((s) =>
        updateGuestNotebook(s, input.id, {
          kind: input.kind,
          op: input.op,
          itemId: input.itemId,
          text: input.text,
          label: input.label,
        }),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async study(input) {
      const result = apply((s) =>
        logGuestStudy(s, input.entityId, input.seconds),
      );
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async profile(input) {
      const result = apply((s) => updateGuestProfile(s, input));
      return result.ok ? { ok: true } : { ok: false, message: result.message };
    },

    async importRows(rows) {
      const result = apply((s) => importGuestRows(s, rows));
      return result.ok ? result.data : 0;
    },
  };
}

export { guestStudyStats };
export type { GuestResult };
