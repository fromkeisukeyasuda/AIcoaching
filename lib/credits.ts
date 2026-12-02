import { getRedis } from "@/lib/usage";

/* 利用回数のクレジット。論述評価・面接採点・逐語録作成を、1回ごとに数える（ロープレの練習そのものは、数えない）。
   数える相手は、ログイン中はメール（a:メール）、していなければ、端末の匿名ID（u:ID）。
   Free は、最初の1回だけ（戻らない）。Pro は、ひと月ごと（日本時間で区切る）。
   保存先は Redis。Redis がない開発環境では、メモリ（再起動で消える）。

   Redis の中身:
     credit:{相手}:{YYYY-MM|once}    … ハッシュ。種類ごとの、使った回数（once は、Free の、期限なし）
     creditref:{相手}:{種類}:{参照}  … 同じもの（同じ練習の採点など）を、2回数えないための印（40日で消える） */

import { CREDIT_KINDS, CREDIT_LIMITS, CREDIT_PERIOD, type CreditKind, type CreditPlan, type CreditStatus } from "@/lib/creditDefs";
export { CREDIT_KINDS, CREDIT_LIMITS, CREDIT_PERIOD, type CreditKind, type CreditPlan, type CreditStatus };

const month = (d = new Date()) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 7); // 日本時間の YYYY-MM
/** 数える期間の名前。Free は "once"（ずっと同じ）、Pro は、その月 */
const periodOf = (plan: CreditPlan) => (CREDIT_PERIOD[plan] === "once" ? "once" : month());

const g = globalThis as unknown as { __rmCredits?: { used: Map<string, number>; refs: Set<string> }; __rmExtra?: Map<string, { n: number; until: number }> };
const mem = (g.__rmCredits ??= { used: new Map(), refs: new Set() });

/* 追加の回数（Pro が、あとから買う4回分など）。面接・論述・逐語録の、どれにでも使える。
   月の上限を使い切ったあとに、使う。期限（ミリ秒）を過ぎると、消える。
   Redis: creditextra:{相手}（数。期限で消える） / creditxuse:{相手}:{種類}:{参照}（追加分を使った印。失敗時に戻すため） */
const memExtra = (g.__rmExtra ??= new Map<string, { n: number; until: number }>());

export async function getExtra(subject: string): Promise<number> {
  const r = await getRedis();
  if (r) return Math.max(0, Number(await r.get(`creditextra:${subject}`)) || 0);
  const v = memExtra.get(subject);
  return v && v.until > Date.now() ? v.n : 0;
}

/** 追加の回数を足す。期限は、足したときに、延ばす（until は、ミリ秒） */
export async function addExtra(subject: string, n: number, until: number) {
  const r = await getRedis();
  if (r) {
    await r.incrBy(`creditextra:${subject}`, n);
    await r.pExpireAt(`creditextra:${subject}`, until);
    return;
  }
  memExtra.set(subject, { n: (await getExtra(subject)) + n, until });
}

async function takeExtra(subject: string): Promise<boolean> {
  const r = await getRedis();
  if (r) {
    const left = await r.decr(`creditextra:${subject}`);
    if (left < 0) { await r.incr(`creditextra:${subject}`); return false; }
    return true;
  }
  const v = memExtra.get(subject);
  if (!v || v.until <= Date.now() || v.n <= 0) return false;
  v.n -= 1;
  return true;
}

async function giveBackExtra(subject: string) {
  const r = await getRedis();
  if (r) { if (await r.exists(`creditextra:${subject}`)) await r.incr(`creditextra:${subject}`); return; }
  const v = memExtra.get(subject);
  if (v) v.n += 1;
}

