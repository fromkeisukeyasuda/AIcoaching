import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "プランと料金 | RoleMate" };

/* note の販売ページの URL。入れると、ボタンが「noteで申し込む」になる（空の間は「準備中」） */
const NOTE_PRO_URL: string = "";
const NOTE_TICKET_URL: string = "";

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
    unit: "／月",
    lines: ["面接練習は、会話と採点のセットで4回", "論述評価と逐語録作成も、各4回", "相談者3人と、オリジナルのシナリオ", "回数は、30日ごとに戻ります"],
  },
  {
    name: "クレジット追加",
    price: "3,000円",
    unit: "／10回分",
    lines: ["Proの方が使えます", "面接・論述・逐語録のどれにも使えます", "Proの回数を使い切ると、使われます", "期限は3か月です"],
  },
];

const button = "block w-full rounded-full px-4 py-3 text-center text-[14px] font-bold";

function NoteButton({ url, label }: { url: string; label: string }) {
  return url
    ? <a href={url} target="_blank" rel="noopener noreferrer" className={button} style={{ background: "#FF5A36", color: "#FFFFFF" }}>{label}</a>
    : <span aria-disabled="true" className={button} style={{ background: "rgba(27,26,31,0.08)", color: "#6B6872" }}>noteの販売ページは準備中</span>;
}

export default function PlansPage() {
  const actions = [
    <Link key="free" href="/session" className={button} style={{ border: "1px solid rgba(27,26,31,0.24)", color: "#1B1A1F" }}>無料で練習する</Link>,
    <div key="pro" className="flex flex-col gap-2">
      <NoteButton url={NOTE_PRO_URL} label="noteで申し込む" />
      <Link href="/mypage" className="text-center text-[12.5px] font-bold text-[#D9381E]">会員の方は、合言葉を入力 →</Link>
    </div>,
    <div key="ticket" className="flex flex-col gap-2">
      <NoteButton url={NOTE_TICKET_URL} label="noteで購入する" />
      <Link href="/mypage" className="text-center text-[12.5px] font-bold text-[#D9381E]">購入した方は、キーを入力 →</Link>
    </div>,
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
        <p className="mt-5 text-[12px] leading-relaxed text-[#6B6872]">お支払いは note で行います。価格は税込です。</p>
      </div>
    </main>
  );
}
