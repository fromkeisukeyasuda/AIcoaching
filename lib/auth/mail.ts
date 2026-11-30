/* ログイン用リンクの、メール送信。Resend（https://resend.com）の API を使う。
   環境変数: RESEND_API_KEY（API キー）、MAIL_FROM（送信元。例: RoleMate <login@example.com>）
   未設定の開発環境では、メールを送らず、リンクを、サーバーのログと、応答に出す */

export interface SendResult { sent: boolean; devLink?: string; error?: string }

export async function sendLoginLink(email: string, link: string): Promise<SendResult> {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[dev] ログイン用リンク（${email}）: ${link}`);
      return { sent: false, devLink: link };
    }
    return { sent: false, error: "メールの送信が、まだ、設定されていません。" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "RoleMate のログインリンク",
        text: `RoleMate にログインするには、次のリンクを開いてください（15分間、1回だけ有効です）。\n\n${link}\n\n心当たりがない場合は、このメールを無視してください。`,
      }),
    });
    if (!res.ok) return { sent: false, error: "メールを送れませんでした。しばらくして、もう一度、お試しください。" };
    return { sent: true };
  } catch {
    return { sent: false, error: "メールを送れませんでした。しばらくして、もう一度、お試しください。" };
  }
}
