import type { EssayAnswers, EssayProblem, EssayResult } from "./types";

const record = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("採点結果の形式が正しくありません。");
  return value as Record<string, unknown>;
};
const text = (value: unknown, limit = 2000): string => {
  if (typeof value !== "string" || !value.trim()) throw new Error("採点結果の文章が不足しています。");
  return Array.from(value.trim()).slice(0, limit).join("");
};
const bullets = (value: unknown): string[] => {
  if (!Array.isArray(value)) throw new Error("採点結果の観点が不足しています。");
  return value.slice(0, 8).map((item) => text(item, 500));
};

// 問題側のID・配点・字数を正とし、欠損した採点は成功扱いにしない。
export function normalizeEssayResult(value: unknown, problem: EssayProblem, answers?: EssayAnswers): EssayResult {
  const raw = record(value);
  if (!Array.isArray(raw.questions) || raw.questions.length !== problem.questions.length) {
    throw new Error("設問ごとの採点が不足しています。");
  }
  const rows = raw.questions.map(record);
  return {
    questions: problem.questions.map((question) => {
      const matches = rows.filter((row) => row.id === question.id);
      if (matches.length !== 1) throw new Error("採点結果の設問が一致しません。");
      const row = matches[0];
      if (typeof row.score !== "number" || !Number.isFinite(row.score)) throw new Error("採点結果の点数が正しくありません。");
      // サーバーで一度だけ、実際の答案から未使用語句を判定し、減点します。
      const missing = problem.examBody === "jcda" && answers ? question.keywords?.filter((word) => !(answers[question.id] ?? "").includes(word)) ?? [] : [];
      const problems = bullets(row.problems);
      if (missing.length) {
        problems.splice(7);
        problems.push(`使っていない指定語句: ${missing.join(" / ")}。語句1つにつき3点、計${missing.length * 3}点を減点しました。`);
      }
      return {
        id: question.id,
        score: Math.max(0, Math.min(question.points, Math.max(0, Math.round(row.score))) - missing.length * 3),
        goodPoints: bullets(row.goodPoints),
        problems,
        correctedAnswer: text(row.correctedAnswer, question.maxChars),
      };
    }),
    overallComment: text(raw.overallComment),
  };
}
