import { examBodyLabel } from "@/lib/settings";
import type { TranscriptJob } from "@/lib/transcript/helpers";

export default function TranscriptResultView({ job }: { job: TranscriptJob }) {
  const result = job.result;
  if (!result) return null;
  const reference = (no: number) => `${no} ${job.lines.find((l) => l.no === no)?.speaker ?? ""}`;
  return <section aria-label="評価結果" className="mt-6 space-y-4">
    <div className="glass rounded-2xl p-5 sm:p-7">
      <h2 className="text-lg font-bold">評価結果　<span className="text-sm text-white/65">{examBodyLabel(job.examBody ?? "council")}</span></h2>
      <p className="mt-3 text-4xl font-extrabold text-[#D9381E]">{result.overallScore}<span className="ml-2 text-base text-white/60">/ 100点</span></p>
      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-white/85">{result.summary}</p>
      <p className="mt-3 text-xs leading-6 text-white/55">AIによる、学習用の参考評価です。公式の採点や、合否の判定ではありません。</p>
    </div>
    {result.scores.map((s) => <article key={s.category} className="glass rounded-2xl p-5 sm:p-7"><h3 className="font-bold">{s.category}　<span className="text-[#D9381E]">{s.score} / 10点</span></h3><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/85">{s.feedback}</p></article>)}
    <div className="glass grid gap-6 rounded-2xl p-5 sm:grid-cols-2 sm:p-7">{(["strengths", "improvements"] as const).map((key) => <div key={key}><h3 className="font-bold">{key === "strengths" ? "良い点" : "見直したい点"}</h3><ul className="mt-3 space-y-3 text-sm leading-7 text-white/85">{result[key].map((p, i) => <li key={i}><a href={`#line-${p.no}`} className="font-bold text-[#D9381E] underline">{reference(p.no)}</a>　{p.feedback}</li>)}</ul></div>)}</div>
    <div className="glass rounded-2xl p-5 sm:p-7"><h3 className="font-bold">別の応答例</h3><div className="mt-4 space-y-5">{result.alternatives.map((a) => <article key={a.no} className="rounded-xl bg-[#FF5A36]/10 p-4"><a href={`#line-${a.no}`} className="text-sm font-bold text-[#D9381E] underline">{a.no} CC</a><p className="mt-2 text-sm leading-7 text-white/65">{job.lines.find((l) => l.no === a.no)?.text}</p><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{a.text}</p><p className="mt-2 text-xs leading-6 text-white/65">{a.reason}</p></article>)}</div></div>
  </section>;
}
