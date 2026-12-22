import { getRedis } from "@/lib/usage";

/* アカウント（メールアドレス）の保存。保存先は、利用状況と同じ Redis（REDIS_URL）。
   Redis がない開発環境では、メモリに保存する（サーバーを再起動すると、消える）。

   Redis の中身:
     acct:{メール}      … ハッシュ。plan（free / pro）/ created / last
     accounts           … メールの集合
     login:{トークン}   … ログイン用リンクのトークン（15分で消える）。値は、メール
     loginrate:{メール} … 送信の間隔を空けるための、短い印
     noteid:{note ID}   … その note ID を登録したメール（1つの ID は、1つのメールだけ）
   acct には、noteId と、anchor（回数を30日ごとに戻すときの、起点）も入る */

export type AccountPlan = "free" | "pro";
export interface Account { email: string; plan: AccountPlan | null; created: string; last: string; until?: number; noteId?: string; anchor?: number }   // until: Pro の期限（ミリ秒）。なければ、期限なし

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

/* ログイン用の6桁のコード。ホーム画面のアプリのように、メールのリンクが別のブラウザで開く場合に、入力して使う。
   15分で消え、1回だけ使える。間違いは、1つのコードで5回、1つのメールで1日10回まで（総当たりを防ぐ） */
const CODE_TTL = 900, CODE_TRIES = 5, DAY_FAILS = 10;
const gc = globalThis as unknown as { __rmCodes?: { codes: Map<string, { code: string; exp: number; tries: number }>; fails: Map<string, { n: number; exp: number }> } };
const codeMem = (gc.__rmCodes ??= { codes: new Map(), fails: new Map() });

export async function saveLoginCode(email: string, code: string) {
  const r = await getRedis();
  if (r) { await r.multi().del(`code:${email}`).hSet(`code:${email}`, { code, tries: "0" }).expire(`code:${email}`, CODE_TTL).exec(); return; }
  codeMem.codes.set(email, { code, exp: Date.now() + CODE_TTL * 1000, tries: 0 });
}

export async function consumeLoginCode(email: string, code: string): Promise<"ok" | "wrong" | "expired" | "locked"> {
  const r = await getRedis();
  if (r) {
    if (Number(await r.get(`codefail:${email}`)) >= DAY_FAILS) return "locked";
    const saved = await r.hGet(`code:${email}`, "code");
    if (!saved) return "expired";
    if ((await r.hIncrBy(`code:${email}`, "tries", 1)) > CODE_TRIES) { await r.del(`code:${email}`); return "expired"; }
    if (saved !== code) {
      if ((await r.incr(`codefail:${email}`)) === 1) await r.expire(`codefail:${email}`, 86400);
      return "wrong";
    }
    return (await r.del(`code:${email}`)) ? "ok" : "expired";
  }
  const now = Date.now();
  const f = codeMem.fails.get(email);
  if (f && f.exp > now && f.n >= DAY_FAILS) return "locked";
  const c = codeMem.codes.get(email);
  if (!c || c.exp < now) return "expired";
  if (++c.tries > CODE_TRIES) { codeMem.codes.delete(email); return "expired"; }
  if (c.code !== code) {
    codeMem.fails.set(email, f && f.exp > now ? { n: f.n + 1, exp: f.exp } : { n: 1, exp: now + 86400_000 });
    return "wrong";
  }
  codeMem.codes.delete(email);
  return "ok";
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
  if (v !== "free" && v !== "pro") return null;
  if (v === "pro") {
    // 期限（until）がある Pro は、過ぎると Free に戻る（以前の、月末までの合言葉）。いまの登録は、期限なしで、退会の確認で削除する
    const until = r ? Number(await r.hGet(`acct:${email}`, "until")) || 0 : mem.accts.get(email)?.until ?? 0;
    if (until && until < Date.now()) return "free";
  }
  return v;
}

