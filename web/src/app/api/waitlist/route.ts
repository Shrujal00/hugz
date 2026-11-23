import { z } from "zod";
import { db, waitlist } from "@/db";

const bodySchema = z.object({
  email: z.email().max(254),
  company: z.string().max(200).optional(),
  source: z.string().max(40).optional(),
});

const OK = { ok: true, message: "You're on the list. We'll email you when Hugz is ready." };

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return Response.json({ error: "Send an email address." }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) return Response.json({ error: "That email doesn't look right. Check it and try again." }, { status: 400 });

  const { email, company, source } = parsed.data;
  if (company) return Response.json(OK);
  await db
    .insert(waitlist)
    .values({ email: email.trim().toLowerCase(), source: source ?? "website" })
    .onConflictDoNothing();
  return Response.json(OK);
}
