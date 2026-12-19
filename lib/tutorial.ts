/* チュートリアル（佐藤 美咲さん・第1回）。1本道のコースで、途中の状態を localStorage に保存する */

export type TutorialStep = "welcome" | "practice" | "result" | "done";

export const TUTORIAL_STEPS: { key: TutorialStep; label: string }[] = [
  { key: "welcome", label: "はじめに" },
  { key: "practice", label: "面接" },
  { key: "result", label: "結果" },
];

export const TUTORIAL_SCENARIO_ID = "career-change";   // 佐藤 美咲さん

/** 使える機能の案内（面接を始める前の画面に出す） */
export const FEATURES = [
  { icon: "⌨️", title: "文字でも、声でも", detail: "下の欄に入力するか、マイクのボタンを押して話します。" },
  { icon: "💡", title: "困ったらヒント", detail: "ヒントのボタンを押すと、次の一言の例が出ます。" },
  { icon: "🔊", title: "相談者が声で返事", detail: "画面上のスピーカーのボタンで、音を消せます。" },
  { icon: "📝", title: "終了で評価", detail: "右上の「終了」を押すと、AIが面接を評価します。" },
];

/** 面接の中で、1つずつ出すミッション。あなたが1回話すたびに、次へ進む（例は、そのまま使える言い方） */
export const MISSIONS = [
  { title: "受けとめる", tip: "下の欄に入力するか、マイクのボタンで話せます。", detail: "相談者の言葉を、そのまま返して、受けとめましょう。", example: "「今の仕事に、モヤモヤしているのですね」" },
  { title: "気持ちを聴く", tip: "言葉に迷ったら、下の💡ボタンでヒントが出ます。", detail: "「どんなところが」「どのように」で、気持ちや背景を聴きましょう。", example: "「どんなところに、一番モヤモヤしますか」" },
  { title: "小さな一歩で終える", tip: "話し終えたら、右上の「終了」で評価に進めます。", detail: "話を短くまとめて、今日からできる小さな一歩を、一緒に決めましょう。", example: "「ここまでをまとめると…。まず、何から始められそうですか」" },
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