export async function creditStatus(subject: string, plan: CreditPlan): Promise<CreditStatus> {
  const m = periodOf(plan);
  const r = await getRedis();
  const used: Record<CreditKind, number> = { essay: 0, interview: 0, transcript: 0 };
  if (r) {
    const h = await r.hGetAll(`credit:${subject}:${m}`);
    for (const { kind } of CREDIT_KINDS) used[kind] = Number(h[kind] ?? 0) || 0;
  } else {
    for (const { kind } of CREDIT_KINDS) used[kind] = mem.used.get(`${subject}:${m}:${kind}`) ?? 0;
  }
  return { plan, period: m, limits: CREDIT_LIMITS[plan], used, extra: plan === "pro" ? await getExtra(subject) : 0 };
}

/**
 * 1回、使う。残りがなければ、使わずに false。
 * ref（同じ練習の ID など）を渡すと、同じ ref では、2回目以降は、数えずに true を返す（やり直しのため）
 */
export async function useCredit(subject: string, plan: CreditPlan, kind: CreditKind, ref?: string): Promise<boolean> {
  const m = periodOf(plan);
  const limit = CREDIT_LIMITS[plan][kind];
  const r = await getRedis();
  if (r) {
    if (ref && (await r.exists(`creditref:${subject}:${kind}:${ref}`))) return true;
    const key = `credit:${subject}:${m}`;
    const n = await r.hIncrBy(key, kind, 1);
    if (n > limit) {
      await r.hIncrBy(key, kind, -1);
      // 月の回数を使い切った Pro は、追加の回数を使う
      if (plan === "pro" && (await takeExtra(subject))) {
        if (ref) {
          await r.set(`creditxuse:${subject}:${kind}:${ref}`, "1", { EX: 40 * 86400 });
          await r.set(`creditref:${subject}:${kind}:${ref}`, "1", { EX: 40 * 86400 });
        }
        return true;
      }
      return false;
    }
    if (m !== "once") await r.expire(key, 60 * 86400);   // Free の回数は、消さない（消すと、また使えてしまう）
    if (ref) await r.set(`creditref:${subject}:${kind}:${ref}`, "1", { EX: 40 * 86400 });
    return true;
  }
  if (ref && mem.refs.has(`${subject}:${kind}:${ref}`)) return true;
  const k = `${subject}:${m}:${kind}`;
  const n = (mem.used.get(k) ?? 0) + 1;
  if (n > limit) {
    if (plan === "pro" && (await takeExtra(subject))) {
      if (ref) { mem.refs.add(`${subject}:${kind}:${ref}`); mem.refs.add(`x:${subject}:${kind}:${ref}`); }
      return true;
    }
    return false;
  }
  mem.used.set(k, n);
  if (ref) mem.refs.add(`${subject}:${kind}:${ref}`);
  return true;
}

/** AI の処理に失敗したときに、使った1回を戻す */
export async function refundCredit(subject: string, plan: CreditPlan, kind: CreditKind, ref?: string) {
  const m = periodOf(plan);
  const r = await getRedis();
  if (r) {
    // 追加の回数で使っていたときは、追加の回数を戻す
    if (ref && (await r.exists(`creditxuse:${subject}:${kind}:${ref}`))) {
      await giveBackExtra(subject);
      await r.del([`creditxuse:${subject}:${kind}:${ref}`, `creditref:${subject}:${kind}:${ref}`]);
      return;
    }
    await r.hIncrBy(`credit:${subject}:${m}`, kind, -1);
    if (ref) await r.del(`creditref:${subject}:${kind}:${ref}`);
    return;
  }
  if (ref && mem.refs.has(`x:${subject}:${kind}:${ref}`)) {
    await giveBackExtra(subject);
    mem.refs.delete(`x:${subject}:${kind}:${ref}`); mem.refs.delete(`${subject}:${kind}:${ref}`);
    return;
  }
  const k = `${subject}:${m}:${kind}`;
  mem.used.set(k, Math.max(0, (mem.used.get(k) ?? 0) - 1));
  if (ref) mem.refs.delete(`${subject}:${kind}:${ref}`);
}
