import { connection } from "next/server";
import { listModels } from "@/lib/models";

export async function GET() {
  // Reads env at request time so adding a key only needs a restart, not a rebuild.
  await connection();
  return Response.json(listModels());
}
