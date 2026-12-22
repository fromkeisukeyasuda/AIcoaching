"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getSettings, saveSettings, VoiceWait, VOICE_WAIT_OPTIONS, HistoryView, ExamBody, EXAM_BODY_OPTIONS } from "@/lib/settings";
import { usePlan } from "@/lib/usePlan";
import { fetchCredits, remainingMonthly } from "@/lib/creditsClient";
import { CREDIT_KINDS, type CreditStatus } from "@/lib/creditDefs";
import { getUid } from "@/lib/track";
import { usedVoiceNames, voiceCredit, VOICEVOX_SITE } from "@/lib/voiceCredit";

/* ── デザイントークン ── */
const V = {
  navy:    "#1B1A1F",
  green:   "#13A86B",
  coral:   "#E5482A",
  coralLt: "rgba(229,72,42,0.14)",
  bg:      "rgba(27,26,31,0.05)",
  surface: "#FFFFFF",
  ink:     "#1B1A1F",
  ink2:    "#55525C",
  ink3:    "#8A8691",
  border:  "#E4DFD6",
  sans:    '"Plus Jakarta Sans","Noto Sans JP","Hiragino Sans",system-ui,sans-serif',
} as const;

const card: React.CSSProperties = {
  background: V.surface,
  border: `1px solid ${V.border}`,
  borderRadius: 22,
  padding: "28px 30px",
  boxShadow: "none",
  backdropFilter: "blur(14px)",
};

const cardTitle: React.CSSProperties = { fontSize: 15, fontWeight: 700, color: V.navy, marginBottom: 14 };

/* ── トグル ── */
function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      style={{
        width: 46, height: 26, borderRadius: 13, border: "none", padding: 0,
        background: checked ? V.green : "rgba(27,26,31,0.18)",
        cursor: "pointer", position: "relative", transition: "background 0.2s", flexShrink: 0,
      }}
    >
      <span style={{
        position: "absolute", top: 3, left: checked ? 23 : 3,
        width: 20, height: 20, borderRadius: "50%",
        background: "white", boxShadow: "0 1px 4px rgba(0,0,0,0.15)",
        transition: "left 0.2s",
      }} />
    </button>
  );
}

