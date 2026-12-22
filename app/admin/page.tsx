import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import { deleteUser, readUsage } from "@/lib/usage";
import { addExtra, getExtra } from "@/lib/credits";
import { deleteTicket, formatCode, issueTickets, listTickets, TICKET_USES } from "@/lib/tickets";
import { claimNoteId, deleteAccount, ensureAnchor, isEmail, listAccounts, normalizeEmail, saveLoginToken, saveNoteId, setAccountPlan } from "@/lib/auth/store";
import { isNoteId, normalizeNoteId } from "@/lib/noteId";
import { headers } from "next/headers";
import { randomBytes } from "node:crypto";
import { deleteOrder, fulfillOrder, listOrders } from "@/lib/orders";
import { sendMail } from "@/lib/auth/mail";
import { ITEMS, yen } from "@/lib/billingDefs";
import MemberCheck from "./MemberCheck";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "利用状況", robots: { index: false, follow: false } };

const fmt = (iso: string) =>
  iso
    ? new Intl.DateTimeFormat("ja-JP", { timeZone: "Asia/Tokyo", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso))
    : "—";


const th: React.CSSProperties = { textAlign: "right", padding: "8px 10px", fontSize: 11.5, color: "#8A8691", fontWeight: 700, whiteSpace: "nowrap" };
const td: React.CSSProperties = { textAlign: "right", padding: "9px 10px", fontSize: 13, borderTop: "1px solid rgba(27,26,31,0.07)", whiteSpace: "nowrap" };
const card: React.CSSProperties = { background: "rgba(27,26,31,0.045)", border: "1px solid rgba(27,26,31,0.07)", borderRadius: 18, padding: "18px 20px", overflowX: "auto" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ key?: string }> }) {
  const { key = "" } = await searchParams;
  const adminKey = process.env.ADMIN_KEY;

  if (!adminKey) {
    return <main style={{ padding: 32 }}>環境変数 ADMIN_KEY が設定されていません。Vercel に ADMIN_KEY（好きな合言葉）を登録して、再デプロイしてください。</main>;
  }
  if (key !== adminKey) {
    return <main style={{ padding: 32 }}>アクセスできません。URL の末尾に <code>?key=合言葉</code> を付けてください。</main>;
  }

  async function remove(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    await deleteUser(String(formData.get("uid")));
    revalidatePath("/admin");
  }

  // アカウント（メールでログインする人）のプラン管理
  async function addAccount(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    const email = normalizeEmail(String(formData.get("email") ?? ""));
    const noteId = normalizeNoteId(String(formData.get("noteId") ?? ""));
    if (isEmail(email)) {
      await setAccountPlan(email, "pro");   // 登録したメールは、Pro の利用者
      await ensureAnchor(email);
      if (isNoteId(noteId) && (await claimNoteId(email, noteId))) await saveNoteId(email, noteId);
    }
    revalidatePath("/admin");
  }
  async function removeAccount(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    await deleteAccount(normalizeEmail(String(formData.get("email") ?? "")));
    revalidatePath("/admin");
  }
  // 追加の回数（noteで買われた4回分など）を付ける。期限は、付けた月の、翌月末（日本時間）
  async function grantExtra(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    const email = normalizeEmail(String(formData.get("email") ?? ""));
    const n = Math.min(40, Math.max(1, Math.floor(Number(formData.get("n")) || 0)));
    if (!isEmail(email)) return;
    const jst = new Date(Date.now() + 9 * 3600_000);
    const until = Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth() + 2, 1) - 9 * 3600_000;
    await addExtra(`a:${email}`, n, until);
    revalidatePath("/admin");
  }
  // 回数券のキー。購入のたびに発行して、購入者へ個別に送る
  async function issue(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    await issueTickets(Math.min(20, Math.max(1, Math.floor(Number(formData.get("count")) || 1))));
    revalidatePath("/admin");
  }
  async function revoke(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    await deleteTicket(String(formData.get("code")));
    revalidatePath("/admin");
  }
  // 申し込み。PayPay の入金を確かめてから、反映する
  async function confirmOrder(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    const order = await fulfillOrder(String(formData.get("id")));
    if (order) {
      // お知らせから、そのまま入れるように、ログインリンクを付ける（7日間、1回だけ）
      const h = await headers();
      const host = h.get("host");
      const origin = `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
      const token = randomBytes(32).toString("base64url");
      await saveLoginToken(token, order.email, 7 * 86400);
      await sendMail(order.email, "RoleMate 反映のお知らせ", [
        `ご入金を確認し、「${ITEMS[order.item].label}」を反映しました（注文番号 ${order.id}）。`,
        "",
        "次のリンクを開くと、ログインして使えます（7日間、1回だけ有効です）。",
        `${origin}/api/auth/verify?token=${token}`,
        "",
        "ホーム画面のアプリや別の端末で使う場合、期限が切れた場合は、マイページでこのメールアドレスを入力して「ログイン」を押してください。",
        `${origin}/mypage`,
        "",
        "このメールは、他の人に転送しないでください。",
      ].join("\n"));
    }
    revalidatePath("/admin");
  }
  async function cancelOrder(formData: FormData) {
    "use server";
    if (String(formData.get("key")) !== process.env.ADMIN_KEY) return;
    await deleteOrder(String(formData.get("id")));
    revalidatePath("/admin");
  }
  const orders = await listOrders();
  const tickets = await listTickets();
  const accounts = await listAccounts();
  const extras = await Promise.all(accounts.map((a) => getExtra(`a:${a.email}`)));

  const small: React.CSSProperties = { fontSize: 11, color: "#1B1A1F", background: "rgba(27,26,31,0.08)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 999, padding: "4px 10px", cursor: "pointer" };
  const ordersSection = (
    <section style={card}>
      <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 4px" }}>申し込み（PayPay）</h2>
      <p style={{ fontSize: 12, color: "#8A8691", margin: "0 0 10px", lineHeight: 1.7 }}>
        PayPayで、金額と注文番号の入金を確かめてから「入金を確認して反映」を押してください。反映すると、購入者にメールが届きます。取り消しはできません。
      </p>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left" }}>注文番号</th>
            <th style={{ ...th, textAlign: "left" }}>メール</th>
            <th style={{ ...th, textAlign: "left" }}>商品</th>
            <th style={th}>金額</th>
            <th style={th}>申し込み</th>
            <th style={th}></th>
          </tr>
        </thead>
        <tbody>
          {orders.length === 0 && <tr><td style={{ ...td, textAlign: "left" }} colSpan={6}>まだ、申し込みがありません。</td></tr>}
          {orders.map((o) => (
            <tr key={o.id}>
              <td style={{ ...td, textAlign: "left", fontFamily: "monospace" }}>{o.id}</td>
              <td style={{ ...td, textAlign: "left" }}>{o.email}</td>
              <td style={{ ...td, textAlign: "left" }}>{ITEMS[o.item]?.label}</td>
              <td style={td}>{yen(o.price)}</td>
              <td style={td}>{fmt(o.created)}</td>
              <td style={td}>
                {o.paidAt ? `反映済み ${fmt(o.paidAt)}` : (
                  <div style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                    <form action={confirmOrder}><input type="hidden" name="key" value={key} /><input type="hidden" name="id" value={o.id} /><button type="submit" style={small}>入金を確認して反映</button></form>
                    <form action={cancelOrder}><input type="hidden" name="key" value={key} /><input type="hidden" name="id" value={o.id} /><button type="submit" style={small}>削除</button></form>
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  const accountsSection = (
    <section style={card}>
      <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 4px" }}>Proの利用者（メールでログインする人）</h2>
      <p style={{ fontSize: 12, color: "#8A8691", margin: "0 0 10px", lineHeight: 1.7 }}>
        ここに登録したメールだけが、ログインして、Proを使えます（申し込みを反映した人も、ここに入ります）。回数は、登録した日から30日ごとに戻ります。登録を削除すると、その人は、Freeに戻ります。
      </p>
      <form action={addAccount} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        <input type="hidden" name="key" value={key} />
        <input name="email" type="email" placeholder="メールアドレス" required style={{ flex: "1 1 220px", fontSize: 13, color: "#1B1A1F", background: "rgba(27,26,31,0.06)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 10, padding: "8px 12px" }} />
        <input name="noteId" placeholder="note ID（任意）" style={{ flex: "1 1 140px", fontSize: 13, color: "#1B1A1F", background: "rgba(27,26,31,0.06)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 10, padding: "8px 12px" }} />
        <button type="submit" style={{ fontSize: 12, color: "#1B1A1F", background: "rgba(27,26,31,0.12)", border: "1px solid rgba(27,26,31,0.2)", borderRadius: 999, padding: "8px 16px", cursor: "pointer" }}>Proとして登録</button>
      </form>
      <form action={grantExtra} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12, alignItems: "center" }}>
        <input type="hidden" name="key" value={key} />
        <input name="email" type="email" placeholder="追加の回数を付けるメール" required style={{ flex: "1 1 220px", fontSize: 13, color: "#1B1A1F", background: "rgba(27,26,31,0.06)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 10, padding: "8px 12px" }} />
        <input name="n" type="number" min={1} max={40} defaultValue={4} style={{ width: 64, fontSize: 13, color: "#1B1A1F", background: "rgba(27,26,31,0.06)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 10, padding: "8px 10px" }} />
        <button type="submit" style={{ fontSize: 12, color: "#1B1A1F", background: "rgba(27,26,31,0.12)", border: "1px solid rgba(27,26,31,0.2)", borderRadius: 999, padding: "8px 16px", cursor: "pointer" }}>追加の回数を付ける（翌月末まで）</button>
      </form>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left" }}>メール</th>
            <th style={{ ...th, textAlign: "left" }}>note ID</th>
            <th style={th}>Proの期限</th>
            <th style={th}>追加の回数</th>
            <th style={th}>登録</th>
            <th style={th}>最後のログイン</th>
            <th style={th}></th>
          </tr>
        </thead>
        <tbody>
          {accounts.length === 0 && (
            <tr><td style={{ ...td, textAlign: "left" }} colSpan={7}>まだ、登録がありません。</td></tr>
          )}
          {accounts.map((a, i) => (
            <tr key={a.email}>
              <td style={{ ...td, textAlign: "left" }}>{a.email}</td>
              <td style={{ ...td, textAlign: "left" }}>{a.noteId || "—"}</td>
              <td style={td}>{a.until ? `${fmt(new Date(a.until - 60_000).toISOString())}${a.until < Date.now() ? "（切れ）" : ""}` : "期限なし"}</td>
              <td style={td}>{extras[i]}回</td>
              <td style={td}>{fmt(a.created)}</td>
              <td style={td}>{fmt(a.last)}</td>
              <td style={td}>
                <form action={removeAccount}>
                  <input type="hidden" name="key" value={key} />
                  <input type="hidden" name="email" value={a.email} />
                  <button type="submit" style={{ fontSize: 11, color: "#8A8691", background: "transparent", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>削除</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  const memberSection = (
    <section style={card}>
      <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 4px" }}>退会の確認（月に1回）</h2>
      <MemberCheck accounts={accounts.map((a) => ({ email: a.email, noteId: a.noteId ?? "" }))} adminKey={key} remove={removeAccount} />
    </section>
  );

  const ticketsSection = (
    <section style={card}>
      <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 4px" }}>回数券のキー（{TICKET_USES}回分）</h2>
      <p style={{ fontSize: 12, color: "#8A8691", margin: "0 0 10px", lineHeight: 1.7 }}>
        キーは、1回使うと無効になります。キーも、付いた回数も、発行日から3か月で切れるので、購入のたびに発行してください。同じキーを、2人に送らないでください。
      </p>
      <form action={issue} style={{ display: "flex", gap: 8, marginBottom: 12, alignItems: "center" }}>
        <input type="hidden" name="key" value={key} />
        <input name="count" type="number" min={1} max={20} defaultValue={1} aria-label="発行する枚数" style={{ width: 64, fontSize: 13, color: "#1B1A1F", background: "rgba(27,26,31,0.06)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 10, padding: "8px 10px" }} />
        <button type="submit" style={{ fontSize: 12, color: "#1B1A1F", background: "rgba(27,26,31,0.12)", border: "1px solid rgba(27,26,31,0.2)", borderRadius: 999, padding: "8px 16px", cursor: "pointer" }}>キーを発行する</button>
      </form>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr>
            <th style={{ ...th, textAlign: "left" }}>キー</th>
            <th style={th}>発行</th>
            <th style={th}>期限</th>
            <th style={{ ...th, textAlign: "left" }}>使った人</th>
            <th style={th}></th>
          </tr>
        </thead>
        <tbody>
          {tickets.length === 0 && (
            <tr><td style={{ ...td, textAlign: "left" }} colSpan={5}>まだ、発行していません。</td></tr>
          )}
          {tickets.map((t) => (
            <tr key={t.code}>
              <td style={{ ...td, textAlign: "left", fontFamily: "monospace" }}>{formatCode(t.code)}</td>
              <td style={td}>{fmt(t.created)}</td>
              <td style={td}>{fmt(new Date(t.until - 60_000).toISOString())}{t.until < Date.now() ? "（切れ）" : ""}</td>
              <td style={{ ...td, textAlign: "left" }}>{t.usedBy ? `${t.usedBy}（${fmt(t.usedAt)}）` : "未使用"}</td>
              <td style={td}>
                {!t.usedBy && (
                  <form action={revoke}>
                    <input type="hidden" name="key" value={key} />
                    <input type="hidden" name="code" value={t.code} />
                    <button type="submit" style={{ fontSize: 11, color: "#8A8691", background: "transparent", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>無効にする</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );

  const data = await readUsage(14);
  if (!data) {
    return (
      <main style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 20px 80px", display: "flex", flexDirection: "column", gap: 18 }}>
        <p style={{ margin: 0 }}>Redis に接続できません（REDIS_URL を確認してください）。</p>
        {ordersSection}
        {accountsSection}
        {memberSection}
        {ticketsSection}
      </main>
    );
  }

  const { users, daily } = data;
  const total = users.reduce(
    (a, u) => ({
      sessions: a.sessions + u.practiceSessions,
      turns: a.turns + u.practiceTurns,
      evals: a.evals + u.evals,
    }),
    { sessions: 0, turns: 0, evals: 0 }
  );

  return (
    <main style={{ maxWidth: 1000, margin: "0 auto", padding: "32px 20px 80px", display: "flex", flexDirection: "column", gap: 18 }}>
      <h1 style={{ fontSize: 26, fontWeight: 800 }}>利用状況</h1>
      <p style={{ fontSize: 12.5, color: "#8A8691", margin: 0 }}>
        利用者は、匿名のIDで区別しています。会話の内容は、記録していません。ブラウザのデータを消した人や、別の端末は、別の利用者になります。
      </p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
        {[
          ["利用者", users.length],
          ["セッション合計", total.sessions],
          ["会話ターン合計", total.turns],
          ["評価の作成", total.evals],
        ].map(([label, value]) => (
          <div key={String(label)} style={card}>
            <div style={{ fontSize: 11.5, color: "#8A8691", fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{value}</div>
          </div>
        ))}
      </div>

      <section style={card}>
        <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 8px" }}>利用者ごと（最後に使った順）</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: "left" }}>利用者ID</th>
              <th style={th}>初回</th>
              <th style={th}>最後</th>
              <th style={th}>練習 セッション</th>
              <th style={th}>練習 ターン</th>
              <th style={th}>評価</th>
              <th style={th}></th>
            </tr>
          </thead>
          <tbody>
            {users.length === 0 && (
              <tr><td style={{ ...td, textAlign: "left" }} colSpan={7}>まだ記録がありません。</td></tr>
            )}
            {users.map((u) => (
              <tr key={u.uid}>
                <td style={{ ...td, textAlign: "left", fontFamily: "monospace" }}>{u.uid}</td>
                <td style={td}>{fmt(u.first)}</td>
                <td style={td}>{fmt(u.last)}</td>
                <td style={td}>{u.practiceSessions}</td>
                <td style={td}>{u.practiceTurns}</td>
                <td style={td}>{u.evals}</td>
                <td style={td}>
                  <form action={remove}>
                    <input type="hidden" name="key" value={key} />
                    <input type="hidden" name="uid" value={u.uid} />
                    <button type="submit" style={{ fontSize: 11, color: "#8A8691", background: "transparent", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>削除</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {ordersSection}

      {accountsSection}

      {memberSection}

      {ticketsSection}

      <section style={card}>
        <h2 style={{ fontSize: 15, fontWeight: 800, margin: "0 0 8px" }}>日ごと（直近14日、日本時間）</h2>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ ...th, textAlign: "left" }}>日付</th>
              <th style={th}>利用者数</th>
              <th style={th}>セッション</th>
              <th style={th}>会話ターン</th>
              <th style={th}>評価</th>
            </tr>
          </thead>
          <tbody>
            {daily.map((d) => (
              <tr key={d.date}>
                <td style={{ ...td, textAlign: "left" }}>{d.date}</td>
                <td style={td}>{d.users}</td>
                <td style={td}>{d.sessions}</td>
                <td style={td}>{d.turns}</td>
                <td style={td}>{d.evals}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
