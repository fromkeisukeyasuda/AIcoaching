/* 回数券のキー。管理画面で発行して、購入者へ個別に送る。1枚につき1回だけ使える。
   期限は、キーも付いた回数も、発行日から3か月（資金決済法の適用除外の範囲に収めるため、使った日からは数えない）。
   Redis: ticket:{キー}（ハッシュ。uses / created / until / usedBy / usedAt） / tickets（キーの集合）
   Redis がない開発環境では、メモリ（再起動で消える） */

import { randomInt } from "node:crypto";
import { getRedis } from "@/lib/usage";
import { addExtra } from "@/lib/credits";

export const TICKET_USES = 10;

export interface Ticket { code: string; uses: number; created: string; until: number; usedBy: string; usedAt: string }

const g = globalThis as unknown as { __rmTickets?: Map<string, Ticket> };
const mem = (g.__rmTickets ??= new Map<string, Ticket>());

const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";   // 見間違えやすい 0 O 1 I L は使わない

/** 入力の揺れ（全角・小文字・ハイフン・空白）をそろえる */
export const normalizeCode = (v: string) => v.normalize("NFKC").toUpperCase().replace(/[^A-Z0-9]/g, "");
export const formatCode = (code: string) => code.match(/.{1,4}/g)?.join("-") ?? code;

/** 発行日（日本時間）の3か月後の日の 0 時。その月に同じ日がなければ、月末にする */
function expiryOf(now: number): number {
  const jst = new Date(now + 9 * 3600_000);
  const y = jst.getUTCFullYear(), m = jst.getUTCMonth() + 3;
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(jst.getUTCDate(), lastDay)) - 9 * 3600_000;
}

export async function issueTickets(count: number) {
  const r = await getRedis();
  const now = Date.now();
  for (let i = 0; i < count; i++) {
    const code = `RM10${Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join("")}`;
    const t: Ticket = { code, uses: TICKET_USES, created: new Date(now).toISOString(), until: expiryOf(now), usedBy: "", usedAt: "" };
    if (r) await r.multi().hSet(`ticket:${code}`, { uses: String(t.uses), created: t.created, until: String(t.until) }).sAdd("tickets", code).exec();
    else mem.set(code, t);
  }
}

export async function listTickets(): Promise<Ticket[]> {
  const r = await getRedis();
  let list: Ticket[];
  if (r) {
    const codes = await r.sMembers("tickets");
    const rows = await Promise.all(codes.map((c) => r.hGetAll(`ticket:${c}`)));
    list = codes.map((code, i) => ({ code, uses: Number(rows[i].uses) || 0, created: rows[i].created ?? "", until: Number(rows[i].until) || 0, usedBy: rows[i].usedBy ?? "", usedAt: rows[i].usedAt ?? "" }));
  } else {
    list = [...mem.values()];
  }
  return list.sort((a, b) => b.created.localeCompare(a.created));
}

/** 未使用のキーを無効にする（使ったキーは、記録として残す） */
export async function deleteTicket(code: string) {
  const r = await getRedis();
  if (r) {
    if (await r.hExists(`ticket:${code}`, "usedBy")) return;
    await r.multi().del(`ticket:${code}`).sRem("tickets", code).exec();
    return;
  }
  if (!mem.get(code)?.usedBy) mem.delete(code);
}

export type RedeemResult = { ok: true; added: number; until: number } | { ok: false; reason: "invalid" | "used" | "expired" };

/** キーを使って、そのメールに回数を付ける */
export async function redeemTicket(input: string, email: string): Promise<RedeemResult> {
  const code = normalizeCode(input);
  const r = await getRedis();
  let uses = 0, until = 0;
  if (r) {
    const row = await r.hGetAll(`ticket:${code}`);
    if (!row.uses) return { ok: false, reason: "invalid" };
    uses = Number(row.uses); until = Number(row.until);
    if (row.usedBy) return { ok: false, reason: "used" };
    if (until < Date.now()) return { ok: false, reason: "expired" };
    // 同時に送られても、先の1件だけが通る
    if (!(await r.hSetNX(`ticket:${code}`, "usedBy", email))) return { ok: false, reason: "used" };
  } else {
    const t = mem.get(code);
    if (!t) return { ok: false, reason: "invalid" };
    uses = t.uses; until = t.until;
    if (t.usedBy) return { ok: false, reason: "used" };
    if (until < Date.now()) return { ok: false, reason: "expired" };
    t.usedBy = email;
  }
  try {
    await addExtra(`a:${email}`, uses, until);
  } catch (e) {
    // 回数を付けられなかったときは、キーを未使用に戻す
    if (r) await r.hDel(`ticket:${code}`, "usedBy"); else mem.get(code)!.usedBy = "";
    throw e;
  }
  const usedAt = new Date().toISOString();
  if (r) await r.hSet(`ticket:${code}`, "usedAt", usedAt); else mem.get(code)!.usedAt = usedAt;
  return { ok: true, added: uses, until };
}
