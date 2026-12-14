# ADR 0011 — Symposium-AI: one service, server-side, with key rotation

Status: accepted

## Context

This version is shown to 5 to 20 friends. Ayush's decision: only
Symposium-AI here. No other service and no fallback.

## Decision

- All AI calls go through the server, never the browser.
  `src/lib/ai/service.ts` is the only caller.
- The endpoint base URL is the server-only setting `AI_URL`. Calls use
  `POST /chat/completions` with `Authorization: Bearer <key>`.
- Keys come from the server-only setting `AI_KEYS`
  (comma-separated, at most 5 used). When a key answers 429 or 500, it
  cools down for the time the service asks for (`Retry-After`), or
  60 seconds by default, and the next key is tried. The same key is
  never used twice in a row. Cooldowns live in memory only
  (`src/lib/ai/keys.ts`) and reset when the server restarts.
- The model is the server-only setting `AI_MODEL`. No model name is
  written in this repository. The endpoint and model are set on the
  server by Ayush.
- The user never sees an endpoint, a model name, a key, a wait time
  or a retry count. The app calls it just "the app's AI" in plain
  text, and Symposium-AI where a name is needed. When every
  key is cooling down, one plain message is shown: "The AI is busy
  right now. Try again in a moment."
- No per-user quotas in this build. It is small, up to 20 people.
- AI output is a draft in the editor only. It never overwrites saved
  content until the user reviews and saves. Personal content
  (Self-Observations, Self-Strings) is sent only with AI consent in
  Profile and confirmation in the editor. The server checks both.

## Consequences

- Key management is server-only, in one setting, never shipped to the
  browser.
- If no keys are set, every AI request gets the same plain busy
  message and the app keeps working without AI.
