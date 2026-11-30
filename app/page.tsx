"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { SessionRecord } from "@/types";
import { getChallenge, getOverall, Challenge } from "@/lib/skills";
import { getTutorial, TutorialStep } from "@/lib/tutorial";
import { fetchCredits, remaining } from "@/lib/creditsClient";
import type { CreditKind, CreditStatus } from "@/lib/creditDefs";
import { getSettings, examBodyLabel, ExamBody } from "@/lib/settings";

/* ホーム（案A: 明るい地と多色の帯）。大きな英字の見出しと、色の帯のついたメニューのカード */

const MENU: { href: string; en: string; title: string; text: string; color: string; credit?: CreditKind }[] = [
  { href: "/session", en: "Roleplay", title: "面接ロープレ", text: "AIの相談者と面談。終わったら、口頭試問と採点。", color: "var(--c1)", credit: "interview" },
  { href: "/essay", en: "Essay", title: "論述問題", text: "逐語記録を読み、設問に文章で答える。AIが採点と添削。", color: "var(--c2)", credit: "essay" },
  { href: "/transcript", en: "Transcript", title: "逐語録", text: "録音した面談を取り込んで、逐語録にし、評価する。", color: "var(--c3)", credit: "transcript" },
  { href: "/history", en: "Review", title: "ふりかえり", text: "スキルの伸びと、次に練習すること。", color: "var(--c5)" },
];

const CREDIT_LABEL: Record<CreditKind, string> = { interview: "採点", essay: "評価", transcript: "作成" };