/** Pro の期限（ミリ秒）。なければ 0 */
export async function getAccountUntil(email: string): Promise<number> {
  const r = await getRedis();
  return r ? Number(await r.hGet(`acct:${email}`, "until")) || 0 : mem.accts.get(email)?.until ?? 0;
}

/** プランを決める。until（ミリ秒）を渡すと、その時刻までの Pro。渡さなければ、期限なし */
export async function setAccountPlan(email: string, plan: AccountPlan, until?: number) {
  const now = new Date().toISOString();
  const r = await getRedis();
  if (r) {
    await r.multi().sAdd("accounts", email).hSetNX(`acct:${email}`, "created", now).hSet(`acct:${email}`, { plan, until: String(until ?? 0) }).exec();
    return;
  }
  const cur = mem.accts.get(email);
  mem.accts.set(email, { ...cur, email, plan, created: cur?.created ?? now, last: cur?.last ?? "", until: until ?? 0 });
}

export async function deleteAccount(email: string) {
  const r = await getRedis();
  if (r) {
    const noteId = await r.hGet(`acct:${email}`, "noteId");
    if (noteId && (await r.get(`noteid:${noteId}`)) === email) await r.del(`noteid:${noteId}`);
    await r.multi().sRem("accounts", email).del(`acct:${email}`).exec();
    return;
  }
  mem.accts.delete(email);
}

export async function listAccounts(): Promise<Account[]> {
  const r = await getRedis();
  if (r) {
    const emails = await r.sMembers("accounts");
    const rows = await Promise.all(emails.map((e) => r.hGetAll(`acct:${e}`)));
    return emails
      .map((email, i) => ({ email, plan: (rows[i].plan === "free" || rows[i].plan === "pro" ? rows[i].plan : null) as AccountPlan | null, created: rows[i].created ?? "", until: Number(rows[i].until) || 0, last: rows[i].last ?? "", noteId: rows[i].noteId ?? "", anchor: Number(rows[i].anchor) || 0 }))
      .sort((a, b) => b.last.localeCompare(a.last));
  }
  return [...mem.accts.values()].sort((a, b) => b.last.localeCompare(a.last));
}

const DAY = 86400_000;
/** その日（日本時間）の 0 時 */
export const startOfDayJst = (now = Date.now()) => Math.floor((now + 9 * 3600_000) / DAY) * DAY - 9 * 3600_000;

/** 30日周期の起点。まだなければ、今日にする。restart なら、今日から数え直す */
export async function ensureAnchor(email: string, restart = false): Promise<number> {
  const today = startOfDayJst();
  const r = await getRedis();
  if (r) {
    if (restart) await r.hSet(`acct:${email}`, "anchor", String(today));
    else await r.hSetNX(`acct:${email}`, "anchor", String(today));
    return Number(await r.hGet(`acct:${email}`, "anchor")) || today;
  }
  const cur = mem.accts.get(email);
  if (!cur) return today;
  if (restart || !cur.anchor) cur.anchor = today;
  return cur.anchor;
}

export async function getNoteId(email: string): Promise<string> {
  const r = await getRedis();
  return (r ? await r.hGet(`acct:${email}`, "noteId") : mem.accts.get(email)?.noteId) ?? "";
}

/** note ID を、このメールのものにする。ほかのメールが使っている、またはこのメールに別の ID があるときは false */
export async function claimNoteId(email: string, noteId: string): Promise<boolean> {
  const current = await getNoteId(email);
  if (current) return current === noteId;
  const r = await getRedis();
  if (r) {
    if (!(await r.set(`noteid:${noteId}`, email, { NX: true })) && (await r.get(`noteid:${noteId}`)) !== email) return false;
    return true;
  }
  return ![...mem.accts.values()].some((a) => a.noteId === noteId && a.email !== email);
}

export async function saveNoteId(email: string, noteId: string) {
  const r = await getRedis();
  if (r) { await r.hSet(`acct:${email}`, "noteId", noteId); return; }
  const cur = mem.accts.get(email);
  if (cur) cur.noteId = noteId;
}
