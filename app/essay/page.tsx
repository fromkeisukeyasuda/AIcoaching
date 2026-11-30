"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { essayProblems, getEssayProblem } from "@/lib/essay/problems";
import { readEssayHistory } from "@/lib/essay/storage";
import type { EssayAttempt } from "@/lib/essay/types";

export default function EssayPage() {
  const [history, setHistory] = useState<EssayAttempt[]>([]);
  useEffect(() => {
    const refresh = () => setHistory(readEssayHistory());
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, []);

  return (
    <main className="screen-minh px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="mx-auto max-w-[860px]">
        <h1 className="text-grad text-3xl font-extrabold">論述問題</h1>
        <p className="mt-3 text-sm leading-7 text-white/75">逐語記録を読み、字数以内で答えます。AIの採点と添削で、根拠の示し方を、振り返りましょう。</p>
        <p className="mt-2 text-xs leading-6 text-white/55">全3題の、オリジナル練習問題です。実際の過去問ではありません。採点1回で、論述評価を1回使います。Freeは、お試しの1回だけ。Proは、ひと月4回です。</p>
        <section className="mt-7 space-y-3" aria-label="問題一覧">
          {essayProblems.map((problem) => <Link key={problem.id} href={`/essay/${problem.id}`} className="glass block rounded-2xl p-5 transition hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-300">
            <p className="text-xs font-bold text-[#D9381E]">{problem.level}　・　{problem.questions.length}問　・　{problem.questions.reduce((sum, q) => sum + q.points, 0)}点</p>
            <h2 className="mt-2 text-lg font-bold">{problem.title}</h2>
            <p className="mt-2 text-sm leading-7 text-white/70">{problem.summary}</p>
            <p className="mt-3 text-sm font-bold text-[#D9381E]">問題を、開く →</p>
          </Link>)}
        </section>
        <section className="mt-10">
          <h2 className="text-xl font-bold">これまでの論述練習</h2>
          <p className="mt-2 text-xs leading-6 text-white/55">このブラウザに、最新50件を保存します。ブラウザのデータを消すと、記録も消えます。</p>
          {!history.length ? <p className="mt-4 text-sm text-white/65">採点した結果が、ここに並びます。</p> : <ul className="mt-4 space-y-3">{history.map((attempt) => {
            const problem = getEssayProblem(attempt.problemId)!;
            return <li key={attempt.id}><Link href={`/essay/${problem.id}?attempt=${encodeURIComponent(attempt.id)}`} className="glass flex items-center justify-between gap-3 rounded-xl p-4 transition hover:bg-white/10">
              <span className="min-w-0"><span className="block text-xs text-white/55">{new Date(attempt.createdAt).toLocaleString("ja-JP")}</span><span className="mt-1 block text-sm font-bold">{problem.title}</span></span>
              <span className="shrink-0 font-bold text-[#D9381E]">{attempt.result.questions.reduce((sum, q) => sum + q.score, 0)} / {problem.questions.reduce((sum, q) => sum + q.points, 0)}点</span>
            </Link></li>;
          })}</ul>}
        </section>
      </div>
    </main>
  );
}
