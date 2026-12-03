import "server-only";
import { eq } from "drizzle-orm";
import { db, profiles, type Agent } from "@/db";
import { MODEL_MODES, type ModelMode, type ModelPrefs } from "@/lib/models";

const asMode = (v: string | null | undefined): ModelMode | undefined => (MODEL_MODES.includes(v as ModelMode) ? (v as ModelMode) : undefined);

export async function prefsFor(userId: string, agent?: Pick<Agent, "modelMode"> | null): Promise<ModelPrefs> {
  const p = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId), columns: { modelMode: true, favouriteModels: true } });
  return { mode: asMode(agent?.modelMode) ?? asMode(p?.modelMode) ?? "free", favourites: p?.favouriteModels ?? [] };
}
