"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { SessionRecord } from "@/types";
import { getTutorial, TutorialStep } from "@/lib/tutorial";
import { fetchCredits, remaining } from "@/lib/creditsClient";
import type { CreditKind, CreditStatus } from "@/lib/creditDefs";
import { getSettings, saveSettings, ExamBody, EXAM_BODY_OPTIONS } from "@/lib/settings";
import MenuArt from "@/components/MenuArt";

/* ホーム（案A: 明るい地と多色の帯）。大きな英字の見出しと、色の帯のついたメニューのカード */

const MENU: { href: string; en: string; title: string; text: string; color: string; art: "roleplay" | "essay" | "transcript" | "results"; credit?: CreditKind }[] = [
  { href: "/session", en: "Roleplay", title: "面接練習", text: "AIの相談者と面接の練習ができます。\n試験同様に、口頭試問もあります。", color: "var(--c1)", art: "roleplay", credit: "interview" },
  { href: "/essay", en: "Essay", title: "論述練習", text: "逐語録から各設問の回答練習ができます。\nAIが採点と添削をしてくれます。", color: "var(--c2)", art: "essay", credit: "essay" },
  { href: "/transcript", en: "Transcript", title: "逐語録作成", text: "録音した音声ファイルを取り込んで、\n逐語録作成が出来ます。", color: "var(--c3)", art: "transcript", credit: "transcript" },
  { href: "/history", en: "Results", title: "評価結果", text: "各練習の採点と評価が見れます。\n自分の課題が把握できます。", color: "var(--c5)", art: "results" },
];

const CREDIT_LABEL: Record<CreditKind, string> = { interview: "採点", essay: "評価", transcript: "作成" };

export default function HomePage() {
  const stagger = (n: number) => ({ ["--i" as string]: n } as React.CSSProperties);

  const [count, setCount] = useState(0);
  const [tutorialStep, setTutorialStep] = useState<TutorialStep | null>(null);
  const [credits, setCredits] = useState<CreditStatus | null>(null);
  const [examBody, setExamBody] = useState<ExamBody>("council");

  useEffect(() => {
    try {
      const records: SessionRecord[] = JSON.parse(localStorage.getItem("sessionHistory") ?? "[]");
      const list = Array.isArray(records) ? records : [];
      setCount(list.length);
      // すでに練習した人（チュートリアルを始めていない）は、チュートリアルを済んだものとして扱う
      const tp = getTutorial().step;
      setTutorialStep(tp === "welcome" && list.length > 0 ? "done" : tp);
    } catch { /* 読めなければ、記録なしとして表示する */ }
    setExamBody(getSettings().examBody);
    fetchCredits().then(setCredits).catch(() => {});
  }, []);

  const inTutorial = tutorialStep !== null && tutorialStep !== "done";

  return (
    <main className="screen-minh" style={{ padding: "0 16px 24px" }}>
      <div className="home-fit" style={{ maxWidth: 1120, margin: "0 auto" }}>

        {/* ═══ ヒーロー ═══ */}
        <section style={{ padding: "4px 0 8px" }}>
          <h1 className="sr-only">RoleMate ホーム</h1>

          {/* はじめての方へ（チュートリアルが済むまで、出す） */}
          {inTutorial && (
            <div className="reveal" style={{ ...stagger(2), marginTop: 12, maxWidth: 640, display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 12, alignItems: "center", background: "var(--card)", borderRadius: 18, padding: "16px 18px", boxShadow: "inset 0 0 0 1px var(--line)" }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--ink3)" }}>はじめての方へ ・ 約15分</div>
                <div style={{ marginTop: 2, fontSize: 18, fontWeight: 900 }}>チュートリアルで面接を体験する</div>
              </div>
              <Link href="/tutorial" className="btn-primary" style={btn}>{tutorialStep === "welcome" ? "はじめる →" : "続きから →"}</Link>
            </div>
          )}
        </section>

        {/* ═══ メニュー ═══ */}
        <div style={{ ...secHead, marginTop: inTutorial ? 12 : 14 }}>
          <h2 className="en" style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>Menu</h2>
          {/* 受験する団体の選択（面接採点の区分と、口頭試問の質問が変わる。マイページの設定と同じ） */}
          <div role="radiogroup" aria-label="受験する団体" style={{ display: "inline-flex", padding: 3, borderRadius: 999, background: "var(--card)", boxShadow: "inset 0 0 0 1px var(--line)" }}>
            {EXAM_BODY_OPTIONS.map((o) => {
              const on = examBody === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => { setExamBody(o.value); saveSettings({ examBody: o.value }); }}
                  style={{ border: "none", cursor: "pointer", borderRadius: 999, padding: "6px 14px", fontSize: 12.5, fontWeight: 800, fontFamily: "inherit", background: on ? "var(--ink)" : "transparent", color: on ? "var(--paper)" : "var(--ink2)" }}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="home-menu" style={{ display: "grid", gap: 14 }}>
          {MENU.map((m, i) => {
            const left = m.credit && credits ? remaining(credits, m.credit) : null;
            return (
              <Link key={m.href} href={m.href} className="reveal lift" style={{ ...stagger(3 + i), display: "flex", flexDirection: "column", borderRadius: 20, overflow: "hidden", background: "var(--card)", boxShadow: "inset 0 0 0 1px var(--line)", textDecoration: "none", color: "inherit" }}>
                {/* 色の帯の上に、中身の絵（実際の画面を小さく描いたもの） */}
                <div style={{ position: "relative", height: 172, background: m.color }}>
                  <div style={{ position: "absolute", inset: "48px 0 0" }}><MenuArt kind={m.art} /></div>
                  <span className="en" style={{ position: "absolute", left: 14, top: 10, fontSize: 32, fontWeight: 800, lineHeight: 1, color: "#FFFFFF" }}>{m.en}</span>
                </div>
                <div style={{ padding: "14px 16px 16px" }}>
                  <div style={{ fontSize: 17, fontWeight: 900 }}>{m.title}</div>
                  <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.8, color: "var(--ink2)", whiteSpace: "pre-line" }}>{m.text}</p>
                  <div style={{ marginTop: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {left !== null && m.credit && (
                      <em style={chip}>{CREDIT_LABEL[m.credit]} 残り{left}回</em>
                    )}
                    {m.href === "/history" && <em style={chip}>記録 {count}件</em>}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>

      </div>
    </main>
  );
}

const btn: React.CSSProperties = { display: "inline-flex", alignItems: "center", background: "var(--ink)", color: "var(--paper)", borderRadius: 999, padding: "13px 20px", fontWeight: 700, fontSize: 14, textDecoration: "none", whiteSpace: "nowrap" };
const secHead: React.CSSProperties = { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "34px 0 14px" };
const chip: React.CSSProperties = { fontStyle: "normal", fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: "var(--paper)", color: "var(--ink2)" };
