import { SessionRecord } from "@/types";

/* 面接スキルの診断。練習後の評価・口頭試問の採点を、6つのスキル（0〜100）にまとめる。
   会話の内容は使わない（端末内の、点数だけで計算する） */

export type SkillKey = "listening" | "empathy" | "question" | "complaint" | "assessment" | "support";

export interface SkillAxis {
  key: SkillKey;
  label: string;
  value: number | null;      // 今回（最新の記録）。測定できていないときは null
  average: number | null;    // これまでの平均（最新を除く）
  source: "評価" | "口頭試問" | null;
}

export interface SkillAdvice {
  key: SkillKey;
  label: string;
  tip: string;
  cta: { label: string; href: string };
}

const SKILLS: { key: SkillKey; label: string }[] = [
  { key: "listening", label: "傾聴" },
  { key: "empathy", label: "共感" },
  { key: "question", label: "質問" },
  { key: "complaint", label: "主訴把握" },
  { key: "assessment", label: "見立て" },
  { key: "support", label: "支援・方針" },
];

const ADVICE: Record<SkillKey, Omit<SkillAdvice, "key" | "label">> = {
  listening: { tip: "相手の言葉をそのまま返したり、短く要約したりしてから、次の問いに進む練習をしましょう。", cta: { label: "面接を練習する", href: "/session" } },
  empathy: { tip: "出来事だけでなく、そのときの気持ちの言葉を拾って返す練習をしましょう。", cta: { label: "面接を練習する", href: "/session" } },
  question: { tip: "「どんなところが一番気になりますか」のような、答えを広げる問いを増やしてみましょう。", cta: { label: "面接を練習する", href: "/session" } },
  complaint: { tip: "客観的な事実と、主観的な苦悩を分けて捉える練習が、効果的です。面接のあと、口頭試問で、主訴を言葉にしてみましょう。", cta: { label: "面接を練習する", href: "/session" } },
  assessment: { tip: "語りの根拠から、相談者の問題を仮説として立てる練習が、効果的です。面接のあと、口頭試問で、見立てを言葉にしてみましょう。", cta: { label: "面接を練習する", href: "/session" } },
  support: { tip: "面接の終盤で、小さな一歩を一緒に決めて終える練習をしましょう。", cta: { label: "面接を練習する", href: "/session" } },
};

/** ホームに出す、今日のチャレンジ（練習の前に、意識することを一言で決める） */
export interface Challenge {
  label: string;          // 「質問」など
  title: string;          // 一言
  value: number | null;   // いまの目安（点）
}

const CHALLENGES: Record<SkillKey, string> = {
  listening: "相手の言葉を、そのまま返す",
  empathy: "気持ちの言葉を拾う",
  question: "開いた問いを使う",
  complaint: "事実と感情を分けて聴く",
  assessment: "語りから仮説を持つ",
  support: "小さな一歩で終える",
};

const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** 評価のカテゴリ名の、ゆれに耐えるよう、含まれる語で振り分ける */
function fromEvaluation(r: SessionRecord): Partial<Record<SkillKey, number>> {
  const pick = (re: RegExp) => {
    const hits = r.evaluation.scores.filter((s) => re.test(s.category) && s.maxScore > 0);
    return avg(hits.map((s) => (s.score / s.maxScore) * 100));
  };
  const out: Partial<Record<SkillKey, number>> = {};
  // 団体ごとの評価区分（キャリ協: 態度・展開・自己評価 / JCDA: 傾聴・主訴・問題の把握・具体的展開）と、
  // 以前の区分（傾聴力・共感力・質問力・目標設定支援・アクション促進）の、どれでも読む。
  // キャリ協は区分が大きいので、傾聴は態度で、質問・支援は展開で代える。JCDA には態度がないので、共感は傾聴で代える
  const attitude = pick(/態度/), develop = pick(/^展開$/);
  const l = pick(/傾聴|関係構築/) ?? attitude;
  const q = pick(/質問|問題把握|問題の把握/) ?? develop;
  const s = pick(/目標|アクション|行動|支援|具体的展開/) ?? develop;
  const e = pick(/共感/) ?? attitude ?? l;
  if (l !== null) out.listening = l;
  if (e !== null) out.empathy = e;
  if (q !== null) out.question = q;
  if (s !== null) out.support = s;
  return out;
}

