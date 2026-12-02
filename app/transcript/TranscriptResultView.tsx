import { examBodyLabel } from "@/lib/settings";
import { speakerLabels, type TranscriptJob } from "@/lib/transcript/helpers";

/** 文章の中の行の言及を、「CC7」の形にそろえて、色をつける（CCは緑、CLはオレンジ）。
    古い結果の「7 CC」（行番号 + 話者）も、話者ごとの番号に直す */
function makeRich(labels: string[], lines: { no: number; speaker: string }[]) {
  return (text: string) => text.split(/(\d+ ?(?:CC|CL)|(?:CC|CL)\d+)/).map((part, i) => {
    const old = /^(\d+) ?(CC|CL)$/.exec(part);
    let label = part;
    if (old) {
      const idx = lines.findIndex((l) => l.no === Number(old[1]));
      label = idx >= 0 && lines[idx].speaker === old[2] ? labels[idx] : part;
    }
    if (/^CC\d+$/.test(label)) return <b key={i} className="text-emerald-700">{label}</b>;
    if (/^CL\d+$/.test(label)) return <b key={i} className="text-[#D9381E]">{label}</b>;
    return part;
  });
}

export default function TranscriptResultView({ job }: { job: TranscriptJob }) {
  const result = job.result;
  if (!result) return null;
  const labels = speakerLabels(job.lines);
  const rich = makeRich(labels, job.lines);
  const speakerOf = (no: number) => job.lines.find((l) => l.no === no)?.speaker ?? "";
  const reference = (no: number) => labels[job.lines.findIndex((l) => l.no === no)] ?? "";
  const refColor = (no: number) => (speakerOf(no) === "CC" ? "text-emerald-700" : "text-[#D9381E]");
  return <section aria-label="評価結果" className="mt-6 space-y-4">
    <div className="glass rounded-2xl p-5 sm:p-7">
      <h2 className="text-lg font-bold">評価結果　<span className="text-sm text-white/65">{examBodyLabel(job.examBody ?? "council")}</span></h2>
      <p className="mt-3 text-4xl font-extrabold text-[#D9381E]">{result.overallScore}<span className="ml-2 text-base text-white/60">/ 100点</span></p>
      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-white/85">{rich(result.summary)}</p>
      <p className="mt-3 text-xs leading-6 text-white/55">AIによる、学習用の参考評価です。公式の採点や、合否の判定ではありません。</p>
    </div>
    {result.scores.map((s) => <article key={s.category} className="glass rounded-2xl p-5 sm:p-7"><h3 className="font-bold">{s.category}　<span className="text-[#D9381E]">{s.score} / 10点</span></h3><p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-white/85">{rich(s.feedback)}</p></article>)}
    <div className="glass grid gap-6 rounded-2xl p-5 sm:grid-cols-2 sm:p-7">{(["strengths", "improvements"] as const).map((key) => <div key={key}><h3 className="font-bold">{key === "strengths" ? "良い点" : "見直したい点"}</h3><ul className="mt-3 space-y-3 text-sm leading-7 text-white/85">{result[key].map((p, i) => <li key={i}><a href={`#line-${p.no}`} className={`font-bold underline ${refColor(p.no)}`}>{reference(p.no)}</a>　{rich(p.feedback)}</li>)}</ul></div>)}</div>
    <div className="glass rounded-2xl p-5 sm:p-7"><h3 className="font-bold">別の応答例</h3><div className="mt-4 space-y-5">{result.alternatives.map((a) => <article key={a.no} className="rounded-xl border border-[#EBDDB0] bg-[#FFF4D6] p-4"><a href={`#line-${a.no}`} className="text-sm font-bold text-emerald-700 underline">{reference(a.no)}</a>
      <div className="mt-2 rounded-lg bg-[#FFFFFF]/75 px-3 py-2"><p className="text-[11px] font-bold text-white/55">もともとの言い方</p><p className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-7 text-white/65">{job.lines.find((l) => l.no === a.no)?.text}</p></div>
      <div className="mt-2 rounded-lg border-l-4 border-emerald-600 bg-[#FFFBEF] px-3 py-2"><p className="text-[11px] font-bold text-emerald-700">応答例</p><p className="mt-0.5 whitespace-pre-wrap break-words text-sm font-medium leading-7">{a.text}</p></div>
      <p className="mt-2 text-xs leading-6 text-white/65">{rich(a.reason)}</p></article>)}</div></div>
  </section>;
}
