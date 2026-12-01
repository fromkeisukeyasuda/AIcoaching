/* ホームのメニューのカードに出す、中身の絵（実際の画面を、小さく描いたもの）。
   色の帯の上に、白と墨で描く。文字は飾りなので、読み上げない（aria-hidden） */

const W = "#FFFFFF", INK = "#1B1A1F";

/** 面接練習: ビデオ通話の形。相談者と、会話の吹き出し */
function RoleplayArt() {
  return (
    <div style={{ ...frame, overflow: "visible" }}>
      {/* 相談者（実際の画像）。右側に大きく、色の帯の上の方まで使う */}
      <div style={{ position: "absolute", right: 10, bottom: 0, height: 140, width: 105, borderRadius: "14px 14px 0 0", overflow: "hidden", boxShadow: "0 6px 16px rgba(0,0,0,0.18)" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/characters/tanaka_3d.webp?v=2" alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 15%" }} />
        {/* 経過時間 */}
        <div style={{ position: "absolute", left: 6, top: 6, fontSize: 9, fontWeight: 800, background: INK, color: W, borderRadius: 99, padding: "2px 7px" }}>● 03:20</div>
      </div>
      {/* 吹き出し */}
      <div style={{ position: "absolute", left: 10, right: 123, bottom: 10, display: "flex", flexDirection: "column", gap: 5 }}>
        <div style={{ ...bubble, background: W, color: INK }}>最近、チームのことで…</div>
        <div style={{ ...bubble, background: INK, color: W, alignSelf: "flex-end" }}>どんなところが？</div>
        <div style={{ ...bubble, background: W, color: INK }}>距離がつかめなくて</div>
      </div>
    </div>
  );
}

/** 論述練習: 逐語記録と、答案の添削 */
function EssayArt() {
  const lines: [string, string][] = [["CL", "続けてよいのか迷って"], ["CC", "迷っているのですね"], ["CL", "期待されていない気も"]];
  return (
    <div style={frame}>
      <div style={{ position: "absolute", left: 10, top: 10, bottom: 10, width: "50%", background: W, borderRadius: 10, padding: "8px 8px", display: "flex", flexDirection: "column", gap: 5, boxShadow: "0 6px 16px rgba(0,0,0,0.15)" }}>
        {lines.map(([sp, t], i) => (
          <div key={i} style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 8.5, color: INK, whiteSpace: "nowrap", overflow: "hidden" }}>
            <span style={{ color: "#8A8691", width: 8 }}>{i + 1}</span>
            <span style={{ fontWeight: 800, fontSize: 7.5, padding: "1px 3px", borderRadius: 3, background: sp === "CL" ? "#FDE3DC" : "#DDF3E9", color: sp === "CL" ? "#D9381E" : "#0F8A57" }}>{sp}</span>
            <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{t}</span>
          </div>
        ))}
        <div style={{ marginTop: "auto", height: 5, width: "80%", borderRadius: 3, background: "#EFEAE2" }} />
        <div style={{ height: 5, width: "60%", borderRadius: 3, background: "#EFEAE2" }} />
      </div>
      {/* 答案と添削 */}
      <div style={{ position: "absolute", right: 10, top: 18, width: "40%", background: W, borderRadius: 10, padding: "8px", boxShadow: "0 6px 16px rgba(0,0,0,0.15)", transform: "rotate(3deg)" }}>
        <div style={{ fontSize: 8, fontWeight: 800, color: "#8A8691" }}>設問1</div>
        <div style={{ marginTop: 4, height: 5, borderRadius: 3, background: "#EFEAE2" }} />
        <div style={{ marginTop: 4, height: 5, width: "70%", borderRadius: 3, background: "#EFEAE2", position: "relative" }}>
          <span style={{ position: "absolute", inset: "-3px -2px", border: "1.5px solid #D9381E", borderRadius: 6 }} />
        </div>
        <div className="en" style={{ marginTop: 6, fontSize: 18, fontWeight: 800, color: "#D9381E", lineHeight: 1 }}>16<span style={{ fontSize: 9, color: "#8A8691" }}>/20</span></div>
      </div>
    </div>
  );
}