function fromOral(r: SessionRecord): Partial<Record<SkillKey, number>> {
  const out: Partial<Record<SkillKey, number>> = {};
  const score = (key: string) => r.oral?.items.find((i) => i.key === key)?.score;
  const c = score("complaint");
  // 見立て: JCDA は「あなたの見立て」、キャリ協は「一番気になった事」と「その理由」の平均
  const cr = [score("concern"), score("reason")].filter((x): x is number => typeof x === "number");
  const v = score("view") ?? (cr.length ? Math.round(cr.reduce((a, b) => a + b, 0) / cr.length) : undefined);
  if (typeof c === "number") out.complaint = c;
  if (typeof v === "number") out.assessment = v;
  return out;
}

/** records は新しい順。最新の記録を「今回」、それ以前の平均を「これまで」とする */
export function computeSkills(records: SessionRecord[]): { axes: SkillAxis[]; advice: SkillAdvice | null; hint: string | null } {
  const perRecord = records.map((r) => ({ ...fromOral(r), ...fromEvaluation(r) }));

  const axes: SkillAxis[] = SKILLS.map(({ key, label }) => {
    // 今回: 最新の記録にあればそれ。なければ、直近の記録（口頭試問は毎回受けるとは限らない）
    const idx = perRecord.findIndex((p) => typeof p[key] === "number");
    let value: number | null = null;
    let source: SkillAxis["source"] = null;
    if (idx >= 0) {
      value = perRecord[idx][key]!;
      source = key === "complaint" || key === "assessment" ? "口頭試問" : "評価";
    }
    const earlier = idx >= 0 ? perRecord.slice(idx + 1).map((p) => p[key]).filter((x): x is number => typeof x === "number") : [];
    return { key, label, value, average: avg(earlier), source };
  });

  const measured = axes.filter((a) => a.value !== null) as (SkillAxis & { value: number })[];
  let advice: SkillAdvice | null = null;
  if (measured.length > 0) {
    const weakest = measured.reduce((m, a) => (a.value < m.value ? a : m));
    const base = ADVICE[weakest.key];
    // 次回のチャレンジ: そのチャレンジを意識した面接へ
    const cta = { label: `面接で「${CHALLENGES[weakest.key]}」に挑戦`, href: "/session" };
    advice = { key: weakest.key, label: weakest.label, ...base, cta };
  }
  const unmeasured = axes.filter((a) => a.value === null).map((a) => a.label);
  const hint = unmeasured.length > 0
    ? `${unmeasured.join("・")}は、まだ測定できていません。${unmeasured.some((l) => l === "主訴把握" || l === "見立て") ? "面接のあとに、口頭試問を受けると、測定されます。" : "練習を重ねると、測定されます。"}`
    : null;
  return { axes, advice, hint };
}

/** いま一番伸ばしたいスキルから、今日のチャレンジを決める。記録がなければ、最初の面接を勧める */
export function getChallenge(records: SessionRecord[]): Challenge {
  const { advice, axes } = computeSkills(records);
  if (!advice) return { label: "はじめの一歩", title: "まずは1回、面接してみる", value: null };
  const value = axes.find((a) => a.key === advice.key)?.value ?? null;
  return { label: advice.label, title: CHALLENGES[advice.key], value };
}

/** 総合スキルの目標（合格の目安）。6つのスキルの平均点で見る */
export const SKILL_TARGET = 80;

/** 総合スキル（測定できているスキルの平均）。まだ測定がなければ null */
export function getOverall(records: SessionRecord[]): number | null {
  const v = computeSkills(records).axes.map((a) => a.value).filter((x): x is number => x !== null);
  return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null;
}
