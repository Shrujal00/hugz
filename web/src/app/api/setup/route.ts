import { and, eq } from "drizzle-orm";
import { agents, chats, db, groups, profiles } from "@/db";
import { requireUser } from "@/lib/auth";
import { fromYaml, toYaml, type Setup } from "@/lib/setup-file";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const [profile, mine, myGroups] = await Promise.all([
    db.query.profiles.findFirst({ where: eq(profiles.userId, user.id) }),
    db.select().from(agents).where(eq(agents.userId, user.id)),
    db.select().from(groups).where(eq(groups.userId, user.id)),
  ]);
  const names = new Map(mine.map((a) => [a.id, a.name]));
  const setup: Setup = {
    version: 1,
    you: {
      name: profile?.name || undefined,
      profession: profile?.profession ?? null,
      about: profile?.about ?? null,
      models: (profile?.modelMode as Setup["you"]["models"]) ?? "free",
      favourites: profile?.favouriteModels ?? [],
    },
    hugz: mine.map((a) => ({
      name: a.name,
      job: a.job,
      color: a.color as Setup["hugz"][number]["color"],
      shape: a.shape as Setup["hugz"][number]["shape"],
      schedule: a.schedule,
      model: a.model,
      models: (a.modelMode as Setup["hugz"][number]["models"]) ?? null,
    })),
    groups: myGroups.map((g) => ({ name: g.name, members: g.memberIds.map((id) => names.get(id)).filter((n): n is string => Boolean(n)) })),
  };
  return new Response(toYaml(setup), {
    headers: { "Content-Type": "application/yaml; charset=utf-8", "Content-Disposition": 'attachment; filename="hugz.yaml"' },
  });
}

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const text = await req.text();
  if (text.length > 300_000) return Response.json({ error: "That file is too big." }, { status: 400 });
  const read = fromYaml(text);
  if (!read.ok) return Response.json({ error: read.error }, { status: 400 });
  const { you, hugz, groups: wanted } = read.setup;

  const result = await db.transaction(async (tx) => {
    const now = new Date();
    const values = {
      ...(you.name ? { name: you.name } : {}),
      ...(you.profession !== undefined ? { profession: you.profession } : {}),
      ...(you.about !== undefined ? { about: you.about } : {}),
      ...(you.models ? { modelMode: you.models } : {}),
      ...(you.favourites ? { favouriteModels: you.favourites } : {}),
      updatedAt: now,
    };
    await tx.insert(profiles).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: profiles.userId, set: values });

    const existing = await tx.select().from(agents).where(eq(agents.userId, user.id));
    const byName = new Map(existing.map((a) => [a.name.toLowerCase(), a]));
    let added = 0;
    let updated = 0;
    for (const h of hugz) {
      const row = { name: h.name, job: h.job, color: h.color, shape: h.shape, schedule: h.schedule ?? null, model: h.model ?? null, modelMode: h.models ?? null };
      const same = byName.get(h.name.toLowerCase());
      if (same) {
        await tx.update(agents).set(row).where(and(eq(agents.userId, user.id), eq(agents.id, same.id)));
        updated++;
      } else {
        const [made] = await tx.insert(agents).values({ userId: user.id, ...row }).returning();
        await tx.insert(chats).values({ userId: user.id, id: made.id, messages: [] }).onConflictDoNothing();
        byName.set(made.name.toLowerCase(), made);
        added++;
      }
    }

    const haveGroups = new Set((await tx.select({ name: groups.name }).from(groups).where(eq(groups.userId, user.id))).map((g) => g.name.toLowerCase()));
    let groupsAdded = 0;
    for (const g of wanted) {
      if (haveGroups.has(g.name.toLowerCase())) continue;
      const memberIds = g.members.map((n) => byName.get(n.toLowerCase())?.id).filter((id): id is string => Boolean(id));
      if (memberIds.length < 2) continue;
      await tx.insert(groups).values({ userId: user.id, name: g.name, memberIds });
      groupsAdded++;
    }
    return { added, updated, groupsAdded };
  });

  return Response.json(result);
}
