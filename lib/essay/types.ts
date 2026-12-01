export interface EssayQuestion {
  id: string;
  label: string;
  prompt: string;
  lines: 2 | 3 | 5;
  maxChars: number;
  points: number;
  modelAnswer: string;
  rubric: string[];
  group?: { id: string; label: string; prompt: string };
  keywords?: string[];
}

interface EssayProblemBase {
  id: string;
  title: string;
  level: "基礎" | "標準" | "応用";
  summary: string;
  questions: EssayQuestion[];
}

export type CouncilParagraph = { kind: "cl"; text: string } | { kind: "cc"; text: string; underline?: true };
export interface CouncilProblem extends EssayProblemBase {
  examBody: "council";
  client: { profile: string; background: string; family: string };
  interview: string;
  paragraphs: CouncilParagraph[];
  impression: string;
}
export interface JcdaLine { speaker: "CL" | "CCt"; no: number; text: string }
export interface JcdaProblem extends EssayProblemBase {
  examBody: "jcda";
  clientInfo: string[];
  counselorInfo: string;
  common: JcdaLine[];
  laterA: JcdaLine[];
  laterB: JcdaLine[];
}
export type EssayProblem = CouncilProblem | JcdaProblem;

export type EssayAnswers = Record<string, string>;
export interface EssayFeedback {
  id: string;
  score: number;
  goodPoints: string[];
  problems: string[];
  correctedAnswer: string;
}
export interface EssayResult {
  questions: EssayFeedback[];
  overallComment: string;
}
export interface EssayAttempt {
  id: string;
  problemId: string;
  createdAt: string;
  answers: EssayAnswers;
  result: EssayResult;
}

// 改行・空白・句読点も、それぞれ1文字として数える。
export const countChars = (text: string) => Array.from(text).length;
