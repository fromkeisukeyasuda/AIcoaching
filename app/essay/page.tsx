"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { essayProblemsFor, getEssayProblem } from "@/lib/essay/problems";
import { getSettings, examBodyLabel, type ExamBody } from "@/lib/settings";
import { readEssayHistory } from "@/lib/essay/storage";
import type { EssayAttempt } from "@/lib/essay/types";

const LEVELS = ["基礎", "標準", "応用"] as const;
const LEVEL_NOTE: Record<(typeof LEVELS)[number], string> = {
  基礎: "主訴と問題を、分けて書く練習",
  標準: "いくつかの言動から、根拠を拾う",
  応用: "思い込みと環境が、絡みあう",
};

export default function EssayPage() {
  const [history, setHistory] = useState<EssayAttempt[]>([]);
  const [examBody, setExamBody] = useState<ExamBody>("council");
  useEffect(() => {
    const refresh = () => { setHistory(readEssayHistory()); setExamBody(getSettings().examBody); };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("pageshow", refresh);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); };
  }, []);

  return (
    <main className="screen-minh px-4 pb-12 pt-6 sm:px-8 sm:pt-10">
      <div className="mx-auto max-w-[1040px]">
        <h1 className="text-grad text-3xl font-extrabold">論述練習</h1>
        <p className="mt-3 text-sm leading-7 text-white/75">{examBodyLabel(examBody)}の形式で練習します（{examBody === "council" ? "事例記録を読み、4問・50分" : "逐語記録A・Bを読み比べ、3問・50分"}）。団体は<Link href="/" className="font-bold underline">ホーム</Link>か<Link href="/mypage" className="font-bold underline">マイページ</Link>で切り替えます。</p>
        <p className="mt-1.5 text-xs leading-6 text-white/50">オリジナル問題です。採点1回で、論述評価を1回使います（Freeは1回、Proは月4回）。</p>
        {/* 難度ごとに1段。その難度の問題を、横に並べる（スマホは縦） */}
        <div className="mt-7 space-y-7" aria-label="問題一覧">
          {LEVELS.map((level) => {
            const list = essayProblemsFor(examBody).filter((problem) => problem.level === level);
            if (!list.length) return null;
            return <section key={level} aria-label={level}>
              <h2 className="flex items-baseline gap-3 text-lg font-extrabold">{level}<span className="text-xs font-bold text-white/55">{LEVEL_NOTE[level]}</span></h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {list.map((problem) => <Link key={problem.id} href={`/essay/${problem.id}`} className="glass group flex flex-col rounded-2xl p-4 transition hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-300">
                  <h3 className="flex items-start justify-between gap-2 text-[15px] font-bold leading-snug">{problem.title}<span aria-hidden className="shrink-0 text-[#D9381E] transition group-hover:translate-x-0.5">→</span></h3>
                  <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-6 text-white/60">{problem.summary}</p>
                </Link>)}
              </div>
            </section>;
          })}
        </div>
        <section className="mt-10">
          <h2 className="text-xl font-bold">これまでの論述練習</h2>
          <p className="mt-2 text-xs leading-6 text-white/55">このブラウザに、最新50件を保存します。ブラウザのデータを消すと、記録も消えます。</p>
          {!history.length ? <p className="mt-4 text-sm text-white/65">採点した結果が、ここに並びます。</p> : <ul className="mt-4 space-y-3">{history.map((attempt) => {
            const problem = getEssayProblem(attempt.problemId)!;
            return <li key={attempt.id}><Link href={`/essay/${problem.id}?attempt=${encodeURIComponent(attempt.id)}`} className="glass flex items-center justify-between gap-3 rounded-xl p-4 transition hover:bg-white/10">
              <span className="min-w-0"><span className="block text-xs text-white/55">{examBodyLabel(problem.examBody)}　・　{new Date(attempt.createdAt).toLocaleString("ja-JP")}</span><span className="mt-1 block text-sm font-bold">{problem.title}</span></span>
              <span className="shrink-0 font-bold text-[#D9381E]">{attempt.result.questions.reduce((sum, q) => sum + q.score, 0)} / {problem.questions.reduce((sum, q) => sum + q.points, 0)}点</span>
            </Link></li>;
          })}</ul>}
        </section>
      </div>
    </main>
  );
}
