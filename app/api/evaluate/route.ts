import { completeJson } from "@/lib/json";
import { Message, Scenario, EvaluationResult } from "@/types";
import { sheetInstructions, sheetJsonExample, normalizeSheet } from "@/lib/sheet";
import { refundCredit, useCredit } from "@/lib/credits";
import { whoAmI } from "@/lib/auth/who";
import { interviewCategories, oralCategoryName } from "@/lib/exam";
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

  // 面接採点のクレジットを、1回使う（同じ練習のやり直しは、数えない。チュートリアルの面接は、数えない）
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
  const cats = interviewCategories(body);

  const prompt = `あなたは、キャリアコンサルタント国家試験（${examBodyLabel(body)}）の、実技（面接）試験の評価者です。
以下の面接（ロールプレイ）を、${examBodyLabel(body)}の評価区分に沿って採点してください。受験者（ユーザー）を「CC」、相談者を「CL」と呼びます。

【セッション情報】
相談者: ${scenario.clientName}（${scenario.clientRole}）
事例: ${scenario.description}
${prevSection}
【会話内容】
${conversation}

【評価区分（${examBodyLabel(body)}の実技・面接に合わせる）】
${cats.map((c, i) => `${i + 1}. ${c.name}: ${c.rubric}`).join("\n")}
（評価区分「${oralCategoryName(body)}」は、口頭試問の答えで別に採点するので、ここでは採点しない）
${scenario.quiet ? `【口数少なめモードの練習】
この練習の相談者は、口数が少ないクライアントでした。相談者には、まだ話していない、次の核心の話題がありました。
核心の話題: ${scenario.hiddenTopic ?? "（状況や気持ちの奥にある、本当の悩み）"}
会話の中で、相談者が、この話題（またはその内容）を、実際に話したかを判定してください（opened）。
- 話した場合: どのコーチの発言（「」で引用）が、話題を開いたか。なぜ、心に響いたか
- 話さなかった場合: 問いが届かなかった理由（事実の確認が中心、助言や誘導、気持ちへの寄り添いの不足など）と、この相談者に届いたと思われる問いの例（そのまま言える形）
評価区分の採点にも、この結果（相談者の本音に近づけたか）を、反映してください。

` : ""}【採点のしかた】
- 各区分 10点満点の整数で、会話の事実だけに基づいて採点する。決まった点数に寄せず、良い応答には高い点を、足りない応答には低い点を、はっきりつける
- 目安: 9〜10＝模範的（相談者の感情・事実を正確に受け止め、気づきを促す応答が続いている） / 7〜8＝適切（大きな問題なく、概ね区分の観点を満たしている） / 5〜6＝基本はできているが、助言の先走りや、受け止めの浅さなど、課題が目立つ / 3〜4＝課題が多い / 0〜2＝観点がほとんど満たされていない
- 区分ごとの feedback には、会話の発言を「」で引用して、根拠を示す。減点した場合は、どの発言の何が足りなかったかを、書く
- overallScore は、各区分の合計を100点に換算した値（合格の目安は、60点以上）
- 強み・改善点も、評価区分の言葉で書く
- 区分ごとに、advice（今後に向けたアドバイス。2〜3文。次の面接で、何を、どうするか）と、example（その区分を伸ばす、CCの言い方の例を1つ。この面接の相談者に、実際にかけられる一言。「」は付けない。60文字以内）を書く
${sheetInstructions(scenario, body)}
以下のJSON形式のみで返答してください（他のテキストは一切含めないこと）:
{
  "overallScore": <0〜100の整数>,
  "summary": "全体的な評価の要約（2〜3文。合格の目安に届いているかを含める）",
  "scores": [
${cats.map((c) => `    { "category": "${c.name}", "score": <0〜10の整数>, "maxScore": 10, "feedback": "具体的なフィードバック", "advice": "今後に向けたアドバイス", "example": "CCの言い方の例" }`).join(",\n")}
  ],
  "strengths": ["強みの具体例1", "強みの具体例2", "強みの具体例3"],
  "improvements": ["改善点の具体例1", "改善点の具体例2"],
  "nextSteps": "次の練習に向けた具体的なアドバイス（2〜3文）",${scenario.quiet ? `
  "quietReview": { "topic": "核心の話題（1文）", "opened": true または false, "comment": "上の指示に沿った、具体的なコメント（2〜4文）" },` : ""}
  "sheet": ${sheetJsonExample(body)}${prevJsonField}
}`;

  try {
    const result = await completeJson<EvaluationResult>({ role: "eval", prompt, maxTokens: 8000 });
    result.sheet = normalizeSheet(result.sheet);
    // 区分の点数は、10点満点にそろえる（AI が、満点の項目を省くことがある）
    result.scores = (Array.isArray(result.scores) ? result.scores : []).map((s) => ({ ...s, score: Math.max(0, Math.min(10, Math.round(parseFloat(String(s.score)) || 0))), maxScore: 10 }));
    // 口数少なめモード: 話題にたどり着けたかを、整えて返す。たどり着けなかったときは、改善点の先頭にも入れる
    if (scenario.quiet) {
      const q = (result as { quietReview?: { topic?: unknown; opened?: unknown; comment?: unknown } }).quietReview;
      const comment = typeof q?.comment === "string" ? q.comment.trim() : "";
      if (q && comment) {
        result.quietReview = { topic: scenario.hiddenTopic ?? (typeof q.topic === "string" ? q.topic : ""), opened: q.opened === true, comment };
        if (!result.quietReview.opened) result.improvements = [`相談者の核心の話題に、たどり着けませんでした。${comment}`, ...(Array.isArray(result.improvements) ? result.improvements : [])];
      } else delete (result as { quietReview?: unknown }).quietReview;
    } else delete (result as { quietReview?: unknown }).quietReview;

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
