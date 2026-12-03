import { requireUser } from "@/lib/auth";
import { ConnectError, finishConnect } from "@/lib/connections";

export const maxDuration = 60;

export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = process.env.HUGZ_URL?.replace(/\/+$/, "") || url.origin;
  const back = (q: Record<string, string>) => Response.redirect(`${origin}/app?${new URLSearchParams(q)}`, 303);
  const { user, error } = await requireUser();
  if (error) return Response.redirect(`${origin}/login`, 303);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (url.searchParams.get("error")) return back({ app_error: url.searchParams.get("error_description") ?? "You cancelled the sign-in." });
  if (!code || !state) return back({ app_error: "The sign-in didn't finish. Try again." });
  try {
    const done = await finishConnect(user.id, state, code, origin, url.searchParams.get("iss") ?? undefined);
    return back({ app_connected: done.app });
  } catch (err) {
    return back({ app_error: err instanceof ConnectError ? err.message : "The sign-in didn't finish. Try again." });
  }
}
