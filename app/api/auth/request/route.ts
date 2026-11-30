import { randomBytes } from "node:crypto";
import { accountExists, allowSend, isEmail, normalizeEmail, saveLoginToken } from "@/lib/auth/store";
import { authEnabled } from "@/lib/auth/session";
import { sendLoginLink } from "@/lib/auth/mail";

export const maxDuration = 15;

/** ログイン用リンクを、メールで送る（管理画面で登録されたメールだけ） */
export async function POST(req: Request) {
  if (!authEnabled()) return Response.json({ error: "ログインは、まだ、使えません。" }, { status: 503 });
  let email = "";
  try { email = normalizeEmail(String((await req.json()).email ?? "")); } catch { /* 空のまま */ }
  if (!isEmail(email)) return Response.json({ error: "メールアドレスを、確認してください。" }, { status: 400 });

  // ログインできるのは、管理画面で登録された、メールだけ
  if (!(await accountExists(email))) return Response.json({ error: "このメールアドレスは、登録されていません。Proのご利用には、登録が必要です。" }, { status: 404 });

  if (!(await allowSend(email))) return Response.json({ error: "少し待ってから、もう一度、お試しください。" }, { status: 429 });

  const token = randomBytes(32).toString("base64url");
  await saveLoginToken(token, email);
  const origin = new URL(req.url).origin;
  const result = await sendLoginLink(email, `${origin}/api/auth/verify?token=${token}`);
  if (result.error) return Response.json({ error: result.error }, { status: 503 });
  return Response.json({ ok: true, ...(result.devLink ? { devLink: result.devLink } : {}) });
}
