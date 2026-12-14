# ADR 0011 — One AI provider, server-side, with key rotation

Status: accepted

## Context

This version is shown to 5 to 20 friends. Ayush's decision: only
LiteRouter here. No other provider and no fallback.

## Decision

- All AI calls go through the server, never the browser.
  `src/lib/ai/litrouter.ts` is the only caller.
- Base URL `https://api.literouter.com/v1`, OpenAI-style
  `POST /chat/completions`, `Authorization: Bearer <key>`.
- Keys come from the server-only env var `LITEROUTER_KEYS`
  (comma-separated, at most 5 used). When a key answers 429 or 500, it
  cools down for the time the service asks for (`Retry-After`), or
  60 seconds by default, and the next key is tried. The same key is
  never used twice in a row. Cooldowns live in memory only
  (`src/lib/ai/keys.ts`) and reset when the server restarts.
- The model is `LITEROUTER_MODEL`. Default `deepseek-v3.2:free`, a free
  model id from the provider's quickstart docs. Free model ids end in
  `:free`. `GET /v1/models` needs a key, so the default was confirmed
  from the docs, not invented.
- The user never sees a provider name, a model name, a key, a wait time
  or a retry count. The app calls it just "the app's AI". When every
  key is cooling down, one plain message is shown: "The AI is busy
  right now. Try again in a moment."
- No per-user quotas in this build. It is small, up to 20 people.
- AI output is a draft in the editor only. It never overwrites saved
  content until the user reviews and saves. Personal content
  (Self-Observations, Self-Strings) is sent only with AI consent in
  Profile and confirmation in the editor. The server checks both.

## Consequences

- Key management is server-only, in one env var, never shipped to the
  browser.
- If no keys are set, every AI request gets the same plain busy
  message and the app keeps working without AI.
