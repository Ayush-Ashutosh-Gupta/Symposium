# ADR 0006 — Vireonix Keyless AI: verified facts and consent rules

Status: accepted (M04)

## Context

Ambiguity 4: endpoint, models, structured output, streaming and research
support were not established. They had to be read from the provider
documentation and verified, not assumed.

## Verified facts (2026-12-12)

Source: https://vireonix.ai/docs, confirmed with a live request.

- `POST https://vireonix.ai/v1/chat/completions`, OpenAI-compatible JSON.
- No account, no API key, no authorization header.
- `model: "auto"` routes server-side. The reply text is in
  `choices[0].message.content`.
- Fair-use rate limits per IP; HTTP 429 on excess. A short wait may occur
  before long generations.
- No research/source endpoint is documented, so the product invents none:
  AI drafts contain no sources unless a source URL passes a strict URL check,
  and the prompt forbids invented citations.

Verified live request returned `choices[0].message.content = "OK"` for a
one-word reply prompt, with usage and routing metadata.

## Decision

- `src/lib/ai/vireonix.ts` is the only caller. It asks for one JSON object,
  extracts it, and validates it with Zod. A mismatch fails the draft and
  saves nothing.
- AI output is a draft in the editor only. It never overwrites saved content
  until the user reviews and saves.
- Personal content (Self-Observations, Self-Strings) is sent only when the
  user has turned on AI consent in Profile **and** confirms the request in
  the editor. The server checks both.
- Topic-only drafts (Stage 1, Stage 2 titles) need no personal content.
- `VIREONIX_URL` may override the endpoint for a deployment; the default is
  the documented one above.

## Consequences

- No key management for AI. Privacy rests on consent, not on a secret.
- Rate limits surface as a clear message; the app keeps working without AI.
