import { OralKey } from "@/types";
import type { ExamBody } from "@/lib/settings";

/* 口頭試問（面接官）。質問は、受験する団体（キャリ協 / JCDA）の口頭試問でよく問われる内容に合わせる。
   キャリ協は3問、JCDA は6問。同じ内容の項目（主訴・見立て・今後の展開など）は、同じ key にして、以前の記録と、つながるようにする */
export interface OralQuestion {
  key: OralKey;
  n: string;        // ①〜⑤
  title: string;    // 項目名（振り返りシートと同じ）
  hint: string;     // 振り返りシートと同じ補足
  text: string;     // 面接官が読み上げる質問
}

/** キャリ協: 一番気になった事・その理由・今後の展開の3問 */
const COUNCIL: OralQuestion[] = [
  { key: "concern", n: "①", title: "一番気になった事", hint: "CCとして考える、相談者の問題",
    text: "今の面接で、一番気になった事は、何ですか。" },
  { key: "reason", n: "②", title: "気になった理由", hint: "相談者の語りに基づく根拠",
    text: "それが一番気になった理由を、教えてください。" },
  { key: "plan", n: "③", title: "今後の展開", hint: "この後、どう支援するか",
    text: "この面接を続けるとしたら、今後、どのように展開しますか。" },
];

/** JCDA: できたこと・できなかったこと・主訴・見立て・今後の展開・資格の活用の6問 */
const JCDA: OralQuestion[] = [
  { key: "done", n: "①", title: "できたこと", hint: "CCの関わり → 相談者の気づき",
    text: "今の面接で、できたことは、何ですか。" },
  { key: "improve", n: "②", title: "できなかったこと", hint: "やり残した点・うまくいかなかった場面",
    text: "できなかったことは、何ですか。" },
  { key: "complaint", n: "③", title: "相談者の主訴", hint: "相談者が、相談したいこと",
    text: "相談者の主訴は、何ですか。" },
  { key: "view", n: "④", title: "あなたの見立て", hint: "CCとして考える問題とその根拠",
    text: "あなたの見立てを、教えてください。" },
  { key: "plan", n: "⑤", title: "今後の展開", hint: "この後、どう支援するか",
    text: "今後、どのように展開していきますか。" },
  { key: "career", n: "⑥", title: "資格の活用", hint: "キャリアコンサルタントとして、どう活かすか",
    text: "キャリアコンサルタントの資格を、どのように活用していきますか。" },
];

export const oralQuestions = (body: ExamBody = "council"): OralQuestion[] => (body === "jcda" ? JCDA : COUNCIL);

/** 項目名・補足の表示用（ふりかえりなど）。両方の団体の項目をまとめる（同じ項目は、JCDA の表記） */
export const ORAL_QUESTIONS: OralQuestion[] = [...JCDA, ...COUNCIL.filter((q) => !JCDA.some((j) => j.key === q.key))];

/** 面接官が読み上げる、質問の文（最初・最後の質問であることを添える） */
export function spokenQuestion(i: number, questions: OralQuestion[] = COUNCIL, total: number = questions.length): string {
  const lead = i === 0 ? "最初の質問です。" : i === total - 1 ? "最後の質問です。" : "次の質問です。";
  return lead + questions[i].text;
}

export const oralIntro = (n: number = COUNCIL.length) =>
  `これから、口頭試問を始めます。今回の面接について、${n}つの質問をします。落ち着いて、お答えください。`;
export const ORAL_OUTRO = "以上で、口頭試問を終わります。お疲れさまでした。評価をまとめますので、少しお待ちください。";

/** 面接官の見た目と声 */
export const INTERVIEWER_IMAGE = "/characters/interviewer.webp?v=2";
export const INTERVIEWER_VOICE_PREFS = ["中部つるぎ"];
export const INTERVIEWER_NAME = "面接官";

/** 評価の観点（項目ごと）。面接官（AI）への指示に使う */
const RUBRIC_COUNCIL: Partial<Record<OralKey, string>> = {
  concern: "相談者の主訴（相談者が訴えていること）をそのまま繰り返すのではなく、CCとして考える相談者の問題（自己理解の不足、仕事理解の不足、思い込み、意思決定の課題など）を、一つに絞って、簡潔に言えているか",
  reason: "一番気になった事の理由を、面接での相談者の具体的な語り（言葉・様子）を根拠にして、筋道立てて説明できているか。決めつけず、仮説として述べているか",
  plan: "今後の展開（関係の継続、問題の共有、目標の設定、方策の実行）が、一番気になった事と一貫していて、具体的か。相談者の主体性を大切にしているか",
};
const RUBRIC_JCDA: Partial<Record<OralKey, string>> = {
  done: "CCの具体的な関わり（傾聴・繰り返し・感情の反映・問いなど）と、それによる相談者の語りや気づきの変化を、会話の事実に沿って説明できているか",
  improve: "うまくいかなかった場面（相談者の語りを止めた・CCの枠で進めたなど）を、具体的に自己認識できているか。次にどう関わるかまで、言えているか",
  complaint: "相談者が相談したいこと（主訴）を、相談者の言葉に沿って、簡潔に説明できているか",
  view: "相談者の主訴とは区別して、CCとして考える問題を、相談者の自己概念（自分をどう見ているか、思い込み）にも目を向けて、語りを根拠に、仮説として説明できているか。決めつけていないか",
  plan: "今後の展開が、見立てと一貫していて、具体的か。相談者が、自分の経験を振り返り、自分で次の一歩を考えられるように支える展開になっているか",
  career: "キャリアコンサルタントとしての役割を理解したうえで、資格を活かす具体的な場面（職場・地域・支援の対象など）と、学び続ける姿勢（自己研鑽・倫理）を、自分の言葉で述べられているか",
};
const RUBRIC_FALLBACK: Record<OralKey, string> = { ...RUBRIC_COUNCIL, ...RUBRIC_JCDA } as Record<OralKey, string>;
/** 項目の評価の観点。団体の観点がなければ、もう一方の団体の観点を使う */
export const oralRubric = (body: ExamBody, key: OralKey): string =>
  (body === "jcda" ? RUBRIC_JCDA : RUBRIC_COUNCIL)[key] ?? RUBRIC_FALLBACK[key] ?? "質問に、会話の事実に基づいて、具体的に答えられているか";
export const isOralKey = (k: unknown): k is OralKey => typeof k === "string" && k in RUBRIC_FALLBACK;
