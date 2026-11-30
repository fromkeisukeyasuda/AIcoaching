import { createHmac, timingSafeEqual } from "node:crypto";

/* ログインの状態（Cookie）。署名つきで、メールと有効期限を入れる。サーバーの SESSION_SECRET で署名する */

export const SESSION_COOKIE = "rm_session";
export const SESSION_DAYS = 30;

const secret = () => {
  const v = process.env.SESSION_SECRET?.trim();
  if (v) return v;
  if (process.env.NODE_ENV !== "production") return "dev-only-session-secret"; // 開発環境だけ
  return null;                                                                  // 本番で未設定なら、ログインは、使えない
};

const b64 = (v: string) => Buffer.from(v).toString("base64url");
const sign = (body: string, key: string) => createHmac("sha256", key).update(body).digest("base64url");

export function createSessionValue(email: string): string | null {
  const key = secret();
  if (!key) return null;
  const body = b64(JSON.stringify({ email, exp: Date.now() + SESSION_DAYS * 86400_000 }));
  return `${body}.${sign(body, key)}`;
}

/** Cookie の値から、ログイン中のメールを取り出す。署名や期限が合わなければ null */
export function readSessionValue(value: string | undefined | null): string | null {
  const key = secret();
  if (!key || !value) return null;
  const [body, sig] = value.split(".");
  if (!body || !sig) return null;
  const expected = sign(body, key);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const { email, exp } = JSON.parse(Buffer.from(body, "base64url").toString("utf-8")) as { email?: string; exp?: number };
    return typeof email === "string" && typeof exp === "number" && exp > Date.now() ? email : null;
  } catch {
    return null;
  }
}

export const authEnabled = () => secret() !== null;
