import { APPS } from "@/lib/apps";
import { requireUser } from "@/lib/auth";
import { listConnections } from "@/lib/connections";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const rows = await listConnections(user.id);
  return Response.json({
    apps: APPS.map(({ id, name, blurb, auth, logo, group, tokenHelp, tokenUrl, url }) => ({
      id,
      name,
      blurb,
      auth,
      logo,
      group,
      tokenHelp: tokenHelp ?? null,
      tokenUrl: tokenUrl ?? null,
      needsUrl: !url,
    })),
    connected: rows.filter((r) => r.status === "connected").map((r) => ({ app: r.app, url: r.url, since: r.updatedAt })),
  });
}
