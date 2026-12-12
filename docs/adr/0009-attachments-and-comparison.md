# ADR 0009 — Attachments, and ADR 0010 — Comparison beneath Stage 2

Date: 2026-12-12
Status: accepted

## Attachments (ADR 0009)

Each entry accepts documents (PDF, text, Markdown, spreadsheets), images
and audio, including voice notes recorded in the browser. One shared
schema and one set of limits serve both modes: 25 MB per file, 20 files
per entry, plain errors for anything outside that.

- Account mode: bytes go to a private Supabase Storage bucket named
  `attachments`. Every object lives under `<user_id>/<entity_id>/...`, and
  storage policies check the first path part against `auth.uid()`, so a
  user can only ever touch their own files. The server fixes the path
  before upload, so a client cannot place a file in another folder.
  Browsing uses short-lived signed links, made on the server.
- Guest mode: bytes live in IndexedDB in the browser and survive a reload.
  Metadata lives in the guest state with the entry, under the same schema.
- Text read from a file (text-like files read directly; PDFs and office
  files keep readable text found in the bytes) is stored with the
  attachment. It may support a link through the shared-ground check, and
  it is sent to the AI step as the user's own material for Stage 1 and
  Stage 2. Signed links and storage paths never count as words.

## Comparison (ADR 0010)

Directly beneath Stage 2, hidden until Stage 2 is revealed, is a comparison
of the user's own answer with the record. The user writes their answer, or
chooses their Stage 2 answer. The AI step scores closeness (0–100) and
efficiency (0–100), and names what was right, what was missed, and what the
record does not support.

- Every point carries a quote, and the server keeps only points whose
  quote appears in the user's own words. No quote, no point.
- The whole shape is validated. An empty or partial comparison is
  regenerated once, then fails loud with a retry. Nothing partial is saved
  or shown, exactly like Stage 2.
- The comparison is stored inside Stage 2, so it shares Stage 2's hiding
  rule (ADR 0004) instead of needing a second reveal flag.
- Two monochrome diagrams are drawn in the app (SVG, no images): an
  overlap visual for closeness and a bar with a hatched gap for efficiency.
  Labels and numbers carry the meaning, never colour alone, and both read
  at 390 px.

## Consequences

- Account mode needs the `attachments` bucket migration applied in
  Supabase, and the usual env values. Guest mode needs nothing new.
- Saving a comparison never reveals Stage 2; only the reveal action does.
