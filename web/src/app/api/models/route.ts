import { requireUser } from "@/lib/auth";
import { keyInfo } from "@/lib/keys";
import { listModels } from "@/lib/models";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  return Response.json(listModels(await keyInfo(user.id)));
}
