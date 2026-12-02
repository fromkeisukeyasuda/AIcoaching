/* 逐語録づくりの進み具合。上に「何％できたか」のバー、その下に、やることの一覧 */
import { useEffect, useState } from "react";

export type Stage = "idle" | "load" | "ready" | "transcribe" | "assign" | "done" | "evaluate" | "evaluated";

type Status = "wait" | "run" | "done" | "error";
interface Task { label: string; note?: string; status: Status }

const ORDER: Stage[] = ["load", "ready", "transcribe", "assign", "done"];

/** 作成の流れ。いまの段階から、各タスクの状態と、全体の％を決める */
function createPlan(stage: Stage, failed: boolean, done: number, total: number, creep: number) {
  const at = ORDER.indexOf(stage);
  const state = (start: number, end: number): Status => (at >= end ? "done" : at >= start ? (failed ? "error" : "run") : "wait");
  const tasks: Task[] = [
    { label: "音声を読み込む", status: state(0, 1) },
    { label: "音声を、文字にする", note: stage === "ready" ? "「逐語録を、作成する」を押すと、始まります" : total > 0 && at >= 2 ? `${done} / ${total}` : undefined, status: state(2, 3) },
    { label: "CL・CCを、振り分ける", note: "相談者とキャリアコンサルタント", status: state(3, 4) },
    { label: "逐語録を、まとめる", status: at >= 4 ? "done" : "wait" },
  ];
  let percent = 0;
  if (stage === "load") percent = 4;
  else if (stage === "ready") percent = 10;
  else if (stage === "transcribe") percent = 10 + Math.round(75 * Math.min(total ? (done + 0.9 * creep) / total : 0, 0.999));
  else if (stage === "assign") percent = 85 + Math.round(12 * creep);
  else if (stage === "done") percent = 100;
  return { tasks, percent };
}

function evaluatePlan(stage: Stage, failed: boolean, creep: number) {
  const evaluating = stage === "evaluate";
  const tasks: Task[] = [
    { label: "逐語録を、確認する", status: "done" },
    { label: "AIが、評価する", note: "10〜30秒ほど", status: evaluating ? (failed ? "error" : "run") : "done" },
    { label: "結果を、表示する", status: evaluating ? "wait" : "done" },
  ];
  return { tasks, percent: evaluating ? 15 + Math.round(75 * creep) : 100 };
}

export default function TranscriptProgress({ stage, failed, done, total }: { stage: Stage; failed: boolean; done: number; total: number }) {
  // 返事を待つ間も、止まって見えないように、少しずつ進める（返事が来たら、本当の値に合わせる）。0〜1
  const [creep, setCreep] = useState(0);
  useEffect(() => {
    setCreep(0);
    if (failed || (stage !== "transcribe" && stage !== "assign" && stage !== "evaluate")) return;
    const t0 = Date.now();
    const id = setInterval(() => setCreep(1 - Math.exp(-(Date.now() - t0) / (stage === "assign" ? 8000 : stage === "evaluate" ? 12000 : 25000))), 400);
    return () => clearInterval(id);
  }, [stage, done, failed]);
  if (stage === "idle") return null;
  const isEval = stage === "evaluate" || stage === "evaluated";
  const { tasks, percent } = isEval ? evaluatePlan(stage, failed, creep) : createPlan(stage, failed, done, total, creep);
  const finished = percent === 100 && !failed;
  const title = failed ? "うまく進みませんでした" : finished ? (isEval ? "評価が、できました" : "逐語録が、できました") : stage === "ready" ? "音声を、読み込みました。次は、作成ボタンを押してください" : isEval ? "評価しています" : "つくっています";

  return (
    <section className="glass mt-4 rounded-2xl p-5" aria-label="進み具合">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-bold">{title}</h2>
        <span className="tnum text-2xl font-extrabold" style={{ color: failed ? "#B42318" : "var(--ink)" }}>{percent}<span className="text-sm">%</span></span>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label="全体の進み具合" className="mt-2 h-3 overflow-hidden rounded-full" style={{ background: "var(--paper)", boxShadow: "inset 0 0 0 1px var(--line)" }}>
        <div className={!failed && !finished && stage !== "ready" ? "tp-bar tp-moving" : "tp-bar"} style={{ width: `${percent}%`, background: failed ? "#D92D20" : finished ? "#12A150" : "var(--c1, #FF5A36)" }} />
      </div>
      <ol className="mt-4 space-y-2.5">
        {tasks.map((t) => (
          <li key={t.label} className="flex items-center gap-3" style={{ opacity: t.status === "wait" ? 0.45 : 1 }}>
            <Mark status={t.status} />
            <span className="min-w-0 flex-1 text-sm" style={{ fontWeight: t.status === "run" ? 800 : 600 }}>
              {t.label}
              {t.note && <span className="ml-2 text-xs font-normal text-white/60">{t.note}</span>}
            </span>
            <span className="shrink-0 text-xs font-bold text-white/60">{t.status === "done" ? "完了" : t.status === "run" ? "実行中" : t.status === "error" ? "止まりました" : "待ち"}</span>
          </li>
        ))}
      </ol>
      <style>{`
        .tp-bar{height:100%;border-radius:999px;transition:width .5s ease,background .3s}
        .tp-moving{background-image:linear-gradient(110deg,rgba(255,255,255,0) 30%,rgba(255,255,255,.45) 50%,rgba(255,255,255,0) 70%);background-size:200% 100%;background-blend-mode:overlay;animation:tpSlide 1.4s linear infinite}
        @keyframes tpSlide{from{background-position:200% 0}to{background-position:-200% 0}}
        @media (prefers-reduced-motion:reduce){.tp-moving{animation:none}}
      `}</style>
    </section>
  );
}

function Mark({ status }: { status: Status }) {
  const base = { width: 22, height: 22, borderRadius: 999, flexShrink: 0, display: "grid", placeItems: "center", fontSize: 12, fontWeight: 900 } as const;
  if (status === "done") return <span aria-hidden style={{ ...base, background: "#12A150", color: "#fff" }}>✓</span>;
  if (status === "error") return <span aria-hidden style={{ ...base, background: "#D92D20", color: "#fff" }}>!</span>;
  if (status === "run") return <span aria-hidden style={{ ...base, border: "3px solid var(--line)", borderTopColor: "var(--ink)", animation: "tpSpin .9s linear infinite" }}><style>{`@keyframes tpSpin{to{transform:rotate(360deg)}}`}</style></span>;
  return <span aria-hidden style={{ ...base, boxShadow: "inset 0 0 0 2px var(--line)" }} />;
}
