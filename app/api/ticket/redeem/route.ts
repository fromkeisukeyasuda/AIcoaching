import { redeemTicket } from "@/lib/tickets";
import { whoAmI } from "@/lib/auth/who";

/* 回数券のキーを使う。Pro でログイン中の人だけ。条件に合わないときは、キーを消費しない */

// キーの総当たりを防ぐ（同じ人から、10分に10回まで）
const g = globalThis as unknown as { __rmTicketTries?: Map<string, number[]> };
const tries = (g.__rmTicketTries ??= new Map<string, number[]>());
function tooMany(key: string): boolean {
  const now = Date.now();
  const list = (tries.get(key) ?? []).filter((t) => now - t < 600_000);
  list.push(now);
  tries.set(key, list);
  return list.length > 10;
}

const MESSAGES = {
  invalid: "キーが違います。入力した内容を確認してください。",
  used: "このキーは、すでに使われています。",
  expired: "このキーは、期限が切れています。",
};

export async function POST(req: Request) {
  // ログイン中の人は "a:メール" になる（端末のIDは使わない）
  const me = await whoAmI(null);
  if (!me || !me.subject.startsWith("a:") || me.plan !== "pro") {
    return Response.json({ error: "回数券は、Proでログインすると使えます。" }, { status: 403 });
  }
  if (tooMany(me.subject)) return Response.json({ error: "試した回数が多すぎます。しばらくしてから、もう一度お試しください。" }, { status: 429 });

  let code = "";
  try { code = String((await req.json()).code ?? "").slice(0, 100); } catch { /* 空のまま */ }

  try {
    const result = await redeemTicket(code, me.subject.slice(2));
    if (!result.ok) return Response.json({ error: MESSAGES[result.reason] }, { status: 400 });
    return Response.json(result);
  } catch {
    return Response.json({ error: "追加できませんでした。しばらくしてから、もう一度お試しください。" }, { status: 503 });
  }
}
