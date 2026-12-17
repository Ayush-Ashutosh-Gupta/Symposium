# ADR 0011 — Symposium-AI: same-origin proxy, free-model chain, anonymous fallback

Status: accepted (revised)

## Context

The app runs as a Next.js site on Netlify, where the AI must work for
anonymous visitors with no AI settings. Earlier browser code called the
gateway directly with a 30s timeout and no retries; free models were
slow, reasoning-heavy or returned partial JSON, so observations often
failed with a generic busy message. Keys were described as mandatory.

## Decision

- Browser code never talks to the upstream gateway. Every client call
  goes to `POST /api/ai/chat` (same origin). The route validates the
  body (roles `system`/`user` only, size caps, valid model keys only),
  checks same-origin, applies a per-IP rate limit, calls the server-only
  gateway and returns JSON `{ ok, data, code, message, requestId }`.
  Unexpected errors return a plain code, never a stack or key.
- The server-only gateway (`src/lib/ai/gateway.ts`) runs a model chain:
  a built-in primary preset (`AI_MODEL` can override it), then built-in
  fallback presets (`AI_FALLBACK_MODELS` can override them), cycling up
  to `AI_MAX_ATTEMPTS` (default 4). The Automatic choice in the UI uses
  this chain. The browser receives only opaque keys; raw model ids are
  resolved on the server and stay out of replies and logs.
- Every upstream request sets `reasoning: { enabled: false }`, caps
  `max_tokens`, and asks for JSON only. A model that rejects reasoning
  off is skipped. Replies are parsed strictly first, then with a bounded
  loose parser (fenced blocks, balanced objects, trailing commas, control
  characters, truncated tail closing) so a mostly valid reply can still
  be used. Each attempt has its own timeout (`AI_TIMEOUT_MS`, default
  22s); the whole request has a deadline (`AI_TOTAL_BUDGET_MS`, default
  48s) below Netlify's 60s synchronous function limit.
- `AI_KEYS` is optional. When set, keys rotate; a key that answers
  429/5xx/network failure cools down for Retry-After or 60s. With no
  keys, the anonymous free gateway is used.
- Logs are single-line JSON events with a request id, attempt index,
  outcome, status, duration and content sizes. Model ids, keys and
  upstream bodies are not logged. Responses never expose the endpoint,
  model ids, keys, wait times or retry counts.
- Failure codes (`rate_limited`, `busy`, `timeout`, `upstream_error`,
  `bad_reply`, `bad_request`, ...) travel to `service.ts`. Timeout, rate
  limit, busy and bad-request failures stop further draft cascades so a
  failed call does not spend several more full requests.
- Signed-in comparison drafting runs in the server action and calls the
  gateway through `src/lib/ai/server-comparison.ts` with the same
  server-side model resolution, validation and retry rules as the route.
- AI output is still a draft in the editor only. It never overwrites
  saved content until the user reviews and saves. No per-user quotas
  beyond the in-memory per-IP rate limit.

## Consequences

- AI works on Netlify with no keys and no extra configuration; only the
  two public Supabase variables are required.
- The in-memory rate limiter and key cooldowns are per server instance
  and reset on restart; this is acceptable for a small deployment.
- If every model attempt fails, the user gets one plain message and the
  app keeps working without AI.
