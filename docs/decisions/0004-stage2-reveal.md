# ADR 0004 — Stage 2 reveal: persistent, per entity, owner only

Status: accepted (M03)

## Context

Each Observation (and Connection) has Stage 2 deep content that must not reach
the page before an authorized reveal. The lifetime of a reveal was open:
one-time, per session, or persistent.

## Decision

- Stage 2 lives in `entities.stage2_content`. List queries select the column
  only to know that a Stage 2 exists; they never return its body to a component.
- There is exactly one path that returns a Stage 2 body: `revealStage2Action`,
  which verifies the session user, then records `revealed_at` and returns the
  body. Reveal state is persistent and per entity, and can be hidden again.
- Saving Stage 2 never reveals it.

## Consequences

- An unauthorized caller can never receive a Stage 2 body from any route,
  because no list or detail query serializes it.
- The owner sees the same reveal state on every device.
- The reveal timestamp is auditable data, not a session guess.
