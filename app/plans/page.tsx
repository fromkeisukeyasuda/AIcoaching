import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "プランと料金 | RoleMate" };

const PLANS = [
  {
    name: "Free",
    price: "0円",
    unit: "",
    lines: ["チュートリアル", "会話の練習は、田中さんと24時間に1回", "面接採点・論述評価・逐語録作成は、各1回（お試し）"],
  },
  {
    name: "Pro",
    price: "1,980円",
    unit: "／30日",
    lines: ["面接練習（会話）は、24時間に1回", "面接採点・論述評価・逐語録作成は、30日ごとに各4回", "相談者3人と、オリジナルのシナリオ", "30日で終了します（自動更新はありません）"],
  },
  {
    name: "クレジット追加",
    price: "3,000円",
    unit: "／10回分",
    lines: ["Proの方が使えます", "面接採点・論述・逐語録のどれにも使えます", "Proの回数を使い切ると、使われます", "期限は3か月です"],
  },
];

const button = "block w-full rounded-full px-4 py-3 text-center text-[14px] font-bold";

export default function PlansPage() {
  const actions = [
    <Link key="free" href="/session" className={button} style={{ border: "1px solid rgba(27,26,31,0.24)", color: "#1B1A1F" }}>無料で練習する</Link>,
    <Link key="pro" href="/billing?item=pro" className={button} style={{ background: "#FF5A36", color: "#FFFFFF" }}>Proに申し込む</Link>,
    <Link key="ticket" href="/billing?item=ticket" className={button} style={{ background: "#FF5A36", color: "#FFFFFF" }}>クレジットを購入する</Link>,
  ];

  return (
    <main className="screen-minh" style={{ paddingBottom: 64 }}>
      <div className="mx-auto max-w-[1000px] px-5 pt-10">
        <h1 className="text-[30px] font-extrabold tracking-tight text-[#1B1A1F]">プランと料金</h1>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {PLANS.map((p, i) => (
            <section key={p.name} className="flex flex-col rounded-3xl bg-[#FFFFFF] p-6" style={{ border: p.name === "Pro" ? "2px solid #FF5A36" : "1px solid rgba(27,26,31,0.12)" }}>
              <h2 className="text-[16px] font-extrabold text-[#1B1A1F]">{p.name}</h2>
              <p className="mt-2 text-[32px] font-extrabold leading-none text-[#1B1A1F]">
                {p.price}<span className="ml-1 text-[13px] font-bold text-[#6B6872]">{p.unit}</span>
              </p>
              <ul className="mt-5 mb-6 flex flex-col gap-2 text-[13px] leading-relaxed text-[#45424C]">
                {p.lines.map((l) => <li key={l}>・{l}</li>)}
              </ul>
              <div className="mt-auto">{actions[i]}</div>
            </section>
          ))}
        </div>
        <p className="mt-5 text-[12px] leading-relaxed text-[#6B6872]">お支払いはPayPayです。申し込むと、支払いリンクがメールで届きます。価格は税込です。</p>
      </div>
    </main>
  );
}