/** 逐語録作成: 録音の波形 → 番号つきの逐語録 */
function TranscriptArt() {
  const bars = [6, 14, 22, 12, 28, 18, 9, 24, 30, 16, 8, 20, 26, 12, 6, 18, 10];
  return (
    <div style={frame}>
      <div style={{ position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", width: "40%", height: 54, background: W, borderRadius: 12, display: "flex", alignItems: "center", justifyContent: "center", gap: 2, boxShadow: "0 6px 16px rgba(0,0,0,0.15)" }}>
        <span style={{ fontSize: 12, marginRight: 3 }}>🎙</span>
        {bars.map((h, i) => <span key={i} style={{ width: 2.5, height: h * 0.9, borderRadius: 2, background: i % 3 === 0 ? INK : "#13A86B" }} />)}
      </div>
      <div style={{ position: "absolute", left: "46%", top: "50%", transform: "translate(-50%,-50%)", color: W, fontSize: 18, fontWeight: 900 }}>→</div>
      <div style={{ position: "absolute", right: 10, top: 10, bottom: 10, width: "42%", background: W, borderRadius: 10, padding: "7px", display: "flex", flexDirection: "column", gap: 4, boxShadow: "0 6px 16px rgba(0,0,0,0.15)" }}>
        {[["CC", 70], ["CL", 90], ["CC", 55], ["CL", 80], ["CC", 65]].map(([sp, w], i) => (
          <div key={i} style={{ display: "flex", gap: 4, alignItems: "center" }}>
            <span style={{ fontSize: 7, color: "#8A8691", width: 6 }}>{i + 1}</span>
            <span style={{ fontWeight: 800, fontSize: 7, padding: "0 3px", borderRadius: 3, background: sp === "CL" ? "#FDE3DC" : "#DDF3E9", color: sp === "CL" ? "#D9381E" : "#0F8A57" }}>{sp}</span>
            <span style={{ height: 4, width: `${w}%`, borderRadius: 3, background: "#EFEAE2" }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** 評価結果: 点数の輪と、評価区分ごとの棒 */
function ResultsArt() {
  const r = 24, c = 2 * Math.PI * r;
  return (
    <div style={frame}>
      <div style={{ position: "absolute", inset: "10px 10px", background: W, borderRadius: 12, display: "flex", alignItems: "center", gap: 12, padding: "0 12px", boxShadow: "0 6px 16px rgba(0,0,0,0.15)" }}>
        <div style={{ position: "relative", width: 62, height: 62, flexShrink: 0 }}>
          <svg width="62" height="62" viewBox="0 0 62 62">
            <circle cx="31" cy="31" r={r} fill="none" stroke="#EFEAE2" strokeWidth="7" />
            <circle cx="31" cy="31" r={r} fill="none" stroke="#13A86B" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${c * 0.72} ${c}`} transform="rotate(-90 31 31)" />
          </svg>
          <span className="en" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 17, fontWeight: 800, color: INK }}>72</span>
        </div>
        <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 6 }}>
          {[["態度", 80], ["展開", 55], ["自己評価", 70]].map(([k, v]) => (
            <div key={k} style={{ display: "grid", gridTemplateColumns: "3.4em 1fr", alignItems: "center", gap: 5 }}>
              <span style={{ fontSize: 8, fontWeight: 800, color: INK }}>{k}</span>
              <span style={{ height: 5, borderRadius: 3, background: "#EFEAE2", overflow: "hidden" }}>
                <span style={{ display: "block", height: "100%", width: `${v}%`, background: (v as number) >= 60 ? INK : "#D9381E" }} />
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const frame: React.CSSProperties = { position: "relative", width: "100%", height: "100%", overflow: "hidden" };
const bubble: React.CSSProperties = { fontSize: 8.5, fontWeight: 700, borderRadius: 8, padding: "4px 7px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%", boxShadow: "0 3px 8px rgba(0,0,0,0.12)" };

export default function MenuArt({ kind }: { kind: "roleplay" | "essay" | "transcript" | "results" }) {
  return (
    <div aria-hidden style={{ width: "100%", height: "100%" }}>
      {kind === "roleplay" ? <RoleplayArt /> : kind === "essay" ? <EssayArt /> : kind === "transcript" ? <TranscriptArt /> : <ResultsArt />}
    </div>
  );
}
