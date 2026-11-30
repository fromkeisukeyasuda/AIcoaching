import { SESSION_COOKIE } from "@/lib/auth/session";

export async function POST(req: Request) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return new Response(null, { status: 204, headers: { "Set-Cookie": `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure}` } });
}
