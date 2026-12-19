import { ReflectionSheet, Scenario } from "@/types";
import type { ExamBody } from "@/lib/settings";

/** プロンプトに差し込む「振り返りシート」の作成指示 */
export function sheetInstructions(scenario: Scenario, body: ExamBody = "council"): string {
  const matrix = body === "jcda"
    ? `- 口頭試問の5問（①できたこと／②改善点／③主訴／④見立て／⑤今後の面接方針）が、一つのストーリーとして整合するように書く。
  できたこと（done）は「CCの介入→クライエントの気づき」の因果、改善点（improve）はどの感情にもう一歩丁寧に寄り添えたか、主訴（complaint）は「客観的事実＋主観的苦悩・葛藤」、見立て（view）は自己概念の揺らぎや役割過剰適応などの心理的課題、今後の面接方針（plan）はスモールステップの行動変容で書く。`
    : `- 口頭試問の3問（①一番気になった事／②気になった理由／③今後の展開）が、一つのストーリーとして整合するように書く。
  一番気になった事（concern）は、主訴の繰り返しではなく、CCとして考える相談者の問題を一つ。気になった理由（reason）は、相談者の語りを根拠にする。今後の展開（plan）は、気になった事と一貫した、具体的な支援で書く。`;
  return `
【振り返りシートの作成】
会話を、キャリアコンサルティングの実技試験対策の観点で振り返るシートにまとめてください。コーチ（ユーザー）の発言を「CC」と呼びます。

${matrix}
- キークエスチョン: 実際の会話で、クライエントの視座を動かした可能性が高いCCの問いを最大3つ。 question は会話の発言を、そのまま抜粋する（60文字以内）。
- 事実の裏づけがないことは書かない。クライエントの背景は「${scenario.clientName}（${scenario.clientRole}）／${scenario.description}」を参考にする。
`;
}

export const sheetJsonExample = (body: ExamBody = "council") => `{
    "situation": "相談場面・導入状況（例：定期面接、初対面、警戒あり）",
    "oral": ${body === "jcda" ? `{
      "complaint": "③主訴（客観的事実＋主観的苦悩・葛藤）",
      "view": "④見立て（心理的課題・自己概念）",
      "done": "①できたこと（介入→気づき）",
      "improve": "②改善点（やり残した点・もう一歩寄り添えた感情）",
      "plan": "⑤今後の面接方針（次回以降の具体的支援・スモールステップ）"
    }` : `{
      "concern": "①一番気になった事（CCとして考える相談者の問題）",
      "reason": "②気になった理由（相談者の語りに基づく根拠）",
      "plan": "③今後の展開（次回以降の具体的支援）"
    }`},
    "consistency": "${body === "jcda" ? 5 : 3}問がひとつの筋として整合しているかの所見（1〜2文）",
    "keyQuestions": [ { "label": "核心に触れた問い", "question": "会話から抜粋したCCの問い", "effect": "その問いで起きた変化" } ],
    "nextTheme": "次回に持ち越す実践テーマ（1文）"
  }`;

const str = (v: unknown, d = ""): string => (typeof v === "string" ? v : d);

/** AIの出力を、画面で安全に使える形に整える */
export function normalizeSheet(raw: unknown): ReflectionSheet | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const o = r.oral ?? {};
  return {
    situation: str(r.situation),
    layers: { role: "", action: "", being: "" },   // 三層モデル・面接プロセス分析は、作らない（以前の記録のために、項目だけ残す）
    phases: [],
    oral: { complaint: str(o.complaint), view: str(o.view), done: str(o.done), improve: str(o.improve), plan: str(o.plan), concern: str(o.concern), reason: str(o.reason) },
    consistency: str(r.consistency),
    keyQuestions: (Array.isArray(r.keyQuestions) ? r.keyQuestions : [])
      .slice(0, 3)
      .map((k: any) => ({ label: str(k?.label), question: str(k?.question), effect: str(k?.effect) })) // eslint-disable-line @typescript-eslint/no-explicit-any
      .filter((k: { question: string }) => k.question),
    nextTheme: str(r.nextTheme),
  };
}
