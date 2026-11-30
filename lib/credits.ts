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

const g = globalThis as unknown as { __rmCredits?: { used: Map<string, number>; refs: Set<string> } };
const mem = (g.__rmCredits ??= { used: new Map(), refs: new Set() });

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
  return { plan, period: m, limits: CREDIT_LIMITS[plan], used };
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
    if (n > limit) { await r.hIncrBy(key, kind, -1); return false; }
    if (m !== "once") await r.expire(key, 60 * 86400);   // Free の回数は、消さない（消すと、また使えてしまう）
    if (ref) await r.set(`creditref:${subject}:${kind}:${ref}`, "1", { EX: 40 * 86400 });
    return true;
  }
  if (ref && mem.refs.has(`${subject}:${kind}:${ref}`)) return true;
  const k = `${subject}:${m}:${kind}`;
  const n = (mem.used.get(k) ?? 0) + 1;
  if (n > limit) return false;
  mem.used.set(k, n);
  if (ref) mem.refs.add(`${subject}:${kind}:${ref}`);
  return true;
}

/** AI の処理に失敗したときに、使った1回を戻す */
export async function refundCredit(subject: string, plan: CreditPlan, kind: CreditKind, ref?: string) {
  const m = periodOf(plan);
  const r = await getRedis();
  if (r) {
    await r.hIncrBy(`credit:${subject}:${m}`, kind, -1);
    if (ref) await r.del(`creditref:${subject}:${kind}:${ref}`);
    return;
  }
  const k = `${subject}:${m}:${kind}`;
  mem.used.set(k, Math.max(0, (mem.used.get(k) ?? 0) - 1));
  if (ref) mem.refs.delete(`${subject}:${kind}:${ref}`);
}
