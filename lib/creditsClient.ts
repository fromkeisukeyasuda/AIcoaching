"use client";

import { getUid } from "@/lib/track";
import { getSettings, planOf } from "@/lib/settings";
import type { CreditKind, CreditStatus } from "@/lib/creditDefs";

/** 今月のクレジット（上限と、使った回数）。取れなければ null */
export async function fetchCredits(): Promise<CreditStatus | null> {
  try {
    const q = new URLSearchParams({ uid: getUid(), plan: planOf(getSettings().historyView) });
    const res = await fetch(`/api/credits?${q}`, { cache: "no-store" });
    return res.ok ? ((await res.json()) as CreditStatus) : null;
  } catch {
    return null;
  }
}

/** 月の残り（追加の回数は、含めない。表示用） */
export const remainingMonthly = (s: CreditStatus, kind: CreditKind) => Math.max(0, s.limits[kind] - s.used[kind]);
/** 使える回数（月の残り ＋ 追加の回数）。使えるかの判定に使う */
export const remaining = (s: CreditStatus, kind: CreditKind) => remainingMonthly(s, kind) + (s.extra ?? 0);
