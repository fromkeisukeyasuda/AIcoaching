import { randomBytes, randomInt } from "node:crypto";
import { accountExists, allowSend, isEmail, normalizeEmail, saveLoginCode, saveLoginToken, touchAccount } from "@/lib/auth/store";
import { cookies } from "next/headers";
import { authCookie, authEnabled, createSessionValue, DEVICE_COOKIE, readDeviceValue, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth/session";
import { sendLoginLink } from "@/lib/auth/mail";

export const maxDuration = 15;

/** ログインする（管理画面で登録されたメールだけ）。一度ログインした端末はそのまま、初めての端末にはログイン用リンクをメールで送る */
export async function POST(req: Request) {
  if (!authEnabled()) return Response.json({ error: "ログインは、まだ、使えません。" }, { status: 503 });
  let email = "";
  try { email = normalizeEmail(String((await req.json()).email ?? "")); } catch { /* 空のまま */ }
  if (!isEmail(email)) return Response.json({ error: "メールアドレスを、確認してください。" }, { status: 400 });

  // ログインできるのは、管理画面で登録された、メールだけ
  if (!(await accountExists(email))) return Response.json({ error: "このメールアドレスは、登録されていません。Proのご利用には、登録が必要です。" }, { status: 404 });

  if (readDeviceValue((await cookies()).get(DEVICE_COOKIE)?.value) === email) {
    await touchAccount(email);
    return Response.json({ ok: true, loggedIn: true }, { headers: { "Set-Cookie": authCookie(req, SESSION_COOKIE, createSessionValue(email)!, SESSION_DAYS) } });
  }

  if (!(await allowSend(email))) return Response.json({ error: "少し待ってから、もう一度、お試しください。" }, { status: 429 });

  const token = randomBytes(32).toString("base64url");
  await saveLoginToken(token, email);
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await saveLoginCode(email, code);
  const origin = new URL(req.url).origin;
  const result = await sendLoginLink(email, `${origin}/api/auth/verify?token=${token}`, code);
  if (result.error) return Response.json({ error: result.error }, { status: 503 });
  return Response.json({ ok: true, ...(result.devLink ? { devLink: result.devLink } : {}) });
}
