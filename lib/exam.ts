import type { ExamBody } from "@/lib/settings";

/* 面接採点の評価区分。受験する団体（キャリ協 / JCDA）の、実技（面接）試験の評価区分に合わせる */
export interface ExamCategory { name: string; rubric: string }

/** キャリ協: 評価区分は「態度」「展開」「自己評価」。
    面接の会話では、態度と展開を採点する。自己評価は、口頭試問の答え（一番気になった事・その理由・今後の展開）から出す（withSelfEvaluation） */
const COUNCIL: ExamCategory[] = [
  { name: "態度", rubric: "相談者を受容し、共感的に理解し、自己一致した態度で臨めているか。相談者が安心して話せる関係（ラポール）を作れているか。CCの価値観の押しつけ・助言の先走り・評価的な応答がないか" },
  { name: "展開", rubric: "傾聴と開いた質問で、相談者の主訴と、CCとして考える問題（見立て）を把握し、それに沿って面接を展開できているか。相談者の気づき・自己理解を促し、目標の設定や、次の一歩につなげられているか（15分程度の面接の途中であることを考慮する）" },
];

/** JCDA: 評価区分は「主訴・問題の把握」「具体的展開」「傾聴」。相談者の自己概念（自分をどう見ているか）への気づきを重く見る */
const JCDA: ExamCategory[] = [
  { name: "傾聴", rubric: "相談者の語りに、CCの枠を持ち込まずについていけているか。繰り返し・言い換え・感情の反映で、相談者が自分の経験を語り、振り返れるように関われているか" },
  { name: "主訴・問題の把握", rubric: "相談者が相談したいこと（主訴）を把握し、相談者の自己概念（自分をどう見ているか、思い込み）に目を向けて、CCとして考える問題を、語りを根拠に捉えられているか" },
  { name: "具体的展開", rubric: "相談者が、自分の経験の意味や自己概念に気づき、自分で次の一歩を考えられるように、面接を展開できているか（15分程度の面接の途中であることを考慮する）" },
];

export const examCategories = (body: ExamBody = "council"): ExamCategory[] => (body === "jcda" ? JCDA : COUNCIL);

/** キャリ協の「自己評価」: 口頭試問の各問の点数（100点満点）の平均を、10点満点にして、評価区分に加える。
    口頭試問を受けていなければ、加えない。overallScore は、加えたあとの区分の合計から、100点に換算し直す */
export function withSelfEvaluation<T extends { overallScore: number; scores: { category: string; score: number; maxScore: number; feedback: string }[] }>(
  evaluation: T,
  oral: { items: { key: string; score?: number; headline?: string; improve?: string }[] } | undefined,
  body: ExamBody,
): T {
  if (body !== "council" || !oral || evaluation.scores.some((s) => s.category === "自己評価")) return evaluation;
  const items = oral.items.filter((i) => typeof i.score === "number");
  if (items.length === 0) return evaluation;
  const avg = items.reduce((a, i) => a + (i.score as number), 0) / items.length;
  const feedback = items.map((i) => [i.headline, i.improve].filter(Boolean).join(" ")).filter(Boolean).join(" ／ ")
    || "口頭試問の答えから、採点しました。";
  const scores = [...evaluation.scores, { category: "自己評価", score: Math.round(avg / 10), maxScore: 10, feedback }];
  const max = scores.reduce((a, s) => a + s.maxScore, 0);
  const overallScore = max > 0 ? Math.round((scores.reduce((a, s) => a + s.score, 0) / max) * 100) : evaluation.overallScore;
  return { ...evaluation, scores, overallScore };
}
