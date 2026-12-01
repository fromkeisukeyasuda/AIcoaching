import type { EssayProblem, JcdaLine } from "@/lib/essay/types";

const cell = "p-4 sm:p-6";

export default function EssayProblemDocument({ problem }: { problem: EssayProblem }) {
  if (problem.examBody === "council") return (
    <section className="mt-7" aria-label="事例記録">
      <h2 className="text-center text-lg font-bold">【事例記録】</h2>
      <p className="mt-2 text-xs leading-6 text-white/70">＊キャリアコンサルタントが今後の研鑽に生かすための、作成途中の事例記録</p>
      <div className="mt-3 divide-y divide-white/30 border border-white/30 text-sm leading-8 text-white/90">
        <div className={cell}><h3 className="font-bold">相談者情報</h3><p>{problem.client.profile}</p><p>略歴：{problem.client.background}</p><p>家族構成：{problem.client.family}</p></div>
        <div className={cell}><h3 className="font-bold">面接日時</h3><p>{problem.interview}</p></div>
        <div className={cell}><h3 className="font-bold">相談の概要</h3><p className="py-5 text-center">【略Ａ】</p></div>
        <div className={cell}>
          <h3 className="font-bold">相談者の話した内容</h3>
          <p className="text-xs text-white/65">カッコ内はキャリアコンサルタントの発言</p>
          <div className="mt-3 space-y-4 break-words">
            {problem.paragraphs.map((paragraph, index) => <p key={index} className={paragraph.kind === "cl" ? "indent-[1em]" : ""}>
              {paragraph.kind === "cl" ? paragraph.text : <><span className={paragraph.underline ? "underline decoration-1 underline-offset-4" : ""}>（{paragraph.text}）</span>{paragraph.underline && "【下線Ｂ】"}</>}
            </p>)}
            <p>（以下略）</p>
          </div>
        </div>
        <div className={cell}><h3 className="font-bold">所感（キャリアコンサルタントの見立てと今後の方針）</h3><p>{problem.impression}</p><p>（以下略）</p></div>
      </div>
    </section>
  );

  return (
    <section className="mt-7 space-y-4" aria-label="逐語記録">
      <h2 className="text-lg font-bold">逐語記録</h2>
      <p className="text-xs leading-6 text-white/70">【後半Ａ】、【後半Ｂ】は、同じ相談者（CL）、同じ主訴の下で行われたケースである</p>
      <div className="space-y-2 border border-white/30 p-4 text-sm leading-7 sm:p-6">
        {problem.clientInfo.map((line) => <p key={line}>{line}</p>)}<p>{problem.counselorInfo}</p>
      </div>
      <Transcript title="【事例の前半（共通部分）】" lines={problem.common} />
      <Transcript title="【後半Ａ】" lines={problem.laterA} omitted />
      <Transcript title="【後半Ｂ】" lines={problem.laterB} omitted />
    </section>
  );
}

function Transcript({ title, lines, omitted = false }: { title: string; lines: JcdaLine[]; omitted?: boolean }) {
  return <div className="border border-white/30 p-4 sm:p-6">
    <h3 className="font-bold">{title}</h3>
    <div className="mt-4 space-y-4 text-sm leading-8">
      {lines.map((line) => <p key={`${line.speaker}${line.no}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-1"><strong>{line.speaker}{line.no}：</strong><span className="break-words">{line.text}</span></p>)}
      {omitted && <p>（後略）</p>}
    </div>
  </div>;
}
