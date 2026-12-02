"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchCredits, remaining } from "@/lib/creditsClient";
import { TRANSCRIPT_MAX_MINUTES } from "@/lib/creditDefs";
import { getUid } from "@/lib/track";
import { examCategories } from "@/lib/exam";
import { getSettings, planOf, toExamBody, examBodyLabel } from "@/lib/settings";
import { decodeFile } from "@/lib/transcript/audio";
import { encodeWav, segmentRanges, speakerLabels, normalizeUtterances, normalizeResult, validateLines, type Utterance, type TranscriptJob, type TranscriptLine } from "@/lib/transcript/helpers";
import { readTranscriptHistory, saveTranscriptJob } from "@/lib/transcript/storage";
import TranscriptResultView from "./TranscriptResultView";
import TranscriptProgress, { type Stage } from "./TranscriptProgress";

const buttonClass = "rounded-xl bg-white px-5 py-3 text-sm font-bold text-black transition hover:bg-white/90 disabled:opacity-40";
interface Pending { id: string; file: File; samples: Float32Array; segments: (Utterance[] | undefined)[]; started: boolean; uid: string; plan: string }

/** 発言の入力欄。中の行数に合わせて、高さが変わる */
function AutoTextarea({ value, onChange, label, disabled }: { value: string; onChange: (v: string) => void; label: string; disabled: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const el = ref.current; if (!el) return; el.style.height = "auto"; el.style.height = `${el.scrollHeight + 2}px`; };
  useLayoutEffect(fit, [value]);
  useEffect(() => { window.addEventListener("resize", fit); return () => window.removeEventListener("resize", fit); }, []);
  return <textarea ref={ref} aria-label={label} rows={1} disabled={disabled} value={value} onChange={(e) => onChange(e.target.value)} className="block w-full min-w-0 resize-none overflow-hidden rounded-xl border border-white/20 bg-black/20 px-3 py-1.5 text-base leading-7 text-white outline-none focus:border-[#FF5A36]" />;
}

