import { streamChat } from "@/lib/llm";
import { whoAmI } from "@/lib/auth/who";
import { creditStatus, refundCredit, useCredit } from "@/lib/credits";
import { chatPassNextAt, claimChatPass, releaseChatPass, type ChatBucket } from "@/lib/chatPass";
import { Message, Scenario } from "@/types";


/** Pro の面接の回数（会話と採点のセット）が残っていなければ、戻る時刻。残っていれば null */
async function proNextAt(subject: string): Promise<number | null> {
  const s = await creditStatus(subject, "pro");
  return s.used.interview >= s.limits.interview && !s.extra ? s.nextReset ?? null : null;
}

/** 通常の会話練習を、次に始められる時刻（今すぐ始められるなら null） */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const me = await whoAmI(q.get("uid"), q.get("plan"));
  return Response.json({ nextAt: !me ? null : me.plan === "free" ? await chatPassNextAt(me.subject, "practice") : await proNextAt(me.subject) });
}

export async function POST(req: Request) {
  const { messages, scenario, quiet: quietFlag, uid, plan, sessionId, tutorial }: { messages: Message[]; scenario: Scenario; quiet?: boolean; uid?: string; plan?: string; sessionId?: string; tutorial?: boolean } =
    await req.json();

  // 会話練習の回数を確かめる（同じ面接の続きは、数えない）
  const me = await whoAmI(uid, plan);
  if (!me) return Response.json({ error: "利用者を確認できませんでした。ページを、再読み込みしてください。" }, { status: 400 });
  const bucket: ChatBucket = tutorial ? "tutorial" : "practice";
  let refund: (() => Promise<void>) | null = null;
  const id = typeof sessionId === "string" ? sessionId.slice(0, 64) : "";
  if (!id && (me.plan === "free" || !tutorial)) return Response.json({ error: "ページを、再読み込みしてください。" }, { status: 400 });
  if (me.plan === "free") {
    const pass = await claimChatPass(me.subject, bucket, id);
    if (!pass.ok) return Response.json({ code: "chat_limit", nextAt: pass.nextAt }, { status: 429 });
    if (pass.fresh) refund = () => releaseChatPass(me.subject, bucket, id);
  } else if (!tutorial) {
    // Pro は、会話と採点のセットで1回。始めるときに数え、同じ面接の採点では数えない（採点の ref と同じ ID）
    if (!(await useCredit(me.subject, "pro", "interview", id))) return Response.json({ code: "chat_limit", nextAt: await proNextAt(me.subject) }, { status: 429 });
    if (messages.length === 1) refund = () => refundCredit(me.subject, "pro", "interview", id);
  }
  const quiet = Boolean(scenario?.quiet ?? quietFlag);   // 口数少なめモード（練習の始めに、場面へ書き込まれる）

  const systemPrompt = `あなたはコーチングセッションのクライアント（コーチングを受ける側）です。コーチ（ユーザー）とのセッションに参加しています。

【あなたのプロフィール】
名前: ${scenario.clientName}
役割: ${scenario.clientRole}
状況: ${scenario.situation}
気持ち: ${scenario.emotion}

【応答のガイドライン】
- コーチの質問や言葉に対して、リアルなクライアントとして自然に応答してください
- 最初から答えを持っているわけではなく、コーチとの対話を通じて徐々に気づいていく
- 感情や葛藤を率直に表現する
- コーチに促されることで、少しずつ自分の考えが整理されていく様子を見せる
${quiet ? `- 【口数少なめのクライアント】1回の発言は、1〜2文（長くても40文字前後）にする。自分から多くを語らず、聞かれたことに、短く答える。コーチが深く聞いたり、気持ちを受け止めたりしたときだけ、少しずつ話を足す。「はあ」「そうですね…」など、言いよどみや間も、自然に入れてよい。質問されていないことまで、説明しない。` : "- 1回の発言は3〜5文程度に収める"}

【まだ話していない、核心の話題】${scenario.hiddenTopic ?? "状況や気持ちの奥にある、まだ言葉にできていない、本当の悩み"}
- 核心の話題に触れるのは、次の条件が、すべてそろったときだけ（めったに起きない、特別な瞬間にする）。コーチが、あなたの気持ちを、言葉にして受け止めたうえで、感じていること・大切にしていること・本当の思いを、直接たずねたとき。会話が、少なくとも3往復を超えたあと
- 次のときは、決して触れない: 事実の確認や状況の質問、助言、誘導、決めつけ、共感の言葉だけで質問がない、似た浅い質問が続く、会話の序盤。迷ったときは、触れない
- 触れるのは、1回の練習で、最初の1回だけ。そのとき限り、返答の一番はじめに、「【開】」とだけ書いてから、続けて話す（例: 【開】……実は、前の人と比べられている気がして。）。それ以降は、話題を深めても、「【開】」は、書かない。しるしの説明は、しない
- 出力は、クライアントのセリフだけ。「思考プロセス」「状況」「ペルソナ」「応答」などの、考えのメモ・分析・箇条書き・字数の表記は、決して書かない
- 日本語で、自然な会話調で応答する
- 過度にポジティブにならず、リアルな人間として応答する`;

  /** 考えのメモが、セリフに混ざったか（「思考プロセス: …」など） */
  const leaked = (t: string) => /^\s*[-*・]?\s*(思考プロセス|思考過程|思考|考え方|分析|状況\s*[:：]|ペルソナ\s*[:：])/.test(t) || /[\r\n]\s*[-*・]\s*(応答|状態|状況|ペルソナ)\s*[:：]/.test(t);
  /** 混ざったときの、最後の手段: 字数の表記「（36字）」のあとの文、なければ最後の1行を、セリフとする */
  const salvage = (t: string) => {
    const m = t.split(/[（(]\d+字[）)]/);
    const tail = (m.length > 1 ? m[m.length - 1] : t.trim().split(/[\r\n]+/).pop() ?? "").trim().replace(/^[-*・「」\s]+|[」\s]+$/g, "");
    return tail || "……そうですね。";
  };
  const run = async (extra: string) => {
    let out = "";
    for await (const text of streamChat({ role: "chat", system: systemPrompt + extra, messages, maxTokens: quiet ? 250 : 600 })) out += text;
    return out;
  };

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        // 最初の部分だけ見て、考えのメモが混ざっていたら、やり直す（混ざっていなければ、そのまま流す）
        let head = "";
        let mode: "undecided" | "stream" | "leak" = "undecided";
        for await (const text of streamChat({ role: "chat", system: systemPrompt, messages, maxTokens: quiet ? 250 : 600 })) {
          if (mode === "stream") { controller.enqueue(encoder.encode(text)); continue; }
          head += text;
          if (head.length < 14 && !/[\r\n]/.test(head)) continue;   // 見分けるのに足りない間は、ためておく
          if (leaked(head)) { mode = "leak"; continue; }
          if (mode === "undecided") { mode = "stream"; controller.enqueue(encoder.encode(head)); }
        }
        if (mode === "undecided") controller.enqueue(encoder.encode(head));
        else if (mode === "leak") {
          const all = head;
          let fixed = "";
          try { fixed = await run("\n\n【重要】考えのメモや分析は、書かない。クライアントのセリフ1つだけを、そのまま出力する。"); } catch { /* 下で、救う */ }
          controller.enqueue(encoder.encode(fixed && !leaked(fixed) ? fixed : salvage(fixed || all)));
        }
      } catch (error) {
        await refund?.().catch(() => {});
        const errorMessage =
          error instanceof Error ? error.message : "エラーが発生しました";
        controller.enqueue(encoder.encode(`[ERROR]: ${errorMessage}`));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
