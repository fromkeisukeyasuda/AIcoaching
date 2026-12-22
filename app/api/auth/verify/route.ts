import { accountExists, consumeLoginToken, touchAccount } from "@/lib/auth/store";
import { authCookie, createDeviceValue, createSessionValue, DEVICE_COOKIE, DEVICE_DAYS, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth/session";

/** メールのリンクを開いたとき。トークンが有効なら、ログインして、マイページへ戻す */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const email = token ? await consumeLoginToken(token) : null;
  const value = email && (await accountExists(email)) ? createSessionValue(email) : null;
  if (!email || !value) return Response.redirect(new URL("/mypage?login=error", url.origin), 302);

  await touchAccount(email);
  const headers = new Headers({ Location: new URL("/mypage?login=ok", url.origin).toString() });
  headers.append("Set-Cookie", authCookie(req, SESSION_COOKIE, value, SESSION_DAYS));
  headers.append("Set-Cookie", authCookie(req, DEVICE_COOKIE, createDeviceValue(email)!, DEVICE_DAYS));
  return new Response(null, { status: 302, headers });
}
