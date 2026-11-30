export interface EssayQuestion {
  id: string;
  prompt: string;
  maxChars: number;
  points: number;
  modelAnswer: string;
  rubric: string[];
}

export interface EssayProblem {
  id: string;
  title: string;
  level: string;
  summary: string;
  transcript: { no: number; speaker: "CL" | "CC"; text: string }[];
  questions: EssayQuestion[];
}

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
