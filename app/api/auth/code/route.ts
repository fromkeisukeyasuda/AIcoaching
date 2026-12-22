import { authCookie, authEnabled, createDeviceValue, createSessionValue, DEVICE_COOKIE, DEVICE_DAYS, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth/session";
import { accountExists, consumeLoginCode, isEmail, normalizeEmail, touchAccount } from "@/lib/auth/store";

/** メールの6桁のコードで、ログインする */
export async function POST(req: Request) {
  if (!authEnabled()) return Response.json({ error: "ログインは、まだ、使えません。" }, { status: 503 });
  let email = "", code = "";
  try { const b = await req.json(); email = normalizeEmail(String(b.email ?? "")); code = String(b.code ?? "").normalize("NFKC").replace(/\D/g, ""); } catch { /* 空のまま */ }
  if (!isEmail(email) || code.length !== 6) return Response.json({ error: "メールに書かれた、6桁の数字を入力してください。" }, { status: 400 });

  const result = await consumeLoginCode(email, code);
  if (result === "locked") return Response.json({ error: "間違いが続いたため、今日はコードを使えません。メールのリンクから、ログインしてください。" }, { status: 429 });
  if (result === "expired") return Response.json({ error: "コードの期限が切れました。もう一度「ログイン」を押して、新しいコードを受け取ってください。" }, { status: 400 });
  if (result === "wrong" || !(await accountExists(email))) return Response.json({ error: "コードが違います。最後に届いたメールを確認してください。" }, { status: 400 });

  await touchAccount(email);
  const headers = new Headers();
  headers.append("Set-Cookie", authCookie(req, SESSION_COOKIE, createSessionValue(email)!, SESSION_DAYS));
  headers.append("Set-Cookie", authCookie(req, DEVICE_COOKIE, createDeviceValue(email)!, DEVICE_DAYS));
  return Response.json({ ok: true }, { headers });
}
