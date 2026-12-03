import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, profiles } from "@/db";
import { requireUser } from "@/lib/auth";
import { PROFESSIONS } from "@/lib/professions";

const patchSchema = z.object({
  name: z.string().trim().max(40).optional(),
  profession: z.string().max(40).nullable().optional(),
  about: z.string().trim().max(400).nullable().optional(),
  timezone: z.string().max(64).optional(),
  modelMode: z.enum(["free", "free-first", "any"]).optional(),
  favouriteModels: z.array(z.string().regex(/^[a-z0-9-]+\/.+/).max(200)).max(30).optional(),
});

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  const profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, user.id) });
  return Response.json({ profile: profile ?? null, professions: PROFESSIONS });
}

export async function PATCH(req: Request) {
  const { user, error } = await requireUser();
  if (error) return error;
  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Those changes aren't valid." }, { status: 400 });
  const values = { ...parsed.data, updatedAt: new Date() };
  const [profile] = await db
    .insert(profiles)
    .values({ userId: user.id, ...values })
    .onConflictDoUpdate({ target: profiles.userId, set: values })
    .returning();
  return Response.json({ profile });
}
