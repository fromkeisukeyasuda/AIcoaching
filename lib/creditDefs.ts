/* クレジットの定義（ブラウザからも使う。サーバー専用のものは、読み込まない） */

export type CreditKind = "essay" | "interview" | "transcript";
export type CreditPlan = "free" | "pro";

export const CREDIT_KINDS: { kind: CreditKind; label: string }[] = [
  { kind: "interview", label: "面接採点" },
  { kind: "essay", label: "論述評価" },
  { kind: "transcript", label: "逐語録作成" },
];

/** 回数。Free は各1回（最初の1回だけ。月が変わっても戻らない）、Pro は各4回（登録日から30日ごと） */
export const CREDIT_LIMITS: Record<CreditPlan, Record<CreditKind, number>> = {
  free: { essay: 1, interview: 1, transcript: 1 },
  pro: { essay: 4, interview: 4, transcript: 4 },
};

/** Pro の会話練習の予備。毎日の1回を使ったあとでも、30日ごとにこの回数まで会話できる */
export const PRO_TALK_BONUS = 4;

/** 回数を数える期間。"once" は、最初の1回だけ（戻らない）。"month" は、周期ごと（ログインした Pro は、登録日から30日ごと） */
export const CREDIT_PERIOD: Record<CreditPlan, "once" | "month"> = { free: "once", pro: "month" };

/** 逐語録で取り込む音声の上限（文字起こしの費用のため） */
export const TRANSCRIPT_MAX_MINUTES = 30;

/** period は、ひと月ごとなら "YYYY-MM"、最初の1回だけなら "once" */
export interface CreditStatus { plan: CreditPlan; period: string; limits: Record<CreditKind, number>; used: Record<CreditKind, number>; extra?: number; extraUntil?: number; nextReset?: number; talkLeft?: number }
