import { streamChat } from "@/lib/llm";
import { Message, Scenario } from "@/types";


export async function POST(req: Request) {
  const { messages, scenario, quiet }: { messages: Message[]; scenario: Scenario; quiet?: boolean } =
    await req.json();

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
${quiet ? "- 【口数が少なめのクライアント】1回の発言は、1〜2文（長くても40文字前後）にする。自分から多くを語らず、聞かれたことに、短く答える。コーチが深く聞いたり、気持ちを受け止めたりしたときだけ、少しずつ話を足す。「はあ」「そうですね…」など、言いよどみや間も、自然に入れてよい。質問されていないことまで、説明しない" : "- 1回の発言は3〜5文程度に収める"}
- 日本語で、自然な会話調で応答する
- 過度にポジティブにならず、リアルな人間として応答する`;

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const text of streamChat({
          role: "chat",
          system: systemPrompt,
          messages: messages,
          maxTokens: quiet ? 250 : 600,
        })) {
          controller.enqueue(encoder.encode(text));
        }
      } catch (error) {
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
