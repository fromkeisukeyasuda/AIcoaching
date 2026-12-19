"use client";

import { EvaluationResult } from "@/types";

/* 面接採点の結果（参考: AIロープレの結果画面）。
   左に、点数の輪（100点満点・合格の目安つき）。右に、評価区分ごとの棒。
   その下に、総評コメント。さらに、区分ごとの「今後に向けたアドバイス」と、言い方の例 */

export const PASS_SCORE = 60;   // 合格の目安（国家試験の実技は、6割が目安）

const INK = "#1B1A1F", INK2 = "#55525C", INK3 = "#8A8691", LINE = "#E4DFD6", RED = "#D9381E", GREEN = "#13A86B";

function Ring({ score }: { score: number }) {
  const r = 52, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(100, score));
  const color = v >= PASS_SCORE ? GREEN : RED;
  return (
    <div style={{ position: "relative", width: 148, height: 148, flexShrink: 0 }}>
      <svg width="148" height="148" viewBox="0 0 148 148" aria-hidden>
        <circle cx="74" cy="74" r={r} fill="none" stroke="#EFEAE2" strokeWidth="12" />
        <circle cx="74" cy="74" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={`${(c * v) / 100} ${c}`} transform="rotate(-90 74 74)" />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <div className="en tnum" style={{ fontSize: 40, fontWeight: 800, lineHeight: 1, color: INK }}>{v}<span style={{ fontSize: 14 }}>点</span></div>
        <div style={{ fontSize: 11, color: INK3, marginTop: 2 }}>/ 100点</div>
        <div style={{ fontSize: 10.5, color: INK3, marginTop: 4 }}>合格の目安 {PASS_SCORE}点</div>
      </div>
    </div>
  );
}

export default function ScoreReport({ ev, examLabel }: { ev: EvaluationResult; examLabel?: string }) {
  const passed = ev.overallScore >= PASS_SCORE;
  const scores = ev.scores.map((s) => ({ ...s, maxScore: s.maxScore || 10 }));   // 以前の記録で、満点が抜けているものは、10点満点として表示する
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, fontSize: 17, fontWeight: 900, color: INK }}>面接採点の結果</h3>
        <span style={{ fontSize: 12, fontWeight: 700, color: passed ? GREEN : RED }}>
          {examLabel ? `${examLabel}の評価区分 ・ ` : ""}{passed ? "合格の目安に届いています" : `合格の目安まで、あと${PASS_SCORE - ev.overallScore}点`}
        </span>
      </div>

      {/* 点数の輪と、区分ごとの棒 */}
      <div style={{ display: "flex", gap: 22, alignItems: "center", flexWrap: "wrap", background: "#FFFFFF", borderRadius: 16, boxShadow: `inset 0 0 0 1px ${LINE}`, padding: "16px 18px" }}>
        <Ring score={ev.overallScore} />
        <div style={{ flex: "1 1 220px", minWidth: 0, display: "flex", flexDirection: "column", gap: 10 }}>
          {scores.map((s) => {
            const pct = s.maxScore > 0 ? Math.round((s.score / s.maxScore) * 100) : 0;
            return (
              <div key={s.category} style={{ display: "grid", gridTemplateColumns: "minmax(0, 7.5em) 1fr auto", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 12.5, fontWeight: 700, color: INK, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.category}</span>
                <span style={{ height: 8, borderRadius: 99, background: "#EFEAE2", overflow: "hidden" }}>
                  <span style={{ display: "block", height: "100%", width: `${pct}%`, borderRadius: 99, background: pct >= PASS_SCORE ? INK : RED }} />
                </span>
                <span className="tnum" style={{ fontSize: 12, color: INK2, whiteSpace: "nowrap" }}>{s.score}/{s.maxScore}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 総評コメント */}
      {ev.summary && (
        <div style={{ background: "#FFFFFF", borderRadius: 16, boxShadow: `inset 0 0 0 1px ${LINE}`, padding: "14px 18px" }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: INK, marginBottom: 6 }}>総評コメント</div>
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.9, color: INK2 }}>{ev.summary}</p>
          {ev.nextSteps && <p style={{ margin: "8px 0 0", fontSize: 13, lineHeight: 1.9, color: INK2 }}>{ev.nextSteps}</p>}
        </div>
      )}

      {/* 口数少なめモード: 相談者が隠していた話題に、たどり着けたか */}
      {ev.quietReview && (
        <div style={{ background: ev.quietReview.opened ? "#EAF6EF" : "#FFF4D6", borderRadius: 16, boxShadow: `inset 0 0 0 1px ${ev.quietReview.opened ? "#BFE3CF" : "#EBDDB0"}`, padding: "14px 18px" }}>
          <div style={{ fontSize: 12, fontWeight: 800, color: INK, marginBottom: 6 }}>
            口数少なめの相談者　{ev.quietReview.opened ? "核心の話題に、たどり着けました" : "核心の話題に、たどり着けませんでした"}
          </div>
          {ev.quietReview.topic && <p style={{ margin: "0 0 6px", fontSize: 12.5, lineHeight: 1.8, color: INK2 }}><b>相談者が話していなかったこと：</b>{ev.quietReview.topic}</p>}
          <p style={{ margin: 0, fontSize: 13, lineHeight: 1.9, color: INK2 }}>{ev.quietReview.comment}</p>
        </div>
      )}

      {/* 区分ごとの、今後に向けたアドバイス */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {scores.map((s) => (
          <div key={s.category} className="score-advice" style={{ display: "grid", gridTemplateColumns: "8.5em 1fr", background: "#FFFFFF", borderRadius: 16, boxShadow: `inset 0 0 0 1px ${LINE}`, overflow: "hidden" }}>
            <div style={{ background: "#F3EEE6", padding: "14px 14px" }}>
              <div style={{ fontSize: 12.5, fontWeight: 800, color: INK, lineHeight: 1.5 }}>{s.category}</div>
              <div className="en tnum" style={{ fontSize: 20, fontWeight: 800, color: s.maxScore > 0 && s.score / s.maxScore >= PASS_SCORE / 100 ? INK : RED, marginTop: 2 }}>{s.score}/{s.maxScore}</div>
            </div>
            <div style={{ padding: "14px 16px", minWidth: 0 }}>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: INK3, marginBottom: 4 }}>{s.advice ? "今後に向けたアドバイス" : "講評"}</div>
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.85, color: INK2 }}>{s.advice || s.feedback}</p>
              {s.advice && s.feedback && (
                <p style={{ margin: "6px 0 0", fontSize: 12, lineHeight: 1.8, color: INK3 }}>今回: {s.feedback}</p>
              )}
              {s.example && (
                <div style={{ marginTop: 10, borderRadius: 10, background: "#F7F4EE", padding: "10px 12px", fontSize: 13, lineHeight: 1.8, color: INK }}>
                  <span style={{ fontSize: 10.5, fontWeight: 800, color: INK3, display: "block", marginBottom: 2 }}>言い方の例</span>
                  「{s.example}」
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
