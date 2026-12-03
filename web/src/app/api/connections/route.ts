import { eq } from "drizzle-orm";
import { db, profiles } from "@/db";
import { PROFESSIONS } from "@/lib/professions";
import { APPS } from "@/lib/apps";
import { requireUser } from "@/lib/auth";
import { listConnections } from "@/lib/connections";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const [rows, profile] = await Promise.all([
    listConnections(user.id),
    db.query.profiles.findFirst({ where: eq(profiles.userId, user.id), columns: { profession: true } }),
  ]);
  const profession = PROFESSIONS.find((p) => p.id === profile?.profession);
  return Response.json({
    apps: APPS.map(({ id, name, blurb, auth, logo, group, tokenHelp, tokenUrl, url, site, soon }) => ({
      id,
      name,
      blurb,
      auth,
      logo,
      group,
      tokenHelp: tokenHelp ?? null,
      tokenUrl: tokenUrl ?? null,
      needsUrl: !url,
      site: site ?? null,
      soon: soon ?? null,
    })),
    suggested: profession ? { label: profession.label, apps: profession.apps.map(([app, why]) => ({ app, why })) } : null,
    connected: rows.filter((r) => r.status === "connected").map((r) => ({ app: r.app, url: r.url, since: r.updatedAt })),
  });
}
