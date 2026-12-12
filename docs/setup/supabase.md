# Supabase setup (bring your own project)

Symposium does not ship a shared database. Each person runs their own Supabase
project and adds two values to a local file. This page is the full walkthrough;
the short version lives at `/setup` inside the app.

## 1. Create an account and a project

1. Open <https://supabase.com/dashboard> and sign in (GitHub, Google or email).
2. Select **New project**.
3. Choose your organisation, a project name (for example `symposium`) and a
   strong database password. Keep the password in your password manager.
4. Choose the region closest to you. A closer region means lower latency.
5. Select **Create new project** and wait until the dashboard reports the
   database is ready. This usually takes one to two minutes.

## 2. Copy the two values

Open **Project Settings → API** (older dashboards: **Settings → API**).

| Value       | Field in the dashboard              | Environment variable            |
| ----------- | ----------------------------------- | ------------------------------- |
| Project URL | **Project URL**                     | `NEXT_PUBLIC_SUPABASE_URL`      |
| Public key  | **Publishable key** (or `anon` key) | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |

The publishable key is public by design. It identifies the project; it does not
grant data access. Row Level Security does that.

Do **not** copy the `service_role` / secret key into this app.

## 3. Write `.env.local`

In the repository root:

```bash
cp .env.example .env.local
```

Then open `.env.local` and fill in both values:

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
```

`.env.local` is ignored by git. `.env.example` is committed and holds no values.

## 4. Restart the app

Environment variables are read when the server starts:

```bash
# stop the running server with Ctrl+C, then
npm run dev
```

Open <http://localhost:3000/setup>. The status card shows **Configured** when
both values are present and the URL parses.

## 5. Apply the migrations

The schema lives in `supabase/migrations`, in order:

1. `20261212090000_identity.sql` — profiles, workspaces, the signup trigger.
2. `20261212090100_entities.sql` — the shared entities table and its policies.
3. `20261212090200_stage2_and_sessions.sql` — Stage 2 columns, profile settings
   and the study sessions table with RLS.

Two ways to apply them:

**Dashboard (no tools needed).** Open **SQL Editor**, paste and run each file
in order. Run them in timestamp order.

**Supabase CLI (repeatable).**

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

Every table enables Row Level Security in the same file that creates it. Do not
deploy without it.

## 6. Create your account

Open <http://localhost:3000/sign-up>, create an account and sign in. A trigger
adds a profile and one personal workspace for the new user.

If the dashboard requires email confirmation, open the link in the email first.

## 7. Prove cross-user isolation

The isolation test creates two throwaway accounts, writes an entry as one user
and tries to read and delete it as the other. It needs the service role key,
because it must create users:

```dotenv
# .env.local — server side only, never in the browser
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

```bash
npm run test:rls
```

Every line should read `PASS`. The script removes both accounts when it ends.

You can test the project yourself with the dashboard's **SQL editor**:

```sql
select now();
```

## Deploying

Add the same two variables in your host's environment settings (for example
Vercel → Project → Settings → Environment Variables) for the production, preview
and development environments. Redeploy after you add them.

## Security rules

1. **Row Level Security on every user-owned table.** It is the authorization
   boundary. The interface is not.
2. **Never expose the service_role key.** It bypasses RLS. Server-only code may
   use it, and it must never appear in a `NEXT_PUBLIC_` variable, a client
   bundle or a log.
3. **Stage 2 content is filtered on the server.** It must not reach a client
   that is not authorized to see it, not even in a serialized prop.
4. **Rotate keys** in the dashboard if a value leaks. Update `.env.local` and the
   host settings, then restart.
5. **One project per deployment.** Do not point two people at one database
   unless that is an explicit, reviewed decision.

## Troubleshooting

| Symptom                           | Cause and fix                                                         |
| --------------------------------- | --------------------------------------------------------------------- |
| Status stays "Not configured"     | `.env.local` is in the wrong folder, or the server was not restarted. |
| URL shows "invalid URL"           | The value is missing `https://` or has a trailing slash and quotes.   |
| `fetch failed` in the server log  | The project is paused. Open the dashboard and restore it.             |
| Auth requests return 401          | The key is wrong or belongs to another project. Copy it again.        |
| Data appears empty for one user   | Row Level Security is doing its job. Check the policy for that table. |
| Sign up succeeds but no workspace | The trigger was not applied. Re-run the identity migration.           |
| `permission denied for table`     | The table exists without its policy. Re-run the migration file.       |
