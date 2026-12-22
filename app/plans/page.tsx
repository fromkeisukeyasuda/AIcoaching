import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "プランと料金 | RoleMate" };

/* Free と Pro を同じ行で比べる表。下に、追加クレジット */
const ROWS: [label: string, free: string, pro: string][] = [
  ["チュートリアル", "○", "○"],
  ["面接練習", "1回／1日\n（田中さんのみ）", "4回＋1回／1日\n（全相談者）"],
  ["論述評価", "1回", "4回"],
  ["逐語録作成", "1回", "4回"],
  ["面接評価", "1回", "4回"],
];

const button = "block w-full rounded-full px-2 py-3 text-center text-[13px] font-bold";
const cell = "whitespace-pre-line px-2 py-3.5 text-center align-middle text-[14px] font-bold leading-snug";
const line = "1px solid rgba(27,26,31,0.10)";
const proBg = "rgba(255,90,54,0.07)";

export default function PlansPage() {
  return (
    <main className="screen-minh" style={{ paddingBottom: 64 }}>
      <div className="mx-auto max-w-[680px] px-4 pt-10">
        <h1 className="text-[30px] font-extrabold tracking-tight text-[#1B1A1F]">プランと料金</h1>

        <div className="mt-6 overflow-hidden rounded-3xl bg-[#FFFFFF]" style={{ border: line }}>
          <table className="w-full table-fixed border-collapse text-[#1B1A1F]">
            <thead>
              <tr>
                <th className="w-[30%]"><span className="sr-only">項目</span></th>
                <th scope="col" className="px-2 py-5 text-center align-bottom">
                  <span className="block text-[17px] font-extrabold">Free</span>
                  <span className="mt-1 block text-[24px] font-extrabold">0円</span>
                </th>
                <th scope="col" className="px-2 py-5 text-center align-bottom" style={{ background: proBg }}>
                  <span className="block text-[17px] font-extrabold text-[#D9381E]">Pro</span>
                  <span className="mt-1 block text-[24px] font-extrabold">1,980円</span>
                  <span className="block text-[11px] font-bold text-[#6B6872]">30日分</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([label, free, pro]) => (
                <tr key={label} style={{ borderTop: line }}>
                  <th scope="row" className="whitespace-nowrap py-3.5 pl-3 text-left text-[12px] font-bold text-[#45424C]">{label}</th>
                  <td className={cell}>{free}</td>
                  <td className={cell} style={{ background: proBg }}>{pro}</td>
                </tr>
              ))}
              <tr style={{ borderTop: line }}>
                <th><span className="sr-only">申し込み</span></th>
                <td className="p-2.5"><Link href="/session" className={button} style={{ border: "1px solid rgba(27,26,31,0.24)" }}>無料で練習</Link></td>
                <td className="p-2.5" style={{ background: proBg }}><Link href="/billing?item=pro" className={button} style={{ background: "#FF5A36", color: "#FFFFFF" }}>Proに申し込む</Link></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul className="mt-3 space-y-1 text-[12px] leading-relaxed text-[#6B6872]">
          <li>・Freeの評価と逐語録作成は、最初の1回だけです。</li>
          <li>・Proの「4回」は、30日ごとです。30日で終了します（自動更新はありません）。</li>
        </ul>

        <section className="mt-6 rounded-3xl bg-[#FFFFFF] p-6" style={{ border: line }}>
          <h2 className="text-[16px] font-extrabold text-[#1B1A1F]">クレジット追加（Proの方）</h2>
          <p className="mt-2 text-[28px] font-extrabold leading-none text-[#1B1A1F]">3,000円<span className="ml-1 text-[13px] font-bold text-[#6B6872]">／10回分</span></p>
          <p className="mt-3 text-[13px] leading-relaxed text-[#45424C]">面接評価・論述評価・逐語録作成のどれにも使えます。期限は3か月です。</p>
          <Link href="/billing?item=ticket" className={`${button} mt-4`} style={{ background: "#FF5A36", color: "#FFFFFF" }}>クレジットを購入する</Link>
        </section>
        <p className="mt-5 text-[12px] leading-relaxed text-[#6B6872]">お支払いはPayPayです。申し込むと、支払いリンクがメールで届きます。価格は税込です。</p>
      </div>
    </main>
  );
}
