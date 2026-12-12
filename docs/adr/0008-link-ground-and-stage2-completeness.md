# ADR 0008 — Links need real shared ground; Stage 2 must be complete

Status: Accepted
Date: 2026-12-12

## Context

Link suggestions came from model words alone. Entries could be linked to
titles the user did not own, and links carried no reason. Stage 2 could
come back empty and still be saved and shown. Editor text boxes used fixed
or one-line heights and clipped text.

## Decision

- A link exists only when the two entries truly share something: a tag,
  a term from their own text (title, summary, Stage 1), a source both
  reference, a Connection member both reference, or a reason the user
  writes by hand. `explainSharedGround` in `src/lib/entities/domain.ts`
  computes the ground. Every link carries `note`, the computed
  explanation, never model words.
- The AI returns `{ title, shared }` objects. `matchRelatedTitles` keeps
  a suggestion only when the claimed shared item is in the computed
  ground. Targets must be entries the user already owns.
- `validateLinks` requires a non-empty `note` on every link.
- Stage 2 completeness means a non-empty explanation of at least 40
  characters (`stage2CompletenessError`). The AI step retries once on an
  empty Stage 2 and then fails with a clear message. Save paths in both
  account and guest stores reject incomplete Stage 2. Empty or partial
  Stage 2 is never saved or shown. Stage 2 stays hidden until reveal
  (ADR 0004 unchanged).
- Cleanup: migration `20261212120000_link_cleanup.sql` removes note-less
  links, links to missing entries, bad Connection members and
  empty-explanation Stage 2. Guest state cleans the same items on load.
- Text boxes use `AutoTextarea`: auto height, comfortable minimum,
  readable line length, scroll only after a sensible maximum.

## Consequences

- Old guessed links disappear. The graph holds only real entries the
  user created, with a reason on every string.
- Manual links ask the user for a short reason in the editor.
- A failed generation shows a plain message and a retry control.
