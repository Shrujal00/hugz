import { z } from "zod";
import { agents, chats, db, memories, profiles } from "@/db";
import { requireUser } from "@/lib/auth";
import { professionById } from "@/lib/professions";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(40),
  profession: z.string().max(40).nullable(),
  about: z.string().trim().max(400).nullish(),
  team: z.array(z.string().max(40)).max(8).nullish(),
});

export async function POST(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Something in your answers isn't valid. Check your name and try again." }, { status: 400 });
  const { name, profession, about, team } = parsed.data;
  const preset = professionById(profession);
  const chosen = preset ? preset.team.filter((h) => (team ?? []).includes(h.name)) : [];

  const created = await db.transaction(async (tx) => {
    const now = new Date();
    const values = { name, profession: preset?.id ?? profession, about: about || null, onboardedAt: now, updatedAt: now };
    await tx.insert(profiles).values({ userId: user.id, ...values }).onConflictDoUpdate({ target: profiles.userId, set: values });
    if (about) await tx.insert(memories).values({ userId: user.id, chatId: "home", fact: `About the user: ${about}` });
    if (chosen.length === 0) return [];
    const rows = await tx
      .insert(agents)
      .values(chosen.map((h) => ({ userId: user.id, name: h.name, color: h.color, shape: h.shape, job: h.job, schedule: h.schedule ?? null })))
      .returning();
    await tx.insert(chats).values(rows.map((r) => ({ userId: user.id, id: r.id, messages: [] }))).onConflictDoNothing();
    return rows;
  });

  return Response.json({ agents: created });
}
