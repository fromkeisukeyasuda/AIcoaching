import type { EssayAttempt, EssayProblem } from "@/lib/essay/types";

export default function EssayResultView({ attempt, problem }: { attempt: EssayAttempt; problem: EssayProblem }) {
  const total = attempt.result.questions.reduce((sum, q) => sum + q.score, 0);
  const max = problem.questions.reduce((sum, q) => sum + q.points, 0);
  return (
    <section aria-label="採点結果" className="mt-6 space-y-4">
      <div className="glass rounded-2xl p-5 sm:p-7">
        <h2 className="text-lg font-bold">採点結果</h2>
        <p className="mt-3 text-4xl font-extrabold text-[#D9381E]">{total}<span className="ml-2 text-base text-white/60">/ {max}点</span></p>
        <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-white/85">{attempt.result.overallComment}</p>
        <p className="mt-3 text-xs leading-6 text-white/55">AIによる、学習用の参考評価です。公式の採点や、合否の判定ではありません。</p>
      </div>
      {problem.questions.map((q) => {
        const feedback = attempt.result.questions.find((row) => row.id === q.id)!;
        return (
          <article key={q.id} className="glass rounded-2xl p-5 sm:p-7">
            <h3 className="font-bold">{q.label}　<span className="text-[#D9381E]">{feedback.score} / {q.points}点</span></h3>
            {q.group && <p className="mt-2 text-sm leading-7 text-white/80">{q.group.prompt}</p>}
            <p className="mt-2 text-sm leading-7 text-white/80">{q.prompt}</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div><h4 className="text-sm font-bold text-white/65">あなたの答案</h4><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{attempt.answers[q.id]}</p></div>
              <div className="rounded-xl bg-[#FF5A36]/10 p-4"><h4 className="text-sm font-bold text-[#D9381E]">添削</h4><p className="mt-2 whitespace-pre-wrap break-words text-sm leading-7">{feedback.correctedAnswer}</p></div>
            </div>
            <div className="mt-5 space-y-3 text-sm leading-7">
              <Feedback label="良い点" items={feedback.goodPoints} />
              <Feedback label="見直したい点" items={feedback.problems} />
            </div>
            <details className="mt-5 border-t border-white/10 pt-3">
              <summary className="cursor-pointer py-2 text-sm font-bold text-[#D9381E]">模範解答を、見る</summary>
              <p className="mt-2 text-sm leading-7 text-white/85">{q.modelAnswer}</p>
              <p className="mt-2 text-xs text-white/55">解答の一例です。ほかの表現でも、観点を満たせば評価されます。</p>
            </details>
            <h4 className="mt-4 text-sm font-bold">採点の観点</h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-7 text-white/75">{q.rubric.map((item) => <li key={item}>{item}</li>)}</ul>
          </article>
        );
      })}
    </section>
  );
}

function Feedback({ label, items }: { label: string; items: string[] }) {
  return <div><h4 className="font-bold">{label}</h4>{items.length ? <ul className="list-disc pl-5 text-white/80">{items.map((item, i) => <li key={i}>{item}</li>)}</ul> : <p className="text-white/55">特に、ありません。</p>}</div>;
}