export default function TranscriptPage() {
  const [history, setHistory] = useState<TranscriptJob[]>([]);
  const [job, setJob] = useState<TranscriptJob | null>(null);
  const [fileName, setFileName] = useState("");
  const [ready, setReady] = useState(false);
  const [retry, setRetry] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const [stage, setStage] = useState<Stage>("idle");   // 進み具合の表示
  const [failed, setFailed] = useState(false);
  const [segDone, setSegDone] = useState(0);
  const [segTotal, setSegTotal] = useState(0);
  const [saveMessage, setSaveMessage] = useState("");
  const [examBody, setExamBody] = useState(toExamBody(undefined));
  const pending = useRef<Pending | null>(null);
  const lock = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const refresh = () => setHistory(readTranscriptHistory());
    refresh(); setExamBody(toExamBody(getSettings().examBody));
    const id = new URLSearchParams(window.location.search).get("job");
    if (id) setJob(readTranscriptHistory().find((row) => row.id === id) ?? null);
    const pop = () => { const id = new URLSearchParams(window.location.search).get("job"); setJob(readTranscriptHistory().find((row) => row.id === id) ?? null); };
    window.addEventListener("storage", refresh); window.addEventListener("pageshow", refresh); window.addEventListener("popstate", pop);
    return () => { window.removeEventListener("storage", refresh); window.removeEventListener("pageshow", refresh); window.removeEventListener("popstate", pop); };
  }, []);

  function persist(next: TranscriptJob) {
    setJob(next);
    try { setHistory(saveTranscriptJob(next)); setSaveMessage("逐語録を、このブラウザに保存しました。"); }
    catch { setSaveMessage("保存できませんでした。画面を閉じる前に、逐語録と結果を控えてください。"); }
  }

  async function selectFile(file?: File) {
    if (!file || lock.current) return;
    lock.current = true; setBusy(true); setError(""); setReady(false); setRetry(false); setFileName(file.name); pending.current = null;
    setStage("load"); setFailed(false); setSegDone(0); setSegTotal(0);
    setProgress("音声の長さを、確認しています。");
    try {
      const samples = await decodeFile(file);
      pending.current = { id: crypto.randomUUID(), file, samples, segments: new Array(segmentRanges(samples.length).length), started: false, uid: getUid(), plan: planOf(getSettings().historyView) };
      setStage("ready"); setReady(true); setJob(null); setSaveMessage(""); window.history.replaceState(null, "", "/transcript");
      setProgress(`音声を、読み込みました。${Math.ceil(samples.length / 16000)}秒です。`);
    } catch (e) { setError(e instanceof Error ? e.message : "音声を、読み込めませんでした。別のブラウザで、お試しください。"); setProgress(""); setFailed(true); }
    finally { lock.current = false; setBusy(false); }
  }

  async function create() {
    const p = pending.current;
    if (!p || lock.current) return;
    lock.current = true; setBusy(true); setError(""); setFailed(false);
    setSegTotal(p.segments.length); setSegDone(p.segments.filter(Boolean).length); setStage("transcribe");   // 押した瞬間に、動き出したと分かるように
    try {
      const credits = await fetchCredits();
      if (!p.started && credits && remaining(credits, "transcript") === 0) { setStage("ready"); dialog.current?.showModal(); return; }
      const ranges = segmentRanges(p.samples.length);
      const update = () => { const n = p.segments.filter(Boolean).length; setSegDone(n); setProgress(`文字起こし中 ${n} / ${ranges.length}`); };
      setSegTotal(ranges.length); setStage("transcribe");
      update();
      let stopped = false;
      async function send(index: number) {
        if (p!.segments[index]) return;
        const range = ranges[index];
        const wav = encodeWav(p!.samples.subarray(range.start, range.end));
        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            p!.started = true; setRetry(true);
            const query = new URLSearchParams({ job: p!.id, index: String(index), total: String(ranges.length), uid: p!.uid, plan: p!.plan });
            const res = await fetch(`/api/transcript/segment?${query}`, { method: "POST", headers: { "Content-Type": "audio/wav" }, body: wav });
            const data = await res.json();
            if (res.status === 402 && data.code === "no_credit") { stopped = true; dialog.current?.showModal(); throw new Error(data.error); }
            if (!res.ok) throw new Error(data.error || "文字起こしが、できませんでした。");
            p!.segments[index] = normalizeUtterances(data); update(); return;
          } catch (e) { if (stopped || attempt === 2) throw e; }
        }
      }
      // 共通の課金参照を作成してから、残りを最大3並列で送る。
      await send(0);
      let next = 1;
      const worker = async () => {
        while (!stopped && next < ranges.length) {
          const index = next++;
          try { await send(index); } catch (e) { stopped = true; throw e; }
        }
      };
      const outcomes = await Promise.allSettled(Array.from({ length: Math.min(3, ranges.length - 1) }, worker));
      const failure = outcomes.find((r) => r.status === "rejected");
      if (failure?.status === "rejected") throw failure.reason;
      setProgress("CL・CCを、振り分けています。"); setStage("assign");
      const response = await fetch("/api/transcript/finalize", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId: p.id, segments: p.segments }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "CL・CCを、判定できませんでした。");
      const record: TranscriptJob = { id: p.id, fileName: p.file.name, createdAt: new Date().toISOString(), lines: validateLines(data.lines) };
      persist(record); setStage("done"); setReady(false); setRetry(false); pending.current = null;
      window.history.replaceState(null, "", `/transcript?job=${encodeURIComponent(record.id)}`);
      setProgress("逐語録を、作成しました。CL・CCと、発言を確認してください。");
    } catch (e) { setError(e instanceof Error ? e.message : "通信が、できませんでした。同じ音声で、再試行してください。"); setProgress(""); setFailed(true); }
    finally { lock.current = false; setBusy(false); }
  }

  function changeLines(lines: TranscriptLine[]) {
    if (!job || job.result || busy) return;
    persist({ ...job, lines: lines.map((line, i) => ({ ...line, no: i + 1 })) });
  }
  async function evaluate() {
    if (!job || job.result || lock.current) return;
    const saved = readTranscriptHistory().find((row) => row.id === job.id);
    if (saved?.result) { setJob(saved); return; }
    lock.current = true; setBusy(true); setError(""); setFailed(false); setStage("evaluate"); setProgress("逐語録を、評価しています。");
    try {
      const lines = validateLines(job.lines);
      const body = toExamBody(getSettings().examBody);
      setExamBody(body);
      const res = await fetch("/api/transcript/evaluate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ jobId: job.id, lines, examBody: body }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "評価が、できませんでした。");
      persist({ ...job, lines, examBody: body, result: normalizeResult(data, examCategories(body), lines) }); setStage("evaluated"); setProgress("評価が、できました。");
    } catch (e) { setError(e instanceof Error ? e.message : "評価が、できませんでした。もう一度、お試しください。"); setProgress(""); setFailed(true); }
    finally { lock.current = false; setBusy(false); }
  }
  function open(record: TranscriptJob) { setStage("idle"); setFailed(false); setJob(record); setError(""); setSaveMessage(""); setProgress(""); window.history.pushState(null, "", `/transcript?job=${encodeURIComponent(record.id)}`); }

  const labels = job ? speakerLabels(job.lines) : [];   // CC1、CL1、CC2、CL2…（話者ごとの番号）

  return <main className="screen-minh px-4 pb-12 pt-6 sm:px-8 sm:pt-10"><div className="mx-auto max-w-[860px]">
    <h1 className="text-grad text-3xl font-extrabold">逐語録</h1>
    <p className="mt-3 text-sm leading-7 text-white/75">録音した相談を、逐語録にします。CL・CCと、発言を確認して、面接を振り返りましょう。</p>
    <section className="glass mt-6 rounded-2xl p-5 sm:p-7" aria-label="音声の取り込み">
      <label htmlFor="audio-file" className="block font-bold">音声ファイルを、選ぶ</label>
      <p id="audio-help" className="mt-2 text-xs leading-6 text-white/65">m4a、mp3、wav、webm、ogg、aacなど。{TRANSCRIPT_MAX_MINUTES}分以内です。</p>
      <input id="audio-file" type="file" accept="audio/*" disabled={busy} aria-describedby="audio-help" onChange={(e) => { void selectFile(e.target.files?.[0]); }} className="mt-3 block w-full min-w-0 text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-white/10 file:px-4 file:py-3 file:text-white" />
      {fileName && <p className="mt-3 break-words text-sm text-white/75">{fileName}</p>}
      <p className="mt-4 text-xs leading-6 text-white/60">逐語録作成1回で、1クレジットを使います。作成と評価を、含みます。Freeは、お試しの1回だけ。Proは、ひと月4回です。</p>
      <button className={`${buttonClass} mt-4 w-full ${ready && !busy && stage === "ready" ? "ring-4 ring-[#FF5A36]/40" : ""}`} disabled={!ready || busy} onClick={() => void create()}>{retry ? "同じ音声で、作成を再試行する" : "逐語録を、作成する"}</button>
      {retry && <p className="mt-2 text-xs leading-6 text-white/60">この画面での再試行は、同じ作成IDを使います。追加の回数は、使いません。完了するまで、画面を閉じずにお待ちください。</p>}
    </section>
    {stage !== "evaluate" && stage !== "evaluated" && <TranscriptProgress stage={stage} failed={failed} done={segDone} total={segTotal} />}
    <p className="mt-4 text-xs leading-6 text-white/55">音声は、文字起こしのためだけに、AI（Google Gemini）に送ります。サーバーには、音声も、逐語録も、保存しません。逐語録は、このブラウザだけに保存します。録音は、相談者の同意を得たものだけを使ってください。</p>
    <p role="status" aria-live="polite" className="sr-only">{progress}</p>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-400/10 p-4 text-sm leading-7 text-red-700">{error}</p>}
    <p role="status" className="mt-3 text-xs leading-6 text-white/60">{saveMessage}</p>
    {job && <section className="mt-7" aria-label="逐語録の編集">
      <h2 className="break-words text-lg font-bold">{job.fileName}</h2>
      <p className="mt-2 text-xs leading-6 text-white/60">CLは、相談者。CCは、キャリアコンサルタントです。CC1・CL1のように、話者ごとに番号がつきます。バッジを押すと、話者を入れ替えられます。CCの相槌（はい・うんうん・なるほど など）は、直前のCLの発言の最後に、（ ）で入れています。評価後は、行番号と評価を保つため、編集できません。</p>
      <button disabled={busy || !!job.result} onClick={() => changeLines(job.lines.map((l) => ({ ...l, speaker: l.speaker === "CL" ? "CC" : "CL" })))} className={`${buttonClass} mt-3`}>CL・CCを、すべて入れ替える</button>
      <ol className="glass mt-4 divide-y divide-white/10 overflow-hidden rounded-2xl">{job.lines.map((line, i) => <li id={`line-${line.no}`} key={line.no} className="scroll-mt-20 px-3 py-2 sm:px-5">
        <div className={`grid items-start gap-2 sm:gap-3 ${job.result ? "grid-cols-[3.5rem_minmax(0,1fr)]" : "grid-cols-[3.5rem_minmax(0,1fr)_2.75rem]"}`}>
          <button disabled={busy || !!job.result} aria-label={`${labels[i]}の話者を、入れ替える`} onClick={() => changeLines(job.lines.map((l, index) => index === i ? { ...l, speaker: l.speaker === "CL" ? "CC" : "CL" } : l))} className={`h-10 rounded px-1 text-center text-xs font-bold disabled:opacity-60 ${line.speaker === "CL" ? "bg-[#FF5A36]/15 text-[#D9381E]" : "bg-emerald-500/15 text-emerald-700"}`}>{labels[i]}</button>
          {job.result ? <p className="whitespace-pre-wrap break-words pt-1.5 text-sm leading-7 text-white/90">{line.text}</p> : <AutoTextarea label={`${labels[i]}の発言`} disabled={busy} value={line.text} onChange={(text) => changeLines(job.lines.map((l, index) => index === i ? { ...l, text } : l))} />}
          {!job.result && <button disabled={busy} aria-label={`${labels[i]}を、削除する`} title="この行を、削除する" onClick={() => changeLines(job.lines.filter((_, index) => index !== i))} className="grid h-10 w-full place-items-center rounded-xl text-white/60 transition hover:bg-white/10 hover:text-white disabled:opacity-40">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /></svg>
          </button>}
        </div>
      </li>)}</ol>
      <p className="mt-4 text-xs leading-6 text-white/60">評価区分は、{examBodyLabel(job.examBody ?? examBody)}です。マイページの設定を使います。評価は、1つの逐語録につき、1回です。CCの発言が、3行以上必要です。</p>
      <button disabled={busy || !!job.result || job.lines.some((l) => !l.text.trim()) || job.lines.filter((l) => l.speaker === "CC").length < 3} onClick={() => void evaluate()} className={`${buttonClass} mt-4 w-full`}>{job.result ? "この逐語録は、評価済みです" : "この逐語録を評価する"}</button>
      {/* 評価の進み具合は、評価ボタンのすぐ下に出す */}
      {(stage === "evaluate" || stage === "evaluated") && <TranscriptProgress stage={stage} failed={failed} done={segDone} total={segTotal} />}
      <TranscriptResultView job={job} />
    </section>}
    <section className="mt-10"><h2 className="text-xl font-bold">これまでの逐語録</h2><p className="mt-2 text-xs leading-6 text-white/55">このブラウザに、最新20件を保存します。ブラウザのデータを消すと、記録も消えます。</p>
      {!history.length ? <p className="mt-4 text-sm text-white/65">作成した逐語録が、ここに並びます。</p> : <ul className="mt-4 space-y-3">{history.map((record) => <li key={record.id}><button disabled={busy} onClick={() => open(record)} className="glass flex w-full items-center justify-between gap-3 rounded-xl p-4 text-left transition hover:bg-white/10"><span className="min-w-0"><span className="block text-xs text-white/55">{new Date(record.createdAt).toLocaleString("ja-JP")}</span><span className="mt-1 block break-words text-sm font-bold">{record.fileName}</span><span className="text-xs text-white/60">{record.lines.length}行</span></span><span className="shrink-0 font-bold text-[#D9381E]">{record.result ? `${record.result.overallScore} / 100点` : "未評価"}</span></button></li>)}</ul>}
    </section>
    <dialog ref={dialog} aria-labelledby="credit-title" className="w-[calc(100%-2rem)] max-w-md rounded-2xl border border-white/20 bg-[#211b30] p-6 text-white backdrop:bg-black/70"><h2 id="credit-title" className="text-lg font-bold">逐語録作成の回数を、使い切りました</h2><p className="mt-4 text-sm leading-7 text-white/80">Freeは、お試しの1回だけです。月が変わっても、回数は戻りません。Proは、ひと月4回です。日本時間の、翌月1日に戻ります。</p><button autoFocus className={`${buttonClass} mt-5 w-full`} onClick={() => dialog.current?.close()}>閉じる</button></dialog>
  </div></main>;
}
