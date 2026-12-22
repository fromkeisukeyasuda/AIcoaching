import { getRedis } from "@/lib/usage";

/* Free の会話練習の回数制限。面接を1つ始めると1回。最初の1回を始めてから24時間で、回復する。
   同じ面接（sessionId）の続きは、数えない。チュートリアルは、通常の練習とは別に数える
   （途中でやめた人が、やり直せるように、3回まで。無制限にはしない）。
   Redis: chatpass:{相手}:{区分}（集合。この24時間に始めた面接の ID）。Redis がない開発環境では、メモリ */

export type ChatBucket = "practice" | "tutorial";
export const FREE_CHAT_LIMITS: Record<ChatBucket, number> = { practice: 1, tutorial: 3 };
const WINDOW_MS = 24 * 3600_000;

const g = globalThis as unknown as { __rmChatPass?: Map<string, { ids: Set<string>; until: number }> };
const mem = (g.__rmChatPass ??= new Map());

/** この面接で会話してよいか。fresh は、今回が1回として数えられたこと。だめなら、nextAt は回復する時刻 */
export async function claimChatPass(subject: string, bucket: ChatBucket, id: string): Promise<{ ok: true; fresh: boolean } | { ok: false; nextAt: number }> {
  const key = `chatpass:${subject}:${bucket}`;
  const limit = FREE_CHAT_LIMITS[bucket];
  const r = await getRedis();
  if (r) {
    if (!(await r.sAdd(key, id))) return { ok: true, fresh: false };
    let ttl = await r.pTTL(key);
    if (ttl < 0) { await r.pExpire(key, WINDOW_MS); ttl = WINDOW_MS; }
    if ((await r.sCard(key)) <= limit) return { ok: true, fresh: true };
    await r.sRem(key, id);
    return { ok: false, nextAt: Date.now() + ttl };
  }
  let e = mem.get(key);
  if (!e || e.until <= Date.now()) mem.set(key, (e = { ids: new Set(), until: Date.now() + WINDOW_MS }));
  if (e.ids.has(id)) return { ok: true, fresh: false };
  if (e.ids.size >= limit) return { ok: false, nextAt: e.until };
  e.ids.add(id);
  return { ok: true, fresh: true };
}

/** 回数を使い切っていれば、回復する時刻。まだ使えるなら null（数えない。画面に出すため） */
export async function chatPassNextAt(subject: string, bucket: ChatBucket): Promise<number | null> {
  const key = `chatpass:${subject}:${bucket}`;
  const r = await getRedis();
  if (r) {
    if ((await r.sCard(key)) < FREE_CHAT_LIMITS[bucket]) return null;
    const ttl = await r.pTTL(key);
    return ttl > 0 ? Date.now() + ttl : null;
  }
  const e = mem.get(key);
  return e && e.until > Date.now() && e.ids.size >= FREE_CHAT_LIMITS[bucket] ? e.until : null;
}

/** AI が最初の返事を出せなかったときに、数えた1回を戻す */
export async function releaseChatPass(subject: string, bucket: ChatBucket, id: string) {
  const key = `chatpass:${subject}:${bucket}`;
  const r = await getRedis();
  if (r) { await r.sRem(key, id); return; }
  mem.get(key)?.ids.delete(id);
}
