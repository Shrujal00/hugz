import { parse, stringify } from "yaml";
import { z } from "zod";
import { HUG_COLOR_NAMES, HUG_SHAPES } from "@/lib/palette";

const hugz = z.object({
  name: z.string().trim().min(1).max(24),
  job: z.string().max(4000).default(""),
  color: z.enum(HUG_COLOR_NAMES).default("mint"),
  shape: z.enum(HUG_SHAPES).default("circle"),
  schedule: z.string().max(120).nullish(),
  model: z.string().regex(/^[a-z0-9-]+\/.+/).nullish(),
  models: z.enum(["free", "free-first", "any"]).nullish(),
});

export const setupSchema = z.object({
  version: z.literal(1).default(1),
  you: z
    .object({
      name: z.string().trim().max(40).optional(),
      profession: z.string().max(40).nullish(),
      about: z.string().max(400).nullish(),
      models: z.enum(["free", "free-first", "any"]).optional(),
      favourites: z.array(z.string().max(200)).max(30).optional(),
    })
    .default({}),
  hugz: z.array(hugz).max(50).default([]),
  groups: z.array(z.object({ name: z.string().trim().min(1).max(40), members: z.array(z.string().max(24)).max(20) })).max(20).default([]),
});

export type Setup = z.infer<typeof setupSchema>;

export function toYaml(setup: Setup) {
  return `# Your Hugz setup. Keep it, share it, or put it in your own GitHub.\n# Import it in Hugz: Settings → You → Import. Keys and chats are never in this file.\n${stringify(setup, { lineWidth: 0 })}`;
}

export function fromYaml(text: string): { ok: true; setup: Setup } | { ok: false; error: string } {
  let raw: unknown;
  try {
    raw = parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid YAML." };
  }
  const parsed = setupSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return { ok: false, error: `Something in the file isn't right${issue ? ` (${issue.path.join(".")}: ${issue.message})` : ""}.` };
  }
  return { ok: true, setup: parsed.data };
}
