import { completeJson } from "@/lib/json";
import { isStageId, stageOf } from "@/lib/stages";
import { Message, Scenario } from "@/types";

export const maxDuration = 60;

interface Raw { score?: number; headline?: string; good?: string; improve?: string; example?: string }
const str = (v: unknown, max = 400) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** 場面練習の、短い講評（その場面だけを見る）。採点の回数は使わない */
export async function POST(req: Request) {
  const { scenario, messages, stage }: { scenario: Scenario; messages: Message[]; stage: string } = await req.json();
  if (!scenario || !Array.isArray(messages) || !isStageId(stage) || stage === "full") {
    return Response.json({ error: "入力が正しくありません。" }, { status: 400 });
  }
  const st = stageOf(stage);
  // 最初の、自動で送った一言は、講評に含めない
  const log = messages
    .slice(1)
    .slice(-24)
    .map((m) => `${m.role === "user" ? "CC" : "CL"}: ${m.content}`)
    .join("\n")
    .slice(-6000);

  const prompt = `あなたは、キャリアコンサルタント国家試験の、実技（面接）試験の指導者です。受験者（CC）が、面談の一つの場面だけを練習しました。その場面について、短く講評してください。

【相談者】${scenario.clientName}（${scenario.clientRole}）
【練習した場面】${st.label}（ねらい: ${st.goal}）
【見る観点】${st.focus}

【やりとり（CC=受験者、CL=相談者）】
${log || "（やりとりがありません）"}

【講評のしかた】
- この場面のねらいに、どれだけ届いたかで、100点満点で採点する。甘くしすぎない。やりとりが2往復未満なら、40点以下
- headline: 一言（30文字以内）
- good: 良かった点（1〜2文。CCの発言を「」で引用してよい）
- improve: 次に意識すること（1〜2文。具体的に）
- example: この場面で使える、CCの言い方の例を1つ（この相談者に、実際にかけられる一言。「」は付けない。60文字以内）
- すべて日本語。Markdownは使わない

次のJSON形式のみで返答してください（他のテキストは一切含めないこと）:
{ "score": 65, "headline": "…", "good": "…", "improve": "…", "example": "…" }`;

  try {
    const raw = await completeJson<Raw>({ role: "eval", prompt, maxTokens: 1200 });
    const score = Math.round(Number(raw.score));
    if (!Number.isFinite(score)) throw new Error("点数を読み取れませんでした。");
    return Response.json({
      score: Math.max(0, Math.min(100, score)),
      headline: str(raw.headline, 60),
      good: str(raw.good),
      improve: str(raw.improve),
      example: str(raw.example, 120),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "講評を作れませんでした。";
    return Response.json({ error: message }, { status: 500 });
  }
}
