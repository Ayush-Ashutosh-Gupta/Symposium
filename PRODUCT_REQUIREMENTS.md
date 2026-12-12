# Product requirements

This file records the established product requirements. It does not include
features that are not agreed. Milestones M00-M10 are built in order.
The user asked for all stages to be completed one by one in a single run.

## Vision

Symposium is a personal knowledge ecosystem. A person captures, understands,
investigates, connects and develops knowledge across different dimensions. The
environment supports exploration. It does not force a rigid workflow.

## Core entities

### Observation

Formal knowledge that the user wants to understand and develop, for example
quantum entanglement, neural networks or thermodynamics.

Two learning stages:

- **Stage 1 — heuristic understanding.** An intuitive introduction, a central
  problem or question, a conceptual hook, investigative questions, initial
  understanding and reasons to investigate further. It invites curiosity instead
  of overwhelming the user.
- **Stage 2 — deep understanding.** Detailed explanation, fundamental principles,
  mechanisms, historical development, mathematics and equations, applications,
  examples, related concepts, further questions, sources and references.

Stage 2 is protected by the backend. Unauthorized Stage 2 content must not be part
of any API response, page payload or serialized prop. Each Observation has its own
reveal state.

### Self-Observation

The user's own thinking: an idea, a question, a personal theory, an intuition, an
experience, an interpretation, an unfinished thought or a possible explanation.

- Works fully without AI: create, edit, connect, organize, develop.
- Private by default.
- Never sent to an AI service without explicit user consent.

### Connection

An analytical relationship between several Observations. It is a first-class
entity with its own persistent ID, workspace, explanation, analytical structure,
sources, reveal state and revision history.

It can investigate shared principles, similarities, differences, underlying
mechanisms, cross-disciplinary relationships, applications, contradictions,
implications and new hypotheses.

### Self-String

A personal relationship between ideas: Self-Observations, Observations, other
Self-Strings and (where product rules allow) Connections. It records the user's own
interpretation. It must be possible to create and edit Self-Strings without AI.

## Interface requirements

- The interface is **monochrome**: one neutral palette, no hue accents. Entity
  identity comes from tone, order and glyph. See ADR 0002.
- The interface is **glass**: surfaces are lit edges over blurred light, dark by
  default.
- Micro interactions and hover motion are part of the product, not decoration.
  Every animation must respect `prefers-reduced-motion` and must never block
  input.
- A first-load sequence plays once per browser session. It is skipped for
  reduced-motion users and still leaves immediately on interaction.
- Six liquid-glass primitives are part of the design language: Notification
  Stack, Focus Hourglass, Liquid Tabs, Split Confirm, Live Download, Magnetic
  Save. They are presentational; product data binds to them in later milestones.
- The interface never shows placeholder records or invented counts. Empty states
  are honest.

## Non-functional requirements

- Persistent unique IDs for knowledge entities.
- Responsive interface.
- Server-side validation and authorization.
- Database as source of truth.
- Security and privacy designed in from the start.
- No vector database, graph database, 3D graph or microservices before a
  demonstrated requirement and an architecture decision record.
- The AI provider is the Vireonix Keyless AI API. Groq and Exa are not used.

## Milestones

| ID  | Milestone                             | State       |
| --- | ------------------------------------- | ----------- |
| M00 | Project foundation                    | Complete    |
| M01 | Database and authentication           | Complete    |
| M02 | Personal thinking system              | Not started |
| M03 | Observation and Connection workspaces | Complete    |
| M04 | Vireonix AI integration               | Not started |
| M05 | Connection and analysis engine        | Not started |
| M06 | Knowledge graph intelligence          | Not started |
| M07 | Notes, equations and checklist        | Not started |
| M08 | Profile, settings and administration  | Not started |
| M09 | Security, testing and production      | Not started |
| M10 | Advanced expansion                    | Not started |

## Known ambiguities (to resolve before the affected milestone)

1. **Database domains (resolved in M01).** One shared `entities` table with an
   `entity_type` column, plus `profiles` and `workspaces`. Type-specific payloads
   arrive with the milestone that implements them. See ADR 0003. About twenty
   tables are not built.
2. **Reveal semantics (resolved in M03, ADR 0004).** Persistent, per entity,
   owner-only, recorded in `revealed_at`, hideable again. Saving never reveals.
3. **Self-String targets (resolved in M02, ADR 0005).** Self-Strings may link to
   Self-Observations, Observations, other Self-Strings and Connections.
4. **Vireonix capabilities (resolved in M04, ADR 0006).** Verified keyless
   OpenAI-compatible `POST /v1/chat/completions` with model `auto`. No research
   endpoint is documented, so none is invented.
5. **Workspaces (resolved in M01).** A user has exactly one personal workspace in
   the first version. A trigger creates it at signup and a partial unique index
   enforces the rule. Shared or multiple workspaces stay out until a milestone asks
   for them.
6. **Sponsor grants and quotas (M08).** The business rules are not defined.
7. **Glass performance (M09).** `backdrop-filter` is costly on low-end devices.
   Revisit surface counts and add a measured fallback during the performance
   pass.
