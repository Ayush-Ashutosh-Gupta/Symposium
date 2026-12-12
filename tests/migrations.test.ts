import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Structural guards for the database.
 *
 * These tests do not replace a real isolation test (scripts/check-rls.mjs runs
 * against a live project). They stop the common mistake: a new table that
 * ships without Row Level Security or without a policy.
 */
const migrationsDir = join(process.cwd(), "supabase", "migrations");

const sql = readdirSync(migrationsDir)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(join(migrationsDir, file), "utf8"))
  .join("\n");

const tables = Array.from(
  sql.matchAll(/create table public\.("?)([a-z_]+)\1/gi),
  (match) => match[2],
);

describe("migrations", () => {
  it("creates the identity and knowledge tables", () => {
    expect(tables).toEqual(
      expect.arrayContaining(["profiles", "workspaces", "entities"]),
    );
  });

  it("enables row level security on every public table", () => {
    expect(tables.length).toBeGreaterThan(0);

    for (const table of tables) {
      expect(sql).toMatch(
        new RegExp(
          `alter table public\\.${table}\\s+enable row level security`,
          "i",
        ),
      );
    }
  });

  it("declares a policy for every public table", () => {
    for (const table of tables) {
      expect(sql).toMatch(new RegExp(`on public\\.${table}\\s+for\\s+`, "i"));
    }
  });

  it("never grants access to the anon role", () => {
    expect(sql).not.toMatch(/grant[\s\S]*?\bto\s+anon\b/i);
  });

  it("keeps every entity owned by a user and a workspace", () => {
    const entities = sql.slice(sql.indexOf("create table public.entities"));
    expect(entities).toMatch(/user_id uuid not null references auth\.users/i);
    expect(entities).toMatch(
      /workspace_id uuid not null references public\.workspaces/i,
    );
  });
});
