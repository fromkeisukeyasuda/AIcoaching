import { getEssayProblem } from "./problems";
import { normalizeEssayResult } from "./normalize";
import type { EssayAnswers, EssayAttempt } from "./types";

export interface EssayDraft {
  answers: EssayAnswers;
  attemptId: string;
  pending: boolean;
}
export const draftKey = (id: string) => `essayDraft:${id}`;

export function readEssayHistory(): EssayAttempt[] {
  try {
    const values: unknown = JSON.parse(localStorage.getItem("essayHistory") ?? "[]");
    if (!Array.isArray(values)) return [];
    return values.slice(0, 50).flatMap((value): EssayAttempt[] => {
      try {
        const problem = getEssayProblem(value.problemId);
        if (!problem || typeof value.id !== "string" || typeof value.createdAt !== "string" || !Number.isFinite(Date.parse(value.createdAt))) return [];
        if (!value.answers || problem.questions.some((q) => typeof value.answers[q.id] !== "string")) return [];
        return [{ id: value.id, problemId: problem.id, createdAt: value.createdAt, answers: value.answers, result: normalizeEssayResult(value.result, problem) }];
      } catch { return []; }
    });
  } catch { return []; }
}

export function saveEssayAttempt(attempt: EssayAttempt) {
  const history = readEssayHistory().filter((item) => item.id !== attempt.id);
  localStorage.setItem("essayHistory", JSON.stringify([attempt, ...history].slice(0, 50)));
}

export function readEssayDraft(id: string): EssayDraft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey(id)) ?? "null");
    const problem = getEssayProblem(id);
    if (!draft || !problem || typeof draft.attemptId !== "string" || !draft.answers || typeof draft.answers !== "object") return null;
    const answers = Object.fromEntries(problem.questions.map((q) => [q.id, typeof draft.answers[q.id] === "string" ? draft.answers[q.id] : ""]));
    return { answers, attemptId: draft.attemptId, pending: draft.pending === true };
  } catch { return null; }
}
