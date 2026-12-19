/* チュートリアル（佐藤 美咲さん・第1回）。1本道のコースで、途中の状態を localStorage に保存する */

export type TutorialStep = "welcome" | "practice" | "result" | "done";

export const TUTORIAL_STEPS: { key: TutorialStep; label: string }[] = [
  { key: "welcome", label: "はじめに" },
  { key: "practice", label: "面接" },
  { key: "result", label: "結果" },
];

export const TUTORIAL_SCENARIO_ID = "career-change";   // 佐藤 美咲さん


/** 面接の画面で、順番に体験する3つの操作。終わると、評価結果の見方を案内する */
export const LESSONS = [
  { title: "入力方法", detail: "下の欄に入力して送信するか、マイクで話します。" },
  { title: "ヒントの出し方", detail: "💡ボタンを押すと、次の一言の例が出ます。" },
  { title: "終了方法", detail: "右上の「終了」を押すと、AIの評価が出ます。" },
];

export interface TutorialProgress {
  step: TutorialStep;
  mission: number;         // 面接中のミッション（0から）
  session?: string;        // チュートリアルの面接の ID（開始時刻）。評価のあと、結果の画面へ進めるために使う
}

const KEY = "tutorialProgress";
const DEFAULT: TutorialProgress = { step: "welcome", mission: 0 };
const STEP_KEYS: string[] = [...TUTORIAL_STEPS.map((s) => s.key), "done"];

export function getTutorial(): TutorialProgress {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw && raw.step === "model") raw.step = "practice";   // 以前の「面接の型（三層モデル）」の途中だった人は、面接へ進める（なくした）
    if (raw && raw.step === "quiz") raw.step = "practice";   // 以前の「主訴クイズ」の途中だった人は、面接へ進める（クイズは、なくした）
    if (raw && STEP_KEYS.includes(raw.step)) {
      return { step: raw.step, mission: Number.isInteger(raw.mission) ? raw.mission : 0, session: typeof raw.session === "string" ? raw.session : undefined };
    }
  } catch { /* 読めなければ、最初から */ }
  return { ...DEFAULT };
}

export function saveTutorial(patch: Partial<TutorialProgress>) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...getTutorial(), ...patch }));
  } catch { /* 保存できなくても、進められる */ }
}

export const isTutorialDone = () => getTutorial().step === "done";
