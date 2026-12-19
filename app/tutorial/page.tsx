"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SessionRecord } from "@/types";
import { getTutorial, saveTutorial, TutorialStep, LESSONS } from "@/lib/tutorial";
import { saveSettings } from "@/lib/settings";

/* チュートリアル: はじめに → 面接の画面で3つの操作（入力・ヒント・終了） → 評価結果の見方 */

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="screen-minh px-5 pb-10 pt-4 sm:px-8 sm:pt-8">
      <div className="mx-auto w-full max-w-[640px]">
        <div className="text-[12px] font-bold text-white/55">チュートリアル</div>
        <div className="mt-4">{children}</div>
      </div>
    </main>
  );
}

const Primary = ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} className="mt-6 w-full rounded-full bg-white px-6 py-3.5 text-[15px] font-bold text-black hover:bg-white/90">{children}</button>
);

const NumberedList = ({ items }: { items: string[] }) => (
  <ol className="mt-5 space-y-2 text-[13.5px] text-white/80">
    {items.map((t, i) => (
      <li key={t} className="flex items-center gap-3 rounded-xl bg-white/[0.05] px-4 py-3">
        <span className="tnum flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-white/15 text-[12px] font-bold">{i + 1}</span>{t}
      </li>
    ))}
  </ol>
);

export default function TutorialPage() {
  const router = useRouter();
  const [step, setStep] = useState<TutorialStep | null>(null);

  useEffect(() => {
    // /tutorial?restart=1 で開くと、終えた人も、最初から見直せる
    if (new URLSearchParams(window.location.search).get("restart")) {
      saveTutorial({ step: "welcome", mission: 0, session: undefined });
      try { sessionStorage.removeItem("sessionInProgress"); } catch { /* noop */ }
      window.history.replaceState(null, "", "/tutorial");
    }
    const s = getTutorial().step;
    if (s === "done") router.replace("/");
    else setStep(s);
  }, [router]);

  if (step === null || step === "done") return null;

  if (step !== "result") {
    return (
      <Shell>
        <h1 className="text-grad text-[28px] font-extrabold leading-tight tracking-tight">はじめての面接を、一緒に</h1>
        <p className="mt-3 text-[14px] leading-[1.9] text-white/75">
          会社員の佐藤 美咲さんと面接しながら、3つの操作を覚えます。実際の画面の上に、案内が出ます。
        </p>
        <NumberedList items={LESSONS.map((l) => l.title)} />
        <p className="mt-3 text-[12.5px] leading-[1.8] text-white/55">終わると、評価結果の見方を案内します。</p>
        <Primary onClick={() => { saveTutorial({ step: "practice" }); router.push("/session?tutorial=1"); }}>はじめる</Primary>
      </Shell>
    );
  }

  return <ResultStep onFinish={() => { saveTutorial({ step: "done" }); router.push("/"); }} />;
}

/* ── 結果 ── */
function ResultStep({ onFinish }: { onFinish: () => void }) {
  const [records, setRecords] = useState<SessionRecord[] | null>(null);
  useEffect(() => {
    try { setRecords(JSON.parse(localStorage.getItem("sessionHistory") ?? "[]")); } catch { setRecords([]); }
  }, []);
  if (records === null) return null;
  const latest = records[0];

  return (
    <Shell>
      <h1 className="text-grad text-[26px] font-extrabold leading-tight tracking-tight">評価結果の見方</h1>
      <p className="mt-2 text-[14px] leading-[1.9] text-white/75">面接が終わると、AIが採点します。今回の結果はこちらです。</p>
      {latest && (
        <div className="glass mt-5 rounded-2xl p-5">
          <p className="text-[11px] font-bold text-white/45">総合点（合格の目安は60点）</p>
          <p className="tnum text-4xl font-extrabold text-white">{latest.evaluation.overallScore}<span className="ml-1 text-sm font-medium text-white/45">/ 100点</span></p>
          <ul className="mt-4 space-y-1.5">
            {latest.evaluation.scores.map((s) => (
              <li key={s.category} className="flex justify-between text-[13.5px] font-bold text-white/80"><span>{s.category}</span><span className="tnum">{s.score} / {s.maxScore || 10}</span></li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 text-[13px] leading-[1.9] text-white/70">詳しい画面では、総評と、次の面接へのアドバイスが読めます。結果は、メニューの「評価結果」からいつでも見返せます。</p>
      {latest && (
        <Link href={`/history?open=${encodeURIComponent(latest.id)}`} onClick={() => { saveTutorial({ step: "done" }); saveSettings({ historyView: "basic" }); }} /* チュートリアルのあとは、Free */ className="mt-4 block rounded-xl bg-white/10 py-3 text-center text-[13.5px] font-semibold text-white/85 hover:bg-white/15">
          詳しい評価を見る
        </Link>
      )}
      <Primary onClick={onFinish}>ホームへ</Primary>
    </Shell>
  );
}
