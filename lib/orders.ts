import { randomBytes } from "node:crypto";
import { getRedis } from "@/lib/usage";
import { addExtra } from "@/lib/credits";
import { ensureAnchor, getAccountPlan, getAccountUntil, accountExists, setAccountPlan, startOfDayJst } from "@/lib/auth/store";
import { PRO_DAYS, TICKET_AMOUNT, TICKET_MONTHS, type ItemKey } from "@/lib/billingDefs";

/* 申し込み（PayPay で支払ってもらい、運営が入金を確認してから反映する）。
   Redis: order:{番号}（ハッシュ）/ orders（番号の集合）。Redis がない開発環境では、メモリ */

export interface Order { id: string; email: string; item: ItemKey; price: number; created: string; paidAt: string }

const g = globalThis as unknown as { __rmOrders?: Map<string, Order> };
const mem = (g.__rmOrders ??= new Map<string, Order>());

export async function createOrder(email: string, item: ItemKey, price: number): Promise<Order> {
  const order: Order = { id: `RM-${randomBytes(4).toString("hex").toUpperCase()}`, email, item, price, created: new Date().toISOString(), paidAt: "" };
  const r = await getRedis();
  if (r) await r.multi().sAdd("orders", order.id).hSet(`order:${order.id}`, { ...order, price: String(price) }).exec();
  else mem.set(order.id, order);
  return order;
}

export async function listOrders(): Promise<Order[]> {
  const r = await getRedis();
  const rows = r
    ? (await Promise.all((await r.sMembers("orders")).map((id) => r.hGetAll(`order:${id}`)))).map((h) => ({ id: h.id, email: h.email, item: h.item as ItemKey, price: Number(h.price), created: h.created, paidAt: h.paidAt ?? "" }))
    : [...mem.values()];
  return rows.sort((a, b) => b.created.localeCompare(a.created));
}

export async function deleteOrder(id: string) {
  const r = await getRedis();
  if (r) await r.multi().sRem("orders", id).del(`order:${id}`).exec();
  else mem.delete(id);
}

/** 入金を確認して反映する。同じ申し込みは、1回だけ。反映したら、その申し込みを返す */
export async function fulfillOrder(id: string): Promise<Order | null> {
  const r = await getRedis();
  const order = (await listOrders()).find((o) => o.id === id);
  if (!order || order.paidAt) return null;
  const now = new Date().toISOString();
  if (r) { if (!(await r.hSetNX(`order:${id}`, "paidNow", now))) return null; }
  if (order.item === "pro") {
    const active = (await accountExists(order.email)) && (await getAccountPlan(order.email)) === "pro";
    const until = active ? await getAccountUntil(order.email) : 0;
    if (!active || until) {   // 期限のない Pro は、そのまま
      await setAccountPlan(order.email, "pro", (active ? until : startOfDayJst()) + PRO_DAYS * 86400_000);
      await ensureAnchor(order.email, !active);   // 新しく Pro になる人は、今日から30日ごと
    }
  } else {
    const d = new Date(startOfDayJst() + 9 * 3600_000);
    d.setUTCMonth(d.getUTCMonth() + TICKET_MONTHS);
    await addExtra(`a:${order.email}`, TICKET_AMOUNT, d.getTime() - 9 * 3600_000 + 86400_000);
  }
  if (r) await r.hSet(`order:${id}`, "paidAt", now);
  else order.paidAt = now;
  return order;
}
