#!/usr/bin/env node
/**
 * Cross-user isolation test for a real Supabase project.
 *
 * It creates two throwaway accounts, writes one entry as user A, then tries to
 * read and delete it as user B. Row Level Security must refuse every attempt.
 *
 * Requires (in .env.local or the environment):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY   (admin only, used to create and remove users)
 *
 * Run: npm run test:rls
 */
import { readFileSync, existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const index = trimmed.indexOf("=");
    if (index === -1) continue;
    const key = trimmed.slice(0, index).trim();
    const value = trimmed
      .slice(index + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

loadEnvFile(".env.local");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !anonKey || !serviceKey) {
  console.error(
    "Missing values. Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY in .env.local.",
  );
  process.exit(1);
}

const results = [];
function check(name, passed, detail = "") {
  results.push({ name, passed });
  console.log(
    `${passed ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`,
  );
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const stamp = Date.now();
const password = `Rls-${stamp}-test`;
const emailA = `rls-a-${stamp}@example.com`;
const emailB = `rls-b-${stamp}@example.com`;

const created = [];

async function makeUser(email) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw new Error(`createUser ${email}: ${error.message}`);
  created.push(data.user.id);
  return data.user;
}

async function signIn(email) {
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`signIn ${email}: ${error.message}`);
  return client;
}

try {
  const userA = await makeUser(emailA);
  await makeUser(emailB);

  const clientA = await signIn(emailA);
  const clientB = await signIn(emailB);

  const { data: workspaceA } = await clientA
    .from("workspaces")
    .select("id")
    .eq("user_id", userA.id)
    .maybeSingle();

  check("trigger created a workspace for a new user", Boolean(workspaceA?.id));

  const { data: entity, error: insertError } = await clientA
    .from("entities")
    .insert({
      user_id: userA.id,
      workspace_id: workspaceA.id,
      entity_type: "observation",
      title: "Isolation probe",
    })
    .select("id")
    .single();

  check(
    "owner can insert an entity",
    !insertError && Boolean(entity?.id),
    insertError?.message,
  );

  const { data: ownRead } = await clientA
    .from("entities")
    .select("id")
    .eq("id", entity.id);

  check("owner can read their entity", ownRead?.length === 1);

  const { data: otherRead } = await clientB
    .from("entities")
    .select("id")
    .eq("id", entity.id);

  check("another user cannot read the entity", (otherRead?.length ?? 0) === 0);

  const { data: otherDelete } = await clientB
    .from("entities")
    .delete()
    .eq("id", entity.id)
    .select("id");

  check(
    "another user cannot delete the entity",
    (otherDelete?.length ?? 0) === 0,
  );

  const { data: otherProfile } = await clientB
    .from("profiles")
    .select("id")
    .eq("id", userA.id);

  check(
    "another user cannot read the profile",
    (otherProfile?.length ?? 0) === 0,
  );

  const { error: foreignInsert } = await clientB.from("entities").insert({
    user_id: userA.id,
    workspace_id: workspaceA.id,
    entity_type: "observation",
    title: "Written as someone else",
  });

  check("a user cannot write rows for another user", Boolean(foreignInsert));

  const { data: stillThere } = await clientA
    .from("entities")
    .select("id")
    .eq("id", entity.id);

  check("the owner's entity is untouched", stillThere?.length === 1);
} catch (error) {
  console.error(error);
  check("test run completed", false, error.message);
} finally {
  for (const id of created) {
    await admin.auth.admin.deleteUser(id).catch(() => {});
  }
}

const failed = results.filter((result) => !result.passed).length;
console.log(`\n${results.length - failed}/${results.length} checks passed.`);
process.exit(failed === 0 ? 0 : 1);
