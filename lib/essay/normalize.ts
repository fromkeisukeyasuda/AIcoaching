import type { EssayProblem, EssayResult } from "./types";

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
export function normalizeEssayResult(value: unknown, problem: EssayProblem): EssayResult {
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
      return {
        id: question.id,
        score: Math.min(question.points, Math.max(0, Math.round(row.score))),
        goodPoints: bullets(row.goodPoints),
        problems: bullets(row.problems),
        correctedAnswer: text(row.correctedAnswer, question.maxChars),
      };
    }),
    overallComment: text(raw.overallComment),
  };
}
