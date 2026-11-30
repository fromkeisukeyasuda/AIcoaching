import { completeJson } from "@/lib/json";
import { Message, Scenario, EvaluationResult } from "@/types";
import { sheetInstructions, SHEET_JSON_EXAMPLE, normalizeSheet } from "@/lib/sheet";
import { refundCredit, useCredit } from "@/lib/credits";
import { whoAmI } from "@/lib/auth/who";


export const maxDuration = 120; // 評価は、長い会話だと1分近くかかる

export async function POST(req: Request) {
  const {
    messages,
    scenario,
    previousImprovements = [],
    uid,
    plan: clientPlan,
    sessionId,
    tutorial = false,
  }: { messages: Message[]; scenario: Scenario; previousImprovements?: string[]; uid?: string; plan?: string; sessionId?: string; tutorial?: boolean } =
    await req.json();

  // 面接採点のクレジットを、1回使う（同じ練習のやり直しは、数えない。チュートリアルの面談は、数えない）
  const me = tutorial ? null : await whoAmI(uid, clientPlan);
  const ref = typeof sessionId === "string" ? sessionId.slice(0, 64) : undefined;
  if (!tutorial) {
    if (!me) return Response.json({ error: "利用者を確認できませんでした。ページを、再読み込みしてください。" }, { status: 400 });
    if (!(await useCredit(me.subject, me.plan, "interview", ref))) {
      return Response.json({ error: "面接採点の回数を、使い切りました。", code: "no_credit" }, { status: 402 });
    }
  }

  const conversation = messages
    .map((m) => `${m.role === "user" ? "コーチ" : scenario.clientName}: ${m.content}`)
    .join("\n\n");

  const hasPrev = previousImprovements.length > 0;

  const prevSection = hasPrev
    ? `\n【前回セッションの改善点（今回のセッションで対応できたか必ず確認すること）】\n${previousImprovements
        .map((item, i) => `${i + 1}. ${item}`)
        .join("\n")}\n`
    : "";

  const prevJsonField = hasPrev
    ? `,\n  "previousImprovementsReview": [\n${previousImprovements
        .map(
          (item) =>
            `    { "item": ${JSON.stringify(item)}, "addressed": true, "comment": "今回の対応についての具体的なコメント" }`
        )
        .join(",\n")}\n  ]`
    : "";

  const prompt = `以下のコーチングセッションの会話を分析し、コーチのスキルを評価してください。

【セッション情報】
クライアント: ${scenario.clientName}（${scenario.clientRole}）
シナリオ: ${scenario.description}
${prevSection}
【会話内容】
${conversation}

【評価基準】
1. 傾聴力: クライアントの言葉をしっかり聞き、理解を示せているか
2. 質問力: オープンクエスチョンや深掘り質問を効果的に使えているか
3. 共感力: クライアントの感情に寄り添い、安心感を与えられているか
4. 目標設定支援: クライアントが自分の目標を明確にする手助けができているか
5. アクション促進: 具体的な行動につながる対話ができているか
${sheetInstructions(scenario)}
以下のJSON形式のみで返答してください（他のテキストは一切含めないこと）:
{
  "overallScore": 75,
  "summary": "全体的な評価の要約（2〜3文）",
  "scores": [
    { "category": "傾聴力", "score": 8, "maxScore": 10, "feedback": "具体的なフィードバック" },
    { "category": "質問力", "score": 7, "maxScore": 10, "feedback": "具体的なフィードバック" },
    { "category": "共感力", "score": 8, "maxScore": 10, "feedback": "具体的なフィードバック" },
    { "category": "目標設定支援", "score": 6, "maxScore": 10, "feedback": "具体的なフィードバック" },
    { "category": "アクション促進", "score": 6, "maxScore": 10, "feedback": "具体的なフィードバック" }
  ],
  "strengths": ["強みの具体例1", "強みの具体例2", "強みの具体例3"],
  "improvements": ["改善点の具体例1", "改善点の具体例2"],
  "nextSteps": "次の練習に向けた具体的なアドバイス（2〜3文）",
  "sheet": ${SHEET_JSON_EXAMPLE}${prevJsonField}
}`;

  try {
    const result = await completeJson<EvaluationResult>({ role: "eval", prompt, maxTokens: 8000 });
    result.sheet = normalizeSheet(result.sheet);

    return Response.json(result);
  } catch (error) {
    if (me) await refundCredit(me.subject, me.plan, "interview", ref);   // 採点できなかったときは、1回を戻す
    let message = "評価の取得に失敗しました";
    if (error instanceof Error) {
      const raw = error.message;
      if (raw.includes("credit balance is too low") || raw.includes("credit_balance")) {
        message = "APIクレジットが不足しています。Anthropic コンソールでクレジットを追加してください。";
      } else if (raw.includes("invalid_request_error") || raw.includes("authentication")) {
        message = "API キーまたはリクエストに問題があります。設定を確認してください。";
      } else if (raw.includes("rate_limit")) {
        message = "リクエストが多すぎます。少し時間をおいてから再度お試しください。";
      } else {
        message = raw.replace(/^\d{3}\s*\{[\s\S]*?\}\s*/, "").trim() || raw;
      }
    }
    return Response.json({ error: message }, { status: 500 });
  }
}