/* ══════════════════════════════════════════════
   マイページ: サポート設定 / クレジット / プライバシー
══════════════════════════════════════════════ */
export default function MyPage() {
  const [hint, setHint] = useState(true);
  const [voice, setVoice] = useState(true);
  const [quiet, setQuiet] = useState(false);
  const [voiceWait, setVoiceWait] = useState<VoiceWait>("normal");
  const [examBody, setExamBody] = useState<ExamBody>("council");
  const [plan, setPlan] = useState<HistoryView>("standard");   // basic = Free / standard = Pro
  const [uid, setUid] = useState("");

  // 今月の利用回数（クレジット）。ログインの状態が変わったら、取り直す
  const [credits, setCredits] = useState<CreditStatus | null>(null);

  // ログイン（メールのリンク）
  const { me, loggedIn, plan: effectivePlan, refresh } = usePlan();
  useEffect(() => { void fetchCredits().then(setCredits); }, [loggedIn, me?.email]);
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [loginMsg, setLoginMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [devLink, setDevLink] = useState<string | null>(null);
  useEffect(() => {
    // メールのリンクを開いて、戻ってきたとき
    const r = new URLSearchParams(window.location.search).get("login");
    if (r === "ok") { setLoginMsg({ ok: true, text: "ログインしました。" }); void refresh(); }
    if (r === "error") setLoginMsg({ ok: false, text: "ログイン用のリンクが、無効か、期限切れです。もう一度、リンクを送ってください。" });
    if (r) window.history.replaceState(null, "", "/mypage");
  }, [refresh]);
  // 回数券のキー（Pro でログイン中の人が使う）
  const [ticket, setTicket] = useState("");
  const [ticketMsg, setTicketMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [ticketBusy, setTicketBusy] = useState(false);
  const redeemTicketKey = async () => {
    setTicketBusy(true); setTicketMsg(null);
    try {
      const res = await fetch("/api/ticket/redeem", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: ticket }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setTicketMsg({ ok: false, text: data.error ?? "使えませんでした。" });
      else { setTicket(""); setTicketMsg({ ok: true, text: `${data.added}回分を追加しました。` }); setCredits(await fetchCredits()); }
    } catch {
      setTicketMsg({ ok: false, text: "通信できませんでした。もう一度、お試しください。" });
    } finally { setTicketBusy(false); }
  };
  // コードの入力待ち。メールを見に行く間にアプリが読み込み直されても、入力欄が残るようにする
  const [waiting, setWaiting] = useState("");   // コードを送ったメール
  const [loginCode, setLoginCode] = useState("");
  useEffect(() => {
    try {
      const w = JSON.parse(localStorage.getItem("rm_code_wait") ?? "null") as { email: string; at: number } | null;
      if (w && Date.now() - w.at < 15 * 60_000) { setWaiting(w.email); setEmail(w.email); }
    } catch { /* noop */ }
  }, []);
  const stopWaiting = () => { setWaiting(""); setLoginCode(""); try { localStorage.removeItem("rm_code_wait"); } catch { /* noop */ } };
  const submitCode = async () => {
    setSending(true); setLoginMsg(null);
    try {
      const res = await fetch("/api/auth/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: waiting, code: loginCode }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setLoginMsg({ ok: false, text: data.error ?? "ログインできませんでした。" });
      else { stopWaiting(); setDevLink(null); setLoginMsg({ ok: true, text: "ログインしました。" }); await refresh(); }
    } catch {
      setLoginMsg({ ok: false, text: "通信できませんでした。もう一度、お試しください。" });
    } finally { setSending(false); }
  };
  const sendLink = async () => {
    setSending(true); setLoginMsg(null); setDevLink(null);
    try {
      const res = await fetch("/api/auth/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) setLoginMsg({ ok: false, text: data.error ?? "送れませんでした。" });
      else if (data.loggedIn) { stopWaiting(); setLoginMsg({ ok: true, text: "ログインしました。" }); await refresh(); }
      else {
        const to = email.trim();
        setWaiting(to); setLoginCode("");
        try { localStorage.setItem("rm_code_wait", JSON.stringify({ email: to, at: Date.now() })); } catch { /* noop */ }
        setLoginMsg({ ok: true, text: "メールを送りました。6桁のコードを入力するか、メールのリンクを開いてください（15分間、有効です）。" }); if (data.devLink) setDevLink(data.devLink);
      }
    } finally { setSending(false); }
  };
  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    try { localStorage.removeItem("rm_account"); } catch { /* noop */ }
    setLoginMsg(null);
    void refresh();
  };

  useEffect(() => {
    const st = getSettings();
    setHint(st.hint);
    setVoice(st.voice);
    setQuiet(st.quiet);
    setVoiceWait(st.voiceWait);
    setExamBody(st.examBody);
    setPlan(st.historyView);
    setUid(getUid());
  }, []);

  // 切り替えたら、その場で保存する
  const changeHint = (v: boolean) => { setHint(v); saveSettings({ hint: v }); };
  const changeVoice = (v: boolean) => { setVoice(v); saveSettings({ voice: v }); };
  const changeQuiet = (v: boolean) => { setQuiet(v); saveSettings({ quiet: v }); };
  const changePlan = (v: HistoryView) => { setPlan(v); saveSettings({ historyView: v }); };
  const changeVoiceWait = (v: VoiceWait) => { setVoiceWait(v); saveSettings({ voiceWait: v }); };
  const changeExamBody = (v: ExamBody) => { setExamBody(v); saveSettings({ examBody: v }); };

  const items = [
    { icon: "💡", label: "AIヒント表示", desc: "練習中に「ヒント」ボタンを表示し、押すと、次の一手のヒントをAIが出します。", checked: hint, onChange: changeHint },
    { icon: "🔊", label: "音声読み上げ（TTS）", desc: "相談・練習の返答を音声で読み上げます。VOICEVOXがない場合は、ブラウザの音声を使います。", checked: voice, onChange: changeVoice },
    { icon: "🤐", label: "口数少なめモード", desc: "面接練習で、相談者が、短く、あまり話さなくなります。聞く力を、より試したいときに、使ってください。", checked: quiet, onChange: changeQuiet },
  ];

  return (
    <main className="screen-minh" style={{ background: "transparent", paddingBottom: 64, fontFamily: V.sans }}>
      <div className="rs-px" style={{ maxWidth: 760, margin: "0 auto", padding: "40px 32px 0", display: "flex", flexDirection: "column", gap: 18 }}>

        <h1 className="reveal" style={{ fontSize: 34, fontWeight: 800, color: V.navy, letterSpacing: "-0.03em", lineHeight: 1.15, margin: "0 0 4px" }}>
          マイページ
        </h1>

        {/* ログイン（メールのリンク）。サーバーでログインが使えるときだけ出す */}
        {me?.enabled && (
          <section className="reveal" style={{ ...card, ["--i" as string]: 1 } as React.CSSProperties}>
            <div style={cardTitle}>ログイン</div>
            {loggedIn ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                <div>
                  <div style={{ fontSize: 12, color: V.ink3 }}>ログイン中</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: V.ink, wordBreak: "break-all" }}>{me?.email}</div>
                </div>
                <button onClick={logout} style={{ fontSize: 12, color: V.ink3, background: "transparent", border: `1px solid ${V.border}`, borderRadius: 999, padding: "7px 16px", cursor: "pointer", fontFamily: V.sans }}>ログアウト</button>
              </div>
            ) : (
              <>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <input
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    placeholder="メールアドレス"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ flex: "1 1 200px", minWidth: 0, fontSize: 16, color: V.ink, background: "rgba(27,26,31,0.06)", border: `1px solid ${V.border}`, borderRadius: 12, padding: "10px 14px", fontFamily: V.sans }}
                  />
                  <button
                    onClick={sendLink}
                    disabled={sending || !email.trim()}
                    style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", background: "rgba(27,26,31,0.92)", border: "none", borderRadius: 999, padding: "10px 18px", cursor: sending || !email.trim() ? "default" : "pointer", opacity: sending || !email.trim() ? 0.5 : 1, fontFamily: V.sans }}
                  >
                    {sending ? "確認中…" : "ログイン"}
                  </button>
                </div>
                {waiting && (
                  <form onSubmit={(e) => { e.preventDefault(); void submitCode(); }} style={{ marginTop: 12 }}>
                    <label htmlFor="login-code" style={{ display: "block", fontSize: 12, fontWeight: 700, color: V.ink3, marginBottom: 6 }}>メールに届いた6桁のコード</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      <input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" value={loginCode} onChange={(e) => setLoginCode(e.target.value)} style={{ flex: "1 1 140px", minWidth: 0, fontSize: 18, letterSpacing: "0.2em", color: V.ink, background: "rgba(27,26,31,0.06)", border: `1px solid ${V.border}`, borderRadius: 12, padding: "10px 14px" }} />
                      <button type="submit" disabled={sending || loginCode.trim().length < 6} style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", background: "#FF5A36", border: "none", borderRadius: 999, padding: "10px 18px", opacity: sending || loginCode.trim().length < 6 ? 0.5 : 1 }}>コードでログイン</button>
                    </div>
                  </form>
                )}
                <p style={{ margin: "10px 0 0", fontSize: 12, color: V.ink3, lineHeight: 1.7 }}>
                  ログインしなくても、使えます。初めての端末では、ログイン用のコードをメールで送ります（2回目からは、メールなしでログインできます）。ログインすると、プランがメールアドレスに結びつき、別の端末でも、同じプランで使えます。記録や成績は、これまでどおり、この端末にだけ保存されます。
                </p>
              </>
            )}
            {loginMsg && <p style={{ margin: "10px 0 0", fontSize: 12.5, color: loginMsg.ok ? V.green : V.coral, lineHeight: 1.7 }}>{loginMsg.text}</p>}
            {devLink && (
              <p style={{ margin: "8px 0 0", fontSize: 11.5, color: V.ink3, wordBreak: "break-all" }}>開発用（メール送信が未設定）: <a href={devLink} style={{ color: "#D9381E" }}>ログインする</a></p>
            )}
          </section>
        )}

        {/* 料金プラン。Free / Pro の切り替えは、いつも表示する（Pro があることが、一目で分かるように）。
            ログインが使える環境では、操作はできず、表示だけ（ログイン中は、アカウントのプラン。ログインしていなければ、Free）。
            ログインが使えない環境（設定前）では、お試しとして、ここで切り替えられる */}
        <section className="reveal" style={{ ...card, ["--i" as string]: 1 } as React.CSSProperties}>
          <div style={cardTitle}>料金プラン</div>
          {(() => {
            const managed = !!me?.enabled;                                   // プランが、アカウントで決まる環境
            const shown: HistoryView = managed ? (effectivePlan === "pro" ? "standard" : "basic") : plan;
            return (
              <>
                <div role="radiogroup" aria-label="料金プラン" style={{ display: "inline-flex", padding: 3, borderRadius: 999, background: "rgba(27,26,31,0.06)", border: `1px solid ${V.border}` }}>
                  {([["basic", "Free"], ["standard", "Pro"]] as const).map(([value, label]) => {
                    const on = shown === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-disabled={managed}
                        onClick={() => { if (!managed) changePlan(value); }}
                        style={{ border: "none", cursor: managed ? "default" : "pointer", fontFamily: V.sans, fontSize: 12.5, fontWeight: 700, padding: "6px 20px", borderRadius: 999, background: on ? "rgba(27,26,31,0.92)" : "transparent", color: on ? "#FFFFFF" : V.ink2 }}
                      >
                        {value === "standard" && shown === "basic" ? "🔒 " : ""}{label}
                      </button>
                    );
                  })}
                </div>
                <p style={{ margin: "12px 0 0", fontSize: 12, color: V.ink3, lineHeight: 1.7 }}>
                  {managed
                    ? loggedIn
                      ? `ログイン中のアカウントの、プランです（管理者が設定します）。${effectivePlan === "free" ? "Freeは、チュートリアル・練習（田中さん・24時間に1回）が使えます。" : "Proは、すべての機能が使えます。"}`
                      : "ログインしていないときは、Freeです。Freeは、チュートリアル・練習（田中さん・24時間に1回）が使えます。Proを使うには、上の「ログイン」から、ログインしてください。"
                    : "お試し期間中は、ここで、FreeとProを切り替えられます。Freeは、チュートリアル・練習（田中さん・24時間に1回）が使えます。Proは、すべての機能が使えます。"}
                </p>
              </>
            );
          })()}
        </section>

        <Link href="/plans" className="reveal" style={{ display: "block", textAlign: "center", borderRadius: 999, padding: "13px 0", fontSize: 14, fontWeight: 700, color: "#FFFFFF", background: "#FF5A36", ["--i" as string]: 1 } as React.CSSProperties}>
          {effectivePlan === "pro" ? "追加の回数を購入する・プランを延長する →" : "Proプランにアップグレード →"}
        </Link>

        {/* 今月の利用回数（クレジット） */}
        {credits && (
          <section className="reveal" style={{ ...card, ["--i" as string]: 1 } as React.CSSProperties}>
            <div style={cardTitle}>{credits.period === "once" ? "利用回数（お試し）" : "利用回数"}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
              {CREDIT_KINDS.map(({ kind, label }) => {
                const left = remainingMonthly(credits, kind);
                return (
                  <div key={kind} style={{ borderRadius: 12, padding: "10px 8px", background: V.bg, border: `1px solid ${V.border}`, textAlign: "center" }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: V.ink3 }}>{label}</div>
                    <div className="tnum" style={{ marginTop: 2, fontSize: 20, fontWeight: 800, color: left > 0 ? V.ink : V.coral }}>
                      {left}<span style={{ fontSize: 11, fontWeight: 600, color: V.ink3 }}> / {credits.limits[kind]}回</span>
                    </div>
                  </div>
                );
              })}
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 12, color: V.ink3, lineHeight: 1.7 }}>
              残りの回数です。{credits.period === "once"
                ? "Freeは、各1回のお試しです（戻りません）。Proは、各4回で、登録した日から30日ごとに戻ります。"
                : credits.nextReset
                  ? `${new Date(credits.nextReset).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}に、元に戻ります（30日ごと。使い残しは、持ち越しません）。`
                  : "毎月1日（日本時間）に、元に戻ります。"}
              面接練習の会話は、ここの回数とは別で、24時間に1回です。{credits.talkLeft !== undefined && `Proはさらに、あと${credits.talkLeft}回会話できます（30日ごとに4回）。`}
            </p>
            {(credits.extra ?? 0) > 0 && (
              <p style={{ margin: "8px 0 0", fontSize: 13, fontWeight: 700, color: V.ink, lineHeight: 1.7 }}>
                追加の回数：あと {credits.extra}回<span style={{ fontWeight: 500, color: V.ink3 }}>（面接採点・論述・逐語録のどれにも使えます。30日ごとの回数を使い切ると、使われます）</span>
                {credits.extraUntil && <span style={{ display: "block", fontWeight: 500, fontSize: 12, color: V.ink3 }}>いちばん近い期限：{new Date(credits.extraUntil - 60_000).toLocaleDateString("ja-JP", { timeZone: "Asia/Tokyo" })}まで</span>}
              </p>
            )}
            {loggedIn && effectivePlan === "pro" && (
              <form onSubmit={(e) => { e.preventDefault(); void redeemTicketKey(); }} style={{ marginTop: 14 }}>
                <label htmlFor="ticket" style={{ display: "block", fontSize: 12, fontWeight: 700, color: V.ink3, marginBottom: 6 }}>回数券のキー</label>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <input id="ticket" value={ticket} onChange={(e) => setTicket(e.target.value)} placeholder="RM10-XXXX-XXXX-XXXX" autoComplete="off" style={{ flex: "1 1 200px", minWidth: 0, fontSize: 16, color: V.ink, background: V.bg, border: `1px solid ${V.border}`, borderRadius: 10, padding: "8px 12px" }} />
                  <button type="submit" disabled={ticketBusy || !ticket.trim()} style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", background: "rgba(27,26,31,0.92)", border: "none", borderRadius: 999, padding: "8px 18px", cursor: ticketBusy || !ticket.trim() ? "default" : "pointer", opacity: ticketBusy || !ticket.trim() ? 0.45 : 1 }}>回数を追加する</button>
                </div>
                {ticketMsg && <p role="status" style={{ margin: "8px 0 0", fontSize: 12.5, color: ticketMsg.ok ? V.ink : V.coral }}>{ticketMsg.text}</p>}
              </form>
            )}
          </section>
        )}

        {/* サポート設定 */}
        <section className="reveal" style={{ ...card, ["--i" as string]: 1 } as React.CSSProperties}>
          <div style={cardTitle}>⚙️ サポート設定</div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {items.map((item, i) => (
              <div
                key={item.label}
                style={{
                  display: "flex", alignItems: "center", gap: 16, padding: "15px 0",
                  borderBottom: i < items.length - 1 ? `1px solid ${V.border}` : "none",
                }}
              >
                <div style={{
                  width: 40, height: 40, background: V.bg, borderRadius: 10,
                  display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0,
                }}>
                  {item.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: V.ink, marginBottom: 2 }}>{item.label}</div>
                  <div style={{ fontSize: 12, color: V.ink3 }}>{item.desc}</div>
                </div>
                <Toggle checked={item.checked} onChange={item.onChange} label={item.label} />
              </div>
            ))}
            <div style={{ padding: "15px 0 15px", borderTop: `1px solid ${V.border}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ width: 40, height: 40, background: V.bg, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>📝</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: V.ink, marginBottom: 2 }}>受験する団体</div>
                  <div style={{ fontSize: 12, color: V.ink3 }}>面接採点の評価区分と、口頭試問の質問を、選んだ団体の試験に合わせます。</div>
                </div>
              </div>
              <div role="radiogroup" aria-label="受験する団体" style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {EXAM_BODY_OPTIONS.map((o) => {
                  const on = examBody === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => changeExamBody(o.value)}
                      style={{
                        flex: 1, padding: "10px 4px", borderRadius: 12, cursor: "pointer", fontFamily: V.sans,
                        border: on ? `1.5px solid ${V.green}` : `1px solid ${V.border}`,
                        background: on ? "rgba(19,168,107,0.14)" : V.bg,
                        color: on ? V.ink : V.ink2,
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{o.label}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div style={{ padding: "15px 0 2px", borderTop: `1px solid ${V.border}` }}>
              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div style={{ width: 40, height: 40, background: V.bg, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>🎙</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14, color: V.ink, marginBottom: 2 }}>音声入力の待ち時間</div>
                  <div style={{ fontSize: 12, color: V.ink3 }}>話し終えたとみなすまでの、無音の長さです。考えながら話すときは、長めにしてください。「無制限」は、送信ボタンを押すまで、聞き続けます。</div>
                </div>
              </div>
              <div role="radiogroup" aria-label="音声入力の待ち時間" style={{ display: "flex", gap: 8, marginTop: 12 }}>
                {VOICE_WAIT_OPTIONS.map((o) => {
                  const on = voiceWait === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => changeVoiceWait(o.value)}
                      style={{
                        flex: 1, padding: "10px 4px", borderRadius: 12, cursor: "pointer", fontFamily: V.sans,
                        border: on ? `1.5px solid ${V.green}` : `1px solid ${V.border}`,
                        background: on ? "rgba(19,168,107,0.14)" : V.bg,
                        color: on ? V.ink : V.ink2,
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{o.label}</div>
                      <div style={{ fontSize: 10.5, color: V.ink3, marginTop: 1 }}>{o.sub}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* 利用者ID */}
        <section className="reveal" style={{ ...card, ["--i" as string]: 3 } as React.CSSProperties}>
          <div style={cardTitle}>利用者ID</div>
          <p style={{ margin: "0 0 10px", fontSize: 12.5, color: V.ink3, lineHeight: 1.8 }}>
            感想や不具合を連絡するときに、このIDを添えてもらえると、状況を確認しやすくなります。名前や連絡先とは、結びついていません。
          </p>
          <span style={{ fontFamily: "monospace", fontSize: 18, fontWeight: 700, color: V.ink, background: "rgba(27,26,31,0.06)", borderRadius: 10, padding: "6px 14px", letterSpacing: "0.08em" }}>{uid || "—"}</span>
        </section>

        {/* クレジット */}
        <section className="reveal" style={{ ...card, ["--i" as string]: 2 } as React.CSSProperties}>
          <div style={cardTitle}>クレジット</div>
          <p style={{ margin: "0 0 10px", fontSize: 12.5, color: V.ink3, lineHeight: 1.8 }}>
            音声の合成に、<a href={VOICEVOX_SITE} target="_blank" rel="noopener noreferrer" style={{ color: "#D9381E", textDecoration: "none", fontWeight: 600 }}>VOICEVOX</a> を使っています。
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {usedVoiceNames().map((n) => (
              <span key={n} style={{ fontSize: 12, color: V.ink2, background: "rgba(27,26,31,0.06)", borderRadius: 999, padding: "5px 12px" }}>{voiceCredit(n)}</span>
            ))}
          </div>
        </section>

        {/* プライバシー */}
        <section className="reveal" style={{ ...card, ["--i" as string]: 3 } as React.CSSProperties}>
          <div style={cardTitle}>🔒 プライバシー</div>
          <div style={{
            background: V.bg, borderRadius: 12, padding: "14px 16px",
            fontSize: 13, color: V.ink2, lineHeight: 1.7, marginBottom: 14,
          }}>
            <strong style={{ color: V.navy }}>保存場所:</strong> 会話・評価・設定は、この端末のブラウザ（ローカルストレージ）にだけ保存します。アプリ側のサーバーには残しません。
            <br />
            <strong style={{ color: V.navy }}>利用状況の記録:</strong> 開発の改善のため、匿名の利用者IDごとに、使った回数（練習・相談の回数と、会話の往復数）だけを記録します。会話の内容は、記録しません。
            <br />
            <strong style={{ color: V.navy }}>外部への送信:</strong> 返答の生成と評価のため、会話の内容をAIサービス（Anthropic、または Google）に送ります。音声読み上げでは、返答の文章を音声合成エンジン（VOICEVOX）に送ります。名前や会社名など、特定できる情報は入力しないでください。
          </div>
          <button
            onClick={() => {
              if (confirm("すべての練習履歴・設定を削除しますか？この操作は取り消せません。")) {
                try {
                  // 練習の履歴・下書き・設定と、相談の会話（talk_）を、すべて消す。保存する項目を増やしたら、ここにも足す
                  const keys = ["sessionHistory", "coachingSession", "coachingEval", "coachingOral", "essayHistory", "transcriptHistory", "mypageSettings", "customScenarios", "rm_uid", "quizProgress", "tutorialProgress"];
                  for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (k?.startsWith("talk_") || k?.startsWith("essayDraft:")) keys.push(k);
                  }
                  keys.forEach((k) => localStorage.removeItem(k));
                  sessionStorage.removeItem("sessionInProgress");   // 練習の途中の会話
                } catch { /* 削除できない環境では、そのまま進む */ }
                alert("データを削除しました。");
                window.location.reload();
              }
            }}
            style={{
              padding: "10px 18px", borderRadius: 10,
              border: `1px solid ${V.coral}`, background: V.coralLt,
              color: V.coral, fontSize: 13, fontWeight: 600,
              cursor: "pointer", fontFamily: V.sans,
            }}
          >
            🗑 すべてのデータを削除
          </button>
        </section>
      </div>
    </main>
  );
}
