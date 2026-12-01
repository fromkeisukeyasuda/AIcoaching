"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fetchCredits, remaining } from "@/lib/creditsClient";
import { getUid } from "@/lib/track";
import { getSettings, planOf, examBodyLabel } from "@/lib/settings";
import { normalizeEssayResult } from "@/lib/essay/normalize";
import { draftKey, readEssayDraft, readEssayHistory, saveEssayAttempt, type EssayDraft } from "@/lib/essay/storage";
import { countChars, type EssayAttempt, type EssayProblem } from "@/lib/essay/types";
import EssayResultView from "../EssayResultView";
import EssayProblemDocument from "../EssayProblemDocument";

const buttonClass = "rounded-xl bg-white px-5 py-3 text-sm font-bold text-black transition hover:bg-white/90 disabled:opacity-40";

export default function EssayPractice({ problem }: { problem: EssayProblem }) {
  const [draft, setDraft] = useState<EssayDraft | null>(null);
  const [attempt, setAttempt] = useState<EssayAttempt | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [historic, setHistoric] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const resultHeading = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);

  useEffect(() => {
    setDraft(readEssayDraft(problem.id) ?? { answers: {}, attemptId: crypto.randomUUID(), pending: false });
    const id = new URLSearchParams(window.location.search).get("attempt");
    if (id) {
      const saved = readEssayHistory().find((row) => row.id === id && row.problemId === problem.id);
      if (saved) { setAttempt(saved); setHistoric(true); }
      else setError("この記録は、見つかりませんでした。新しく、練習できます。");
    }
  }, [problem.id]);

  function persist(next: EssayDraft) {
    setDraft(next);
    try {
      localStorage.setItem(draftKey(problem.id), JSON.stringify(next));
      setSaveMessage("下書きを、このブラウザに保存しました。");
    } catch {
      setSaveMessage("下書きを保存できません。再読み込みの前に、答案を控えてください。");
    }
  }

  function changeAnswer(id: string, value: string) {
    if (!draft) return;
    persist({ answers: { ...draft.answers, [id]: value }, attemptId: draft.pending ? crypto.randomUUID() : draft.attemptId, pending: false });
    setError("");
  }

  const invalid = !draft || problem.questions.some((q) => !(draft.answers[q.id] ?? "").trim() || countChars(draft.answers[q.id] ?? "") > q.maxChars);

  async function submit(confirmRetry = false) {
    if (!draft || invalid || submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setError("");
    const snapshot: EssayDraft = { ...draft, pending: true };
    try {
      const credits = await fetchCredits();
      // 残り0なら、まず案内する。通信結果が不明の再送だけは、案内内から再確認できる。
      if (credits && remaining(credits, "essay") === 0 && !(confirmRetry && draft.pending)) {
        dialog.current?.showModal();
        return;
      }
      persist(snapshot);
      const response = await fetch("/api/essay", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ problemId: problem.id, answers: snapshot.answers, attemptId: snapshot.attemptId, uid: getUid(), plan: planOf(getSettings().historyView) }),
      });
      const data = await response.json();
      if (response.status === 402 && data.code === "no_credit") {
        persist({ ...snapshot, pending: false });
        dialog.current?.showModal();
        return;
      }
      if (!response.ok) throw new Error(data.error || "採点ができませんでした。もう一度、お試しください。");
      const result = normalizeEssayResult(data, problem);
      const record: EssayAttempt = { id: snapshot.attemptId, problemId: problem.id, answers: { ...snapshot.answers }, createdAt: new Date().toISOString(), result };
      setAttempt(record);
      setHistoric(false);
      try {
        saveEssayAttempt(record);
        // 成功後に同じ答案を再度採点するときは、新しい試行にする。
        localStorage.setItem(draftKey(problem.id), JSON.stringify({ answers: snapshot.answers, attemptId: crypto.randomUUID(), pending: false }));
        setSaveMessage("結果を、このブラウザに保存しました。");
      } catch { setSaveMessage("結果を保存できません。画面を閉じる前に、結果を控えてください。"); }
      requestAnimationFrame(() => resultHeading.current?.focus());
    } catch (e) {
      setError(e instanceof Error ? e.message : "通信ができませんでした。同じ答案で、もう一度お試しください。");
    } finally { submitting.current = false; setBusy(false); }
  }

  function practiceAgain() {
    setAttempt(null);
    setHistoric(false);
    setError("");
    // 過去の答案を見るだけでは、作成中の下書きを上書きしない。
    if (!historic && attempt) persist({ answers: attempt.answers, attemptId: crypto.randomUUID(), pending: false });
    window.history.replaceState(null, "", `/essay/${problem.id}`);
  }

  return (
    <main className="screen-minh px-4 pb-12 pt-5 sm:px-8 sm:pt-8">
      <div className="mx-auto max-w-[860px]">
        <Link href="/essay" className="inline-block py-3 text-sm text-white/65 hover:text-white">← 論述練習の一覧へ</Link>
        <p className="mt-3 rounded-xl bg-[#FF5A36]/10 px-4 py-3 text-sm font-bold text-[#D9381E]">{examBodyLabel(problem.examBody)}・実技（論述）50分・50点</p>
        <p className="mt-3 text-xs font-bold text-[#D9381E]">{problem.level}　・　オリジナル練習問題</p>
        <h1 className="text-grad mt-2 text-2xl font-extrabold sm:text-3xl">{problem.title}</h1>
        <EssayProblemDocument problem={problem} />

        {attempt ? <>
          <div ref={resultHeading} tabIndex={-1} className="scroll-mt-20 outline-none"><EssayResultView attempt={attempt} problem={problem} /></div>
          <button className={`${buttonClass} mt-6 w-full`} onClick={practiceAgain}>{historic ? "下書きに戻り、練習する" : "答案を見直し、もう一度練習する"}</button>
        </> : <form className="mt-8 space-y-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <h2 className="text-lg font-bold">【設問】</h2>
          <p className="text-xs leading-6 text-white/60">空白・改行・句読点も、1文字として数えます。すべての設問に、字数以内で答えてください。</p>
          {problem.questions.filter((q, index, questions) => !q.group || questions.findIndex((other) => other.group?.id === q.group?.id) === index).map((q) => {
            const fields = q.group ? problem.questions.filter((other) => other.group?.id === q.group?.id) : [q];
            return <section key={q.group?.id ?? q.id} className="glass rounded-2xl p-5 sm:p-7">
              <h3 className="font-bold">{q.group?.label ?? q.label}　<span className="text-sm text-[#D9381E]">（{fields.reduce((sum, field) => sum + field.points, 0)}点{q.group ? "：10点×2" : ""}）</span></h3>
              <p className="mt-3 text-sm leading-7">{q.group?.prompt ?? q.prompt}</p>
              {fields.map((field) => {
                const value = draft?.answers[field.id] ?? "";
                const count = countChars(value);
                const missing = field.keywords?.filter((word) => !value.includes(word)) ?? [];
                return <div key={field.id} className="mt-4">
                  <label htmlFor={field.id} className="block text-sm font-bold">{q.group ? `${field.prompt}（${field.points}点）` : `${field.label}の答案`}</label>
                  <p id={`${field.id}-guide`} className="mt-2 text-xs text-white/65">解答欄の目安: {field.lines}行（{field.maxChars}字以内）</p>
                  {field.keywords && <div id={`${field.id}-keywords`} className="mt-3 border border-white/25 p-3 text-sm leading-7">
                    <p className="font-bold">指定語句</p>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{field.keywords.map((word) => <li key={word} className={value.includes(word) ? "font-bold underline underline-offset-4" : "text-white/45"}>{value.includes(word) ? "✓ " : ""}{word}</li>)}</ul>
                    <p className="mt-2 text-xs text-white/65">下線の代わりに、自動で判定します。</p>
                    <p className="mt-1 text-xs" aria-live="polite">{missing.length ? `使っていない語句: ${missing.join(" / ")}` : "指定語句を、すべて使っています。"}</p>
                  </div>}
                  <textarea id={field.id} rows={field.lines} value={value} disabled={!draft || busy} aria-describedby={`${field.id}-guide ${field.id}-count${field.keywords ? ` ${field.id}-keywords` : ""}`} aria-invalid={count > field.maxChars} onChange={(e) => changeAnswer(field.id, e.target.value)} className="mt-3 block w-full resize-y rounded-xl border border-white/20 bg-black/20 p-3 text-base leading-8 text-white outline-none focus:border-[#FF5A36] focus:ring-1 focus:ring-[#FF5A36] disabled:opacity-60" />
                  <p id={`${field.id}-count`} className={`mt-2 text-right text-xs ${count > field.maxChars ? "text-red-700" : "text-white/60"}`}>{count} / {field.maxChars}字{count > field.maxChars ? "　字数を、減らしてください。" : "以内"}</p>
                </div>;
              })}
            </section>;
          })}
          <p className="text-xs leading-6 text-white/60">採点1回で、論述評価を1回使います。Freeは、お試しの1回だけ。Proは、ひと月4回です。</p>
          {draft?.pending && <p className="text-xs leading-6 text-[#D9381E]">前の採点の結果を、再確認できます。同じ答案の再送では、回数を重ねて使いません。答案を変えると、新しい採点になります。</p>}
          <button type="submit" disabled={invalid || busy} className={`${buttonClass} w-full`}>{busy ? "採点しています。そのまま、お待ちください。" : draft?.pending ? "同じ答案で、採点を再確認する" : "答案を提出し、採点する"}</button>
        </form>}
        <p role="status" className="mt-4 text-xs leading-6 text-white/60">{saveMessage}</p>
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-400/10 p-4 text-sm leading-7 text-red-700">{error}</p>}
        <dialog ref={dialog} aria-labelledby="credit-title" className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-white/20 bg-[#211b30] p-6 text-white backdrop:bg-black/70">
          <h2 id="credit-title" className="text-lg font-bold">論述評価の回数を、使い切りました</h2>
          <p className="mt-4 text-sm leading-7 text-white/80">Freeは、お試しの1回だけです。月が変わっても、回数は戻りません。Proは、ひと月4回です。日本時間の、翌月1日に戻ります。</p>
          <p className="mt-3 text-sm leading-7 text-white/80">答案は、下書きとして残せます。採点せずに、練習を続けられます。</p>
          {draft?.pending && <>
            <p className="mt-3 text-sm leading-7 text-white/80">前の採点で、回数を使った可能性があります。同じ答案なら、回数を重ねて使わずに、採点を再確認できます。</p>
            <button type="button" onClick={() => { dialog.current?.close(); void submit(true); }} className={`${buttonClass} mt-5 w-full`}>同じ答案で、採点を再確認する</button>
          </>}
          <button type="button" autoFocus onClick={() => dialog.current?.close()} className={`${buttonClass} mt-5 w-full`}>閉じて、答案に戻る</button>
        </dialog>
      </div>
    </main>
  );
}
