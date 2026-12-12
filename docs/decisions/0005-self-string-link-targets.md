# ADR 0005 — Link targets per entity type

Status: accepted (M02). Resolves ambiguity 3.

## Context

Self-Strings may relate to Self-Observations, Observations and other
Self-Strings, and "(where product rules allow) Connections". The rule set was
not defined. Links are also how the graph (M06) is built, so the rules must be
deterministic and enforced on the server.

## Decision

Allowed targets, enforced in `validateLinks` on every content save:

| Source           | May link to                                            |
| ---------------- | ------------------------------------------------------ |
| Self-Observation | Self-Observation, Observation, Self-String             |
| Self-String      | Self-Observation, Observation, Self-String, Connection |
| Observation      | Observation, Connection                                |
| Connection       | Observation only (members are Observations)            |

A Self-String may therefore relate to a Connection, as the plan allows.
Every target id must exist in the caller's own workspace and match its
declared type; Row Level Security repeats the ownership check.

## Consequences

- The graph has no dangling or cross-account edges by construction.
- A Connection's members stay Observations, which keeps its explanation
  anchored to formal knowledge.
