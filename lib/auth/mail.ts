/* ログイン用リンクの、メール送信。次のどちらかを使う（両方あれば、Gmail）。
   1. Gmail（独自ドメインが不要）: GMAIL_USER（送信に使う Gmail のアドレス）、GMAIL_APP_PASSWORD（Google の「アプリ パスワード」16文字）
   2. Resend（独自ドメインが必要）: RESEND_API_KEY（API キー）、MAIL_FROM（送信元。例: RoleMate <login@example.com>）
   どちらも未設定の開発環境では、メールを送らず、リンクを、サーバーのログと、応答に出す */

import nodemailer from "nodemailer";

export interface SendResult { sent: boolean; devLink?: string; error?: string }

const SUBJECT = "RoleMate のログインコードとリンク";
const body = (link: string, code: string) =>
  `RoleMate のログイン用コード: ${code}\n\nホーム画面のアプリで使う場合は、アプリの画面にこのコードを入力してください。\n\nブラウザで使う場合は、次のリンクを開いてもログインできます。\n${link}\n\nコードもリンクも、15分間、1回だけ有効です。コードは、他の人に教えないでください。\n心当たりがない場合は、このメールを無視してください。`;
const FAILED = "メールを送れませんでした。しばらくして、もう一度、お試しください。";

export async function sendLoginLink(email: string, link: string, code: string): Promise<SendResult> {
  return sendMail(email, SUBJECT, body(link, code), link);
}

/** メールを送る。メールの設定がない開発環境では、内容をログに出す（devLink は、そのとき返す） */
export async function sendMail(email: string, subject: string, text: string, devLink?: string): Promise<SendResult> {
  const gmailUser = process.env.GMAIL_USER?.trim();
  const gmailPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");   // Google の画面では4文字ごとに空白が入る
  if (gmailUser && gmailPass) {
    try {
      const transport = nodemailer.createTransport({
        service: "gmail",
        auth: { user: gmailUser, pass: gmailPass },
        connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
      });
      await transport.sendMail({ from: { name: "RoleMate", address: gmailUser }, to: email, subject, text });
      return { sent: true };
    } catch (e) {
      console.error("[mail] Gmail で送れませんでした:", e instanceof Error ? e.message : e);
      return { sent: false, error: FAILED };
    }
  }

  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.MAIL_FROM?.trim();
  if (!key || !from) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[dev] メール（${email}）${subject}\n${text}`);
      return { sent: false, devLink };
    }
    return { sent: false, error: "メールの送信が、まだ、設定されていません。" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [email], subject, text }),
    });
    if (!res.ok) return { sent: false, error: FAILED };
    return { sent: true };
  } catch {
    return { sent: false, error: FAILED };
  }
}
