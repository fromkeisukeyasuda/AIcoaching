import { getRedis } from "@/lib/usage";
import { ensureAnchor } from "@/lib/auth/store";

/* 利用回数のクレジット。論述評価・面接採点・逐語録作成を、1回ごとに数える（ロープレの練習そのものは、数えない）。
   数える相手は、ログイン中はメール（a:メール）、していなければ、端末の匿名ID（u:ID）。
   Free は、最初の1回だけ（戻らない）。Pro は、ひと月ごと（日本時間で区切る）。
   保存先は Redis。Redis がない開発環境では、メモリ（再起動で消える）。

   Redis の中身:
     credit:{相手}:{YYYY-MM|once}    … ハッシュ。種類ごとの、使った回数（once は、Free の、期限なし）
     creditref:{相手}:{種類}:{参照}  … 同じもの（同じ練習の採点など）を、2回数えないための印（40日で消える） */

import { CREDIT_KINDS, CREDIT_LIMITS, CREDIT_PERIOD, PRO_TALK_BONUS, type CreditKind, type CreditPlan, type CreditStatus } from "@/lib/creditDefs";
export { CREDIT_KINDS, CREDIT_LIMITS, CREDIT_PERIOD, type CreditKind, type CreditPlan, type CreditStatus };

const month = (d = new Date()) => new Date(d.getTime() + 9 * 3600_000).toISOString().slice(0, 7); // 日本時間の YYYY-MM
const CYCLE_MS = 30 * 86400_000;
/** 数える期間。Free は "once"（ずっと同じ）。ログインした Pro は、登録日から30日ごと（next は、次に戻る時刻）。
    ログインが使えない開発環境の Pro は、ひと月ごと */
async function periodOf(subject: string, plan: CreditPlan): Promise<{ id: string; next?: number }> {
  if (CREDIT_PERIOD[plan] === "once") return { id: "once" };
  if (!subject.startsWith("a:")) return { id: month() };
  const anchor = await ensureAnchor(subject.slice(2));
  const start = anchor + Math.max(0, Math.floor((Date.now() - anchor) / CYCLE_MS)) * CYCLE_MS;
  return { id: `d${new Date(start + 9 * 3600_000).toISOString().slice(0, 10)}`, next: start + CYCLE_MS };
}

const g = globalThis as unknown as { __rmCredits?: { used: Map<string, number>; refs: Set<string> } };
const mem = (g.__rmCredits ??= { used: new Map(), refs: new Set() });

/* 追加の回数（回数券や、管理画面で付ける分）。面接・論述・逐語録の、どれにでも使える。Pro が、月の上限を使い切ったあとに使う。
   付けた分ごとに、期限が違うので、分けて持つ。期限の近いものから使い、期限（ミリ秒）を過ぎた分は消える。
   Redis: creditlot:{相手}（ハッシュ。項目は「期限:印」、値は残りの回数）
          creditxuse:{相手}:{種類}:{参照}（どの分を使ったか。失敗時に戻すため）
          creditextra:{相手} は、以前の形。残っていれば、読むときに移す */
const g2 = globalThis as unknown as { __rmLots?: Map<string, Map<string, number>>; __rmXuse?: Map<string, string> };
const memLots = (g2.__rmLots ??= new Map());
const memXuse = (g2.__rmXuse ??= new Map());

interface Lot { field: string; n: number; until: number }
const lotField = (until: number) => `${until}:${Math.random().toString(36).slice(2, 10)}`;

/** 期限内で残りのある分を、期限の近い順に返す */
async function lots(subject: string): Promise<Lot[]> {
  const r = await getRedis();
  let rows: [string, number][];
  if (r) {
    const ttl = await r.pTTL(`creditextra:${subject}`);
    if (ttl > 0) {
      const old = Number(await r.getDel(`creditextra:${subject}`)) || 0;
      if (old > 0) await r.hSet(`creditlot:${subject}`, lotField(Date.now() + ttl), String(old));
    }
    rows = Object.entries(await r.hGetAll(`creditlot:${subject}`)).map(([f, v]) => [f, Number(v) || 0]);
  } else {
    rows = [...(memLots.get(subject) ?? [])];
  }
  return rows
    .map(([field, n]) => ({ field, n, until: Number(field.split(":")[0]) || 0 }))
    .filter((l) => l.n > 0 && l.until > Date.now())
    .sort((a, b) => a.until - b.until);
}

/** 追加の回数の合計と、いちばん近い期限 */
export async function getExtraInfo(subject: string): Promise<{ extra: number; until?: number }> {
  const list = await lots(subject);
  return { extra: list.reduce((a, l) => a + l.n, 0), until: list[0]?.until };
}

export const getExtra = async (subject: string) => (await getExtraInfo(subject)).extra;

/** 追加の回数を足す。until（ミリ秒）は、この分の期限 */
export async function addExtra(subject: string, n: number, until: number) {
  const r = await getRedis();
  if (r) { await r.hSet(`creditlot:${subject}`, lotField(until), String(n)); return; }
  const m = memLots.get(subject) ?? new Map<string, number>();
  m.set(lotField(until), n);
  memLots.set(subject, m);
}

/** 追加の回数を1回使う。使えたら、どの分を使ったかを返す */
async function takeExtra(subject: string): Promise<string | null> {
  const r = await getRedis();
  for (const { field, n } of await lots(subject)) {
    if (!r) { memLots.get(subject)!.set(field, n - 1); return field; }
    if ((await r.hIncrBy(`creditlot:${subject}`, field, -1)) >= 0) return field;
    await r.hIncrBy(`creditlot:${subject}`, field, 1);
  }
  return null;
}

