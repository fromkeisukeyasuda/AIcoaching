"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ITEMS, yen, type ItemKey } from "@/lib/billingDefs";

/* 料金ページ。商品を選んで申し込むと、PayPay の支払いリンクがメールで届く */
export default function BillingPage() {
  const [item, setItem] = useState<ItemKey>("pro");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 料金の画面で選んだ商品を、最初から選んでおく（/billing?item=ticket）
  useEffect(() => { if (new URLSearchParams(window.location.search).get("item") === "ticket") setItem("ticket"); }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true); setMsg(null);
    try {
      const res = await fetch("/api/billing/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, item }) });
      const data = await res.json().catch(() => ({}));
      setMsg(res.ok && data.sent === false
        ? { ok: false, text: `開発環境のため、メールは送っていません（注文番号 ${data.orderId}）。内容はサーバーのログに出ています。` }
        : res.ok
        ? { ok: true, text: `お支払いのご案内をメールで送りました（注文番号 ${data.orderId}）。届かない場合は、迷惑メールのフォルダを確認してください。` }
        : { ok: false, text: data.error ?? "申し込めませんでした。" });
    } catch {
      setMsg({ ok: false, text: "通信できませんでした。もう一度、お試しください。" });
    } finally { setSending(false); }
  };

  return (
    <main className="screen-minh px-5 pb-16 pt-6 sm:px-8">
      <div className="mx-auto w-full max-w-[640px]">
        <h1 className="text-[30px] font-extrabold tracking-tight"><span className="text-grad">お申し込み</span></h1>
        <form onSubmit={submit} className="mt-5">
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="sr-only">商品</legend>
            {(Object.keys(ITEMS) as ItemKey[]).map((k) => (
              <label key={k} className="glass block cursor-pointer rounded-2xl p-5" style={{ boxShadow: item === k ? "inset 0 0 0 2px #FF5A36" : undefined }}>
                <span className="flex items-center gap-2 text-[14px] font-extrabold">
                  <input type="radio" name="item" checked={item === k} onChange={() => { setItem(k); setMsg(null); }} style={{ accentColor: "#FF5A36" }} />
                  {ITEMS[k].label}
                </span>
                <span className="tnum mt-2 block text-3xl font-extrabold">{yen(ITEMS[k].price)}<span className="ml-1 text-[12px] font-medium text-white/55">税込</span></span>
                <ul className="mt-3 space-y-1 text-[12.5px] leading-relaxed text-white/70">
                  {ITEMS[k].lines.map((l) => <li key={l}>・{l}</li>)}
                </ul>
              </label>
            ))}
          </fieldset>

          <label htmlFor="email" className="mt-5 block text-[12px] font-bold text-white/60">メールアドレス（支払いリンクの送り先。ログインにも使います）</label>
          <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1.5 w-full rounded-xl px-4 py-3 text-base" style={{ background: "#FFFFFF", color: "#1B1A1F", border: "1px solid rgba(27,26,31,0.16)" }} />
          <button type="submit" disabled={sending || !email.trim()} className="mt-4 w-full rounded-full py-3.5 text-[15px] font-bold disabled:opacity-50" style={{ background: "#FF5A36", color: "#FFFFFF" }}>
            {sending ? "送信中…" : `${yen(ITEMS[item].price)}で申し込む`}
          </button>
          {msg && <p role="status" className="mt-3 text-[13px] leading-relaxed" style={{ color: msg.ok ? "#1B1A1F" : "#D9381E" }}>{msg.text}</p>}
        </form>
        <p className="mt-5 text-[12.5px] leading-[1.9] text-white/60">
          お支払いはPayPayです。申し込むと、支払いリンクがメールで届きます。入金を運営が確認してから反映します（反映まで時間がかかることがあります）。
        </p>
        <div className="mt-4 flex flex-wrap gap-5">
          <Link href="/plans" className="text-[13px] font-bold text-[#D9381E]">← プランと料金に戻る</Link>
          <Link href="/mypage" className="text-[13px] font-bold text-[#D9381E]">ログインはマイページから →</Link>
        </div>
      </div>
    </main>
  );
}
