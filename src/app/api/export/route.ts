import { getSessionUser } from "@/lib/auth/session";
import { studioCredit, siteConfig } from "@/config/site";
import { exportEntities } from "@/lib/entities/queries";

/**
 * Export the signed-in user's knowledge entries as JSON.
 *
 * The user is read from the session; the query filters on that id and Row Level
 * Security repeats the check in the database.
 */
export async function GET() {
  // On the static site there is no server session to read. Say so plainly
  // instead of failing the build; guest export runs in the browser.
  const user = await getSessionUser().catch(() => null);
  if (!user) {
    return Response.json(
      { error: "Sign in to export your entries." },
      { status: 401 },
    );
  }

  const result = await exportEntities(user.id);
  if (!result.ok) {
    return Response.json({ error: result.message }, { status: 503 });
  }

  const body = JSON.stringify(
    {
      app: siteConfig.name,
      by: studioCredit,
      exportedAt: new Date().toISOString(),
      count: result.data.length,
      entities: result.data,
    },
    null,
    2,
  );

  return new Response(body, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="symposium-export.json"`,
      "cache-control": "no-store",
    },
  });
}