export default function HomePage() {
  const stagger = (n: number) => ({ ["--i" as string]: n } as React.CSSProperties);

  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [overall, setOverall] = useState<number | null>(null);
  const [count, setCount] = useState(0);
  const [tutorialStep, setTutorialStep] = useState<TutorialStep | null>(null);
  const [credits, setCredits] = useState<CreditStatus | null>(null);
  const [examBody, setExamBody] = useState<ExamBody>("council");

  useEffect(() => {
    try {
      const records: SessionRecord[] = JSON.parse(localStorage.getItem("sessionHistory") ?? "[]");
      const list = Array.isArray(records) ? records : [];
      setChallenge(getChallenge(list));
      setOverall(getOverall(list));
      setCount(list.length);
      // すでに練習した人（チュートリアルを始めていない）は、チュートリアルを済んだものとして扱う
      const tp = getTutorial().step;
      setTutorialStep(tp === "welcome" && list.length > 0 ? "done" : tp);
    } catch {
      setChallenge(getChallenge([]));
    }
    setExamBody(getSettings().examBody);
    fetchCredits().then(setCredits).catch(() => {});
  }, []);

  const inTutorial = tutorialStep !== null && tutorialStep !== "done";
  const once = credits?.period === "once";

  return (
    <main className="screen-minh" style={{ padding: "0 16px 56px" }}>
      <div style={{ maxWidth: 1120, margin: "0 auto" }}>

        {/* ═══ ヒーロー ═══ */}
        <section style={{ padding: "36px 0 8px" }}>
          <h1 className="reveal en" style={{ ...stagger(0), margin: 0, fontSize: "clamp(52px, 13vw, 128px)", fontWeight: 800, lineHeight: 0.9 }}>
            Practice<br />for the<br />exam.
          </h1>
          <p className="reveal" style={{ ...stagger(1), margin: "18px 0 0", maxWidth: "30em", fontSize: 16, lineHeight: 1.9, color: "var(--ink2)" }}>
            キャリアコンサルタント試験の、面接・論述・逐語録を、ひとつのアプリで。練習するほど、自分の伸びが見えます。
          </p>

          {/* 今日のチャレンジ（チュートリアル中は、チュートリアルへ） */}
          <div className="reveal" style={{ ...stagger(2), marginTop: 24, maxWidth: 640, display: "grid", gridTemplateColumns: "minmax(0,1fr) auto", gap: 12, alignItems: "center", background: "var(--card)", borderRadius: 18, padding: "16px 18px", boxShadow: "inset 0 0 0 1px var(--line)" }}>
            {inTutorial ? (
              <>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--ink3)" }}>はじめての方へ ・ 約15分</div>
                  <div style={{ marginTop: 2, fontSize: 18, fontWeight: 900 }}>面談の型を知って、1回練習する</div>
                </div>
                <Link href="/tutorial" className="btn-primary" style={btn}>{tutorialStep === "welcome" ? "はじめる →" : "続きから →"}</Link>
              </>
            ) : (
              <>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--ink3)" }}>
                    今日のチャレンジ{overall !== null ? ` ・ 総合 ${overall}点` : ""}
                  </div>
                  <div style={{ marginTop: 2, fontSize: 18, fontWeight: 900 }}>{challenge?.title ?? "まずは1回、面談してみる"}</div>
                </div>
                <Link href="/session" className="btn-primary" style={btn}>はじめる →</Link>
              </>
            )}
          </div>
        </section>

        {/* ═══ メニュー ═══ */}
        <div style={secHead}>
          <h2 className="en" style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>Menu</h2>
          <span style={{ fontSize: 12, color: "var(--ink3)" }}>{examBodyLabel(examBody)}の試験に合わせています</span>
        </div>
        <div className="home-menu" style={{ display: "grid", gap: 14 }}>
          {MENU.map((m, i) => {
            const left = m.credit && credits ? remaining(credits, m.credit) : null;
            return (
              <Link key={m.href} href={m.href} className="reveal lift" style={{ ...stagger(3 + i), display: "flex", flexDirection: "column", borderRadius: 20, overflow: "hidden", background: "var(--card)", boxShadow: "inset 0 0 0 1px var(--line)", textDecoration: "none", color: "inherit" }}>
                <div style={{ height: 84, background: m.color, display: "flex", alignItems: "flex-end", padding: "12px 16px" }}>
                  <span className="en" style={{ fontSize: 36, fontWeight: 800, lineHeight: 1, color: "#FFFFFF" }}>{m.en}</span>
                </div>
                <div style={{ padding: "14px 16px 16px" }}>
                  <div style={{ fontSize: 17, fontWeight: 900 }}>{m.title}</div>
                  <p style={{ margin: "4px 0 0", fontSize: 13, lineHeight: 1.8, color: "var(--ink2)" }}>{m.text}</p>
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

        {/* ═══ 残り回数 ═══ */}
        {credits && (
          <>
            <div style={secHead}>
              <h2 className="en" style={{ margin: 0, fontSize: 30, fontWeight: 800 }}>{once ? "Free trial" : "This month"}</h2>
              <span style={{ fontSize: 12, color: "var(--ink3)" }}>{once ? "お試しの残り回数" : "今月の残り回数"}</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0,1fr))", gap: 10, maxWidth: 640 }}>
              {(["interview", "essay", "transcript"] as CreditKind[]).map((k) => (
                <div key={k} style={{ background: "var(--card)", boxShadow: "inset 0 0 0 1px var(--line)", borderRadius: 16, padding: 12, textAlign: "center" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--ink3)" }}>{{ interview: "面接採点", essay: "論述評価", transcript: "逐語録" }[k]}</div>
                  <div className="en tnum" style={{ fontSize: 24, fontWeight: 800, color: remaining(credits, k) > 0 ? "var(--ink)" : "var(--c1)" }}>
                    {remaining(credits, k)}/{credits.limits[k]}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </main>
  );
}

const btn: React.CSSProperties = { display: "inline-flex", alignItems: "center", background: "var(--ink)", color: "var(--paper)", borderRadius: 999, padding: "13px 20px", fontWeight: 700, fontSize: 14, textDecoration: "none", whiteSpace: "nowrap" };
const secHead: React.CSSProperties = { display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, flexWrap: "wrap", margin: "34px 0 14px" };
const chip: React.CSSProperties = { fontStyle: "normal", fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 999, background: "var(--paper)", color: "var(--ink2)" };
