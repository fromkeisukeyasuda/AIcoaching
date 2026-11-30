import { getRedis } from "@/lib/usage";

/* アカウント（メールアドレス）の保存。保存先は、利用状況と同じ Redis（REDIS_URL）。
   Redis がない開発環境では、メモリに保存する（サーバーを再起動すると、消える）。

   Redis の中身:
     acct:{メール}      … ハッシュ。plan（free / pro）/ created / last
     accounts           … メールの集合
     login:{トークン}   … ログイン用リンクのトークン（15分で消える）。値は、メール
     loginrate:{メール} … 送信の間隔を空けるための、短い印 */

export type AccountPlan = "free" | "pro";
export interface Account { email: string; plan: AccountPlan | null; created: string; last: string }

/* ログインできるのは、管理画面で、登録したメール（Pro の利用者）だけ。ログインしていない人は、Free。
   そのため、「ログイン中の Free」は、ない */

const g = globalThis as unknown as { __rmAuthMem?: { tokens: Map<string, { email: string; exp: number }>; accts: Map<string, Account>; rate: Map<string, number> } };
const mem = (g.__rmAuthMem ??= { tokens: new Map(), accts: new Map(), rate: new Map() });

// 開発環境（Redis なし）のメモリには、試すための登録を、1件、入れておく（dev@example.com）
if (process.env.NODE_ENV !== "production" && !process.env.REDIS_URL && mem.accts.size === 0) {
  const now = new Date().toISOString();
  mem.accts.set("dev@example.com", { email: "dev@example.com", plan: "pro", created: now, last: "" });
}

export const normalizeEmail = (v: string) => v.trim().toLowerCase();
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) && v.length <= 200;

/** ログイン用リンクの、送信の間隔（30秒）を守らせる。守れていれば true */
export async function allowSend(email: string): Promise<boolean> {
  const r = await getRedis();
  if (r) {
    const ok = await r.set(`loginrate:${email}`, "1", { NX: true, EX: 30 });
    return ok === "OK";
  }
  const now = Date.now();
  if ((mem.rate.get(email) ?? 0) > now) return false;
  mem.rate.set(email, now + 30_000);
  return true;
}

export async function saveLoginToken(token: string, email: string, ttlSec = 900) {
  const r = await getRedis();
  if (r) { await r.set(`login:${token}`, email, { EX: ttlSec }); return; }
  mem.tokens.set(token, { email, exp: Date.now() + ttlSec * 1000 });
}

/** トークンを1回だけ使う。使えたら、メールを返す */
export async function consumeLoginToken(token: string): Promise<string | null> {
  const r = await getRedis();
  if (r) {
    const email = await r.getDel(`login:${token}`);
    return email || null;
  }
  const v = mem.tokens.get(token);
  mem.tokens.delete(token);
  return v && v.exp > Date.now() ? v.email : null;
}

/** ログインしたことを、記録する（登録済みのメールだけ。新しいアカウントは、ここでは、作らない） */
export async function touchAccount(email: string) {
  const now = new Date().toISOString();
  const r = await getRedis();
  if (r) { await r.hSet(`acct:${email}`, "last", now); return; }
  const cur = mem.accts.get(email);
  if (cur) mem.accts.set(email, { ...cur, last: now });
}

/** 管理者が決めたプラン。決まっていなければ null */
/** 登録されているメールか（管理画面で足したメール） */
export async function accountExists(email: string): Promise<boolean> {
  const r = await getRedis();
  if (r) return Boolean(await r.sIsMember("accounts", email));
  return mem.accts.has(email);
}

export async function getAccountPlan(email: string): Promise<AccountPlan | null> {
  const r = await getRedis();
  const v = r ? await r.hGet(`acct:${email}`, "plan") : mem.accts.get(email)?.plan;
  return v === "free" || v === "pro" ? v : null;
}

export async function setAccountPlan(email: string, plan: AccountPlan) {
  const now = new Date().toISOString();
  const r = await getRedis();
  if (r) {
    await r.multi().sAdd("accounts", email).hSetNX(`acct:${email}`, "created", now).hSet(`acct:${email}`, "plan", plan).exec();
    return;
  }
  const cur = mem.accts.get(email);
  mem.accts.set(email, { email, plan, created: cur?.created ?? now, last: cur?.last ?? "" });
}

export async function deleteAccount(email: string) {
  const r = await getRedis();
  if (r) { await r.multi().sRem("accounts", email).del(`acct:${email}`).exec(); return; }
  mem.accts.delete(email);
}

export async function listAccounts(): Promise<Account[]> {
  const r = await getRedis();
  if (r) {
    const emails = await r.sMembers("accounts");
    const rows = await Promise.all(emails.map((e) => r.hGetAll(`acct:${e}`)));
    return emails
      .map((email, i) => ({ email, plan: (rows[i].plan === "free" || rows[i].plan === "pro" ? rows[i].plan : null) as AccountPlan | null, created: rows[i].created ?? "", last: rows[i].last ?? "" }))
      .sort((a, b) => b.last.localeCompare(a.last));
  }
  return [...mem.accts.values()].sort((a, b) => b.last.localeCompare(a.last));
}