async function giveBackExtra(subject: string, field: string) {
  const r = await getRedis();
  if (r) { if (await r.hExists(`creditlot:${subject}`, field)) await r.hIncrBy(`creditlot:${subject}`, field, 1); return; }
  const m = memLots.get(subject);
  if (m?.has(field)) m.set(field, m.get(field)! + 1);
}

/* Pro の会話練習の予備。使った面接の ID を、30日の周期ごとに持つ。Redis: talkbonus:{相手}:{周期}（集合） */
const g3 = globalThis as unknown as { __rmTalk?: Map<string, Set<string>> };
const memTalk = (g3.__rmTalk ??= new Map<string, Set<string>>());
const talkKey = async (subject: string) => {
  const p = await periodOf(subject, "pro");
  return { key: `talkbonus:${subject}:${p.id}`, next: p.next };
};

/** この面接が、予備の回数で始めたものか */
export async function hasTalkBonus(subject: string, id: string): Promise<boolean> {
  const { key } = await talkKey(subject);
  const r = await getRedis();
  return r ? Boolean(await r.sIsMember(key, id)) : memTalk.get(key)?.has(id) ?? false;
}

/** 予備を1回使う。残りがなければ false */
export async function claimTalkBonus(subject: string, id: string): Promise<boolean> {
  const { key } = await talkKey(subject);
  const r = await getRedis();
  if (r) {
    await r.sAdd(key, id);
    await r.expire(key, 60 * 86400);
    if ((await r.sCard(key)) <= PRO_TALK_BONUS) return true;
    await r.sRem(key, id);
    return false;
  }
  const s = memTalk.get(key) ?? new Set<string>();
  memTalk.set(key, s);
  if (!s.has(id) && s.size >= PRO_TALK_BONUS) return false;
  s.add(id);
  return true;
}

export async function releaseTalkBonus(subject: string, id: string) {
  const { key } = await talkKey(subject);
  const r = await getRedis();
  if (r) await r.sRem(key, id);
  else memTalk.get(key)?.delete(id);
}

/** 予備の残りと、次に戻る時刻 */
export async function talkBonus(subject: string): Promise<{ left: number; next?: number }> {
  const { key, next } = await talkKey(subject);
  const r = await getRedis();
  const used = r ? await r.sCard(key) : memTalk.get(key)?.size ?? 0;
  return { left: Math.max(0, PRO_TALK_BONUS - used), next };
}

export async function creditStatus(subject: string, plan: CreditPlan): Promise<CreditStatus> {
  const { id: m, next } = await periodOf(subject, plan);
  const r = await getRedis();
  const used: Record<CreditKind, number> = { essay: 0, interview: 0, transcript: 0 };
  if (r) {
    const h = await r.hGetAll(`credit:${subject}:${m}`);
    for (const { kind } of CREDIT_KINDS) used[kind] = Number(h[kind] ?? 0) || 0;
  } else {
    for (const { kind } of CREDIT_KINDS) used[kind] = mem.used.get(`${subject}:${m}:${kind}`) ?? 0;
  }
  const info = plan === "pro" ? await getExtraInfo(subject) : { extra: 0, until: undefined };
  return { plan, period: m, limits: CREDIT_LIMITS[plan], used, extra: info.extra, extraUntil: info.until, nextReset: next, talkLeft: plan === "pro" ? (await talkBonus(subject)).left : undefined };
}

/**
 * 1回、使う。残りがなければ、使わずに false。
 * ref（同じ練習の ID など）を渡すと、同じ ref では、2回目以降は、数えずに true を返す（やり直しのため）
 */
export async function useCredit(subject: string, plan: CreditPlan, kind: CreditKind, ref?: string): Promise<boolean> {
  const { id: m } = await periodOf(subject, plan);
  const limit = CREDIT_LIMITS[plan][kind];
  const r = await getRedis();
  if (r) {
    if (ref && (await r.exists(`creditref:${subject}:${kind}:${ref}`))) return true;
    const key = `credit:${subject}:${m}`;
    const n = await r.hIncrBy(key, kind, 1);
    if (n > limit) {
      await r.hIncrBy(key, kind, -1);
      // 月の回数を使い切った Pro は、追加の回数を使う
      const lot = plan === "pro" ? await takeExtra(subject) : null;
      if (lot) {
        if (ref) {
          await r.set(`creditxuse:${subject}:${kind}:${ref}`, lot, { EX: 40 * 86400 });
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
    const lot = plan === "pro" ? await takeExtra(subject) : null;
    if (lot) {
      if (ref) { mem.refs.add(`${subject}:${kind}:${ref}`); memXuse.set(`${subject}:${kind}:${ref}`, lot); }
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
  const { id: m } = await periodOf(subject, plan);
  const r = await getRedis();
  if (r) {
    // 追加の回数で使っていたときは、追加の回数を戻す
    const lot = ref ? await r.get(`creditxuse:${subject}:${kind}:${ref}`) : null;
    if (lot) {
      await giveBackExtra(subject, lot);
      await r.del([`creditxuse:${subject}:${kind}:${ref}`, `creditref:${subject}:${kind}:${ref}`]);
      return;
    }
    await r.hIncrBy(`credit:${subject}:${m}`, kind, -1);
    if (ref) await r.del(`creditref:${subject}:${kind}:${ref}`);
    return;
  }
  const lot = ref ? memXuse.get(`${subject}:${kind}:${ref}`) : undefined;
  if (lot) {
    await giveBackExtra(subject, lot);
    memXuse.delete(`${subject}:${kind}:${ref}`); mem.refs.delete(`${subject}:${kind}:${ref}`);
    return;
  }
  const k = `${subject}:${m}:${kind}`;
  mem.used.set(k, Math.max(0, (mem.used.get(k) ?? 0) - 1));
  if (ref) mem.refs.delete(`${subject}:${kind}:${ref}`);
}
