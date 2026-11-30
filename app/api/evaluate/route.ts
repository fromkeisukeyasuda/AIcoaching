import { completeJson } from "@/lib/json";
import { Message, Scenario, EvaluationResult } from "@/types";
import { sheetInstructions, SHEET_JSON_EXAMPLE, normalizeSheet } from "@/lib/sheet";
import { refundCredit, useCredit } from "@/lib/credits";
import { whoAmI } from "@/lib/auth/who";
import { examCategories } from "@/lib/exam";
import { examBodyLabel, toExamBody } from "@/lib/settings";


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
    examBody,
  }: { messages: Message[]; scenario: Scenario; previousImprovements?: string[]; uid?: string; plan?: string; sessionId?: string; tutorial?: boolean; examBody?: string } =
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

  // 評価区分は、受験する団体（キャリ協 / JCDA）に合わせる
  const body = toExamBody(examBody);
  const cats = examCategories(body);

  const prompt = `あなたは、キャリアコンサルタント国家試験（${examBodyLabel(body)}）の、実技（面接）試験の評価者です。
以下の面談（ロールプレイ）を、${examBodyLabel(body)}の評価区分に沿って採点してください。受験者（ユーザー）を「CC」、相談者を「CL」と呼びます。

【セッション情報】
相談者: ${scenario.clientName}（${scenario.clientRole}）
事例: ${scenario.description}
${prevSection}
【会話内容】
${conversation}

【評価区分（${examBodyLabel(body)}の実技・面接に合わせる）】
${cats.map((c, i) => `${i + 1}. ${c.name}: ${c.rubric}`).join("\n")}
${body === "council" ? "（キャリ協の評価区分「自己評価」は、口頭試問の答えで別に採点するので、ここでは採点しない）\n" : ""}
【採点のしかた】
- 各区分 10点満点。甘くしすぎず、会話の事実に基づいて差をつける。区分ごとの feedback には、会話の発言を「」で引用して、根拠を示す
- overallScore は、各区分の合計を100点に換算した値（合格の目安は、60点以上）
- 強み・改善点も、評価区分の言葉で書く
- 区分ごとに、advice（今後に向けたアドバイス。2〜3文。次の面談で、何を、どうするか）と、example（その区分を伸ばす、CCの言い方の例を1つ。この面談の相談者に、実際にかけられる一言。「」は付けない。60文字以内）を書く
${sheetInstructions(scenario)}
以下のJSON形式のみで返答してください（他のテキストは一切含めないこと）:
{
  "overallScore": 65,
  "summary": "全体的な評価の要約（2〜3文。合格の目安に届いているかを含める）",
  "scores": [
${cats.map((c) => `    { "category": "${c.name}", "score": 6, "maxScore": 10, "feedback": "具体的なフィードバック", "advice": "今後に向けたアドバイス", "example": "CCの言い方の例" }`).join(",\n")}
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
