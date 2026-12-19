import { completeJson } from "@/lib/json";
import { Message, Scenario } from "@/types";
import { sheetInstructions, sheetJsonExample, normalizeSheet } from "@/lib/sheet";
import { toExamBody } from "@/lib/settings";


export const maxDuration = 120; // 評価は、長い会話だと1分近くかかる

export async function POST(req: Request) {
  const { messages, scenario, examBody }: { messages: Message[]; scenario: Scenario; examBody?: string } = await req.json();
  const body = toExamBody(examBody);

  const conversation = messages
    .filter((m) => m.content.trim())
    .map((m) => `${m.role === "user" ? "CC" : scenario.clientName}: ${m.content}`)
    .join("\n\n");

  if (!conversation) {
    return Response.json({ error: "会話が空のため、シートを作成できません。" }, { status: 400 });
  }

  const prompt = `以下は、キャリアコンサルティングのロールプレイの会話です。
${sheetInstructions(scenario, body)}
【会話内容】
${conversation}

次のJSON形式のみで返答してください（他のテキストは一切含めないこと）:
${sheetJsonExample(body)}`;

  try {
    const sheet = normalizeSheet(await completeJson({ role: "eval", prompt, maxTokens: 6000 }));
    if (!sheet) throw new Error("シートの形式が正しくありません");
    return Response.json(sheet);
  } catch (error) {
    const message = error instanceof Error ? error.message : "シートの作成に失敗しました";
    return Response.json({ error: message }, { status: 500 });
  }
}
