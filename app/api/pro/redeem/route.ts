import { randomBytes, timingSafeEqual } from "node:crypto";
import { accountExists, allowSend, getAccountPlan, getAccountUntil, isEmail, normalizeEmail, saveLoginToken, setAccountPlan } from "@/lib/auth/store";
import { authEnabled } from "@/lib/auth/session";
import { sendLoginLink } from "@/lib/auth/mail";

export const maxDuration = 15;

/* note の有料会員の、Pro の合言葉。環境変数 PRO_CODE（毎月変える。複数は、カンマで区切る）。
   合言葉が合えば、そのメールを、今月末（日本時間）までの Pro にして、ログイン用リンクを、メールで送る。
   メールを持っている本人だけが、リンクを開ける */

const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** 今月末（日本時間）の、終わりの時刻（ミリ秒） */
function endOfMonthJst(now = Date.now()): number {
  const jst = new Date(now + 9 * 3600_000);
  return Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth() + 1, 1) - 9 * 3600_000;
}

// 合言葉の総当たりを防ぐ（同じ接続元から、10分に10回まで）
const g = globalThis as unknown as { __rmRedeemTries?: Map<string, number[]> };
const tries = (g.__rmRedeemTries ??= new Map<string, number[]>());
function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (tries.get(ip) ?? []).filter((t) => now - t < 600_000);
  list.push(now);
  tries.set(ip, list);
  return list.length > 10;
}

export async function POST(req: Request) {
  if (!authEnabled()) return Response.json({ error: "ログインは、まだ、使えません。" }, { status: 503 });
  const codes = (process.env.PRO_CODE ?? "").split(",").map((c) => c.trim()).filter(Boolean);
  if (codes.length === 0) return Response.json({ error: "合言葉は、まだ、使えません。" }, { status: 503 });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (tooMany(ip)) return Response.json({ error: "試した回数が多すぎます。しばらくしてから、もう一度お試しください。" }, { status: 429 });

  let email = "", code = "";
  try {
    const body = await req.json();
    email = normalizeEmail(String(body.email ?? ""));
    code = String(body.code ?? "").trim();
  } catch { /* 空のまま */ }
  if (!isEmail(email)) return Response.json({ error: "メールアドレスを、確認してください。" }, { status: 400 });
  if (!code || !codes.some((c) => same(c, code))) return Response.json({ error: "合言葉が、違います。note の会員限定記事で、確認してください。" }, { status: 400 });
  if (!(await allowSend(email))) return Response.json({ error: "少し待ってから、もう一度、お試しください。" }, { status: 429 });

  // 管理画面で付けた Pro（期限なし）は、そのまま。それ以外は、今月末までの Pro にする
  const permanent = (await accountExists(email)) && (await getAccountPlan(email)) === "pro" && (await getAccountUntil(email)) === 0;
  if (!permanent) await setAccountPlan(email, "pro", endOfMonthJst());

  const token = randomBytes(32).toString("base64url");
  await saveLoginToken(token, email);
  const result = await sendLoginLink(email, `${new URL(req.url).origin}/api/auth/verify?token=${token}`);
  if (result.error) return Response.json({ error: result.error }, { status: 503 });
  return Response.json({ ok: true, ...(result.devLink ? { devLink: result.devLink } : {}) });
}
