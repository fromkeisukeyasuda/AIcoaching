import { accountExists, allowSend, getAccountPlan, getAccountUntil, isEmail, normalizeEmail } from "@/lib/auth/store";
import { sendMail } from "@/lib/auth/mail";
import { createOrder, deleteOrder } from "@/lib/orders";
import { ITEMS, yen, type ItemKey } from "@/lib/billingDefs";

export const maxDuration = 20;

/* 申し込み。注文番号を作り、PayPay の支払いリンクを、メールで送る。
   リンクは環境変数 PAYPAY_LINK_PRO / PAYPAY_LINK_TICKET（共通なら PAYPAY_LINK）。反映は、運営が入金を確認してから */
const linkOf = (item: ItemKey) =>
  (item === "pro" ? process.env.PAYPAY_LINK_PRO : process.env.PAYPAY_LINK_TICKET)?.trim() ||
  process.env.PAYPAY_LINK?.trim() ||
  (process.env.NODE_ENV !== "production" ? "https://example.com/paypay-dev" : "");

// いたずらを防ぐ（同じ接続元から、10分に5回まで）
const g = globalThis as unknown as { __rmOrderTries?: Map<string, number[]> };
const tries = (g.__rmOrderTries ??= new Map<string, number[]>());
function tooMany(ip: string): boolean {
  const now = Date.now();
  const list = (tries.get(ip) ?? []).filter((t) => now - t < 600_000);
  list.push(now);
  tries.set(ip, list);
  return list.length > 5;
}

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (tooMany(ip)) return Response.json({ error: "試した回数が多すぎます。しばらくしてから、もう一度お試しください。" }, { status: 429 });

  let email = "", item = "";
  try { const b = await req.json(); email = normalizeEmail(String(b.email ?? "")); item = String(b.item ?? ""); } catch { /* 空のまま */ }
  if (item !== "pro" && item !== "ticket") return Response.json({ error: "商品を選んでください。" }, { status: 400 });
  if (!isEmail(email)) return Response.json({ error: "メールアドレスを、確認してください。" }, { status: 400 });

  const pro = (await accountExists(email)) && (await getAccountPlan(email)) === "pro";
  if (item === "ticket" && !pro) return Response.json({ error: "追加クレジットは、Proの方が購入できます。先にProプランを申し込んでください。" }, { status: 400 });
  if (item === "pro" && pro && !(await getAccountUntil(email))) return Response.json({ error: "このメールアドレスは、すでに期限のないProです。" }, { status: 400 });

  const link = linkOf(item);
  if (!link) return Response.json({ error: "お支払いの準備中です。しばらくしてから、お試しください。" }, { status: 503 });
  if (!(await allowSend(email))) return Response.json({ error: "少し待ってから、もう一度、お試しください。" }, { status: 429 });

  const { label, price } = ITEMS[item];
  const order = await createOrder(email, item, price);
  const result = await sendMail(email, "RoleMate お支払いのご案内", [
    "RoleMate へのお申し込みを受け付けました。",
    "",
    `注文番号: ${order.id}`,
    `商品: ${label}`,
    `金額: ${yen(price)}（税込）`,
    "",
    "次のリンクから、PayPayでお支払いください。",
    link,
    "",
    `・金額には ${yen(price)} を指定してください。`,
    `・メッセージ欄に、注文番号 ${order.id} を入れてください。`,
    "・入金を確認してから反映します。反映したら、このメールアドレスにお知らせします。",
    "",
    "心当たりがない場合は、このメールを無視してください。",
  ].join("\n"));
  if (result.error) { await deleteOrder(order.id); return Response.json({ error: result.error }, { status: 503 }); }

  const owner = process.env.ADMIN_EMAIL?.trim() || process.env.GMAIL_USER?.trim();
  if (owner) await sendMail(owner, `RoleMate 申し込み ${order.id}`, `注文番号: ${order.id}\n商品: ${label}\n金額: ${yen(price)}\nメール: ${email}\n\n入金を確認したら、管理画面の「申し込み」で反映してください。`);
  return Response.json({ ok: true, orderId: order.id, sent: result.sent });
}
