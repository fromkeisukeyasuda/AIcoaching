"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { essayProblemsFor, getEssayProblem } from "@/lib/essay/problems";
import { getSettings, saveSettings, EXAM_BODY_OPTIONS, examBodyLabel, type ExamBody } from "@/lib/settings";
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
        <div className="mt-5" role="radiogroup" aria-label="受験する団体" style={{ display: "inline-flex", padding: 3, borderRadius: 999, background: "var(--card)", boxShadow: "inset 0 0 0 1px var(--line)" }}>
          {EXAM_BODY_OPTIONS.map((option) => <button key={option.value} type="button" role="radio" aria-checked={examBody === option.value} onClick={() => { setExamBody(option.value); saveSettings({ examBody: option.value }); }} style={{ border: "none", cursor: "pointer", borderRadius: 999, padding: "6px 14px", minHeight: 44, fontSize: 12.5, fontWeight: 800, fontFamily: "inherit", background: examBody === option.value ? "var(--ink)" : "transparent", color: examBody === option.value ? "var(--paper)" : "var(--ink2)" }}>{option.label}</button>)}
        </div>
        <p className="mt-3 text-sm leading-7 text-white/75">{examBodyLabel(examBody)}の本番と同じ形式で、練習します。{examBody === "council" ? "事例記録を読み、4問に答えます。" : "逐語記録の後半Ａ・Ｂを読み比べ、3問に答えます。"}AIの採点と添削で、根拠の示し方を、振り返りましょう。</p>
        <p className="mt-2 text-xs leading-6 text-white/55">基礎・標準・応用に、3題ずつのオリジナル練習問題です。実際の過去問ではありません。解答欄は、1行40字を目安にしています。採点1回で、論述評価を1回使います。Freeは、お試しの1回だけ。Proは、ひと月4回です。</p>
        {/* 難度ごとに1段。その難度の問題を、横に並べる（スマホは縦） */}
        <div className="mt-7 space-y-7" aria-label="問題一覧">
          {LEVELS.map((level) => {
            const list = essayProblemsFor(examBody).filter((problem) => problem.level === level);
            if (!list.length) return null;
            return <section key={level} aria-label={level}>
              <h2 className="flex items-baseline gap-3 text-lg font-extrabold">{level}<span className="text-xs font-bold text-white/55">{LEVEL_NOTE[level]}</span></h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {list.map((problem) => <Link key={problem.id} href={`/essay/${problem.id}`} className="glass flex flex-col rounded-2xl p-4 transition hover:-translate-y-0.5 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-pink-300">
                  <p className="text-[11px] font-bold text-[#D9381E]">{problem.examBody === "council" ? 4 : 3}問　・　50点　・　50分</p>
                  <h3 className="mt-1.5 text-[15px] font-bold leading-snug">{problem.title}</h3>
                  <p className="mt-2 flex-1 text-[13px] leading-6 text-white/70">{problem.summary}</p>
                  <p className="mt-3 text-sm font-bold text-[#D9381E]">問題を、開く →</p>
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
