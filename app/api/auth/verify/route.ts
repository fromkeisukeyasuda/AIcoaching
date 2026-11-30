import { accountExists, consumeLoginToken, touchAccount } from "@/lib/auth/store";
import { createSessionValue, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth/session";

/** メールのリンクを開いたとき。トークンが有効なら、ログインして、マイページへ戻す */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const email = token ? await consumeLoginToken(token) : null;
  const value = email && (await accountExists(email)) ? createSessionValue(email) : null;
  if (!email || !value) return Response.redirect(new URL("/mypage?login=error", url.origin), 302);

  await touchAccount(email);
  const secure = url.protocol === "https:" ? "; Secure" : "";
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL("/mypage?login=ok", url.origin).toString(),
      "Set-Cookie": `${SESSION_COOKIE}=${value}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; SameSite=Lax${secure}`,
    },
  });
}
