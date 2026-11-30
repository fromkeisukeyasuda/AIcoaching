"use client";

import { useCallback, useEffect, useState } from "react";
import { getSettings, planOf, Plan } from "@/lib/settings";

/* プランの判定。
   ・ログインしていれば、アカウントのプラン（管理画面で決めたもの）
   ・サーバーでログインが使えるのに、ログインしていなければ、Free（Pro は、ログインした人だけ）
   ・サーバーでログインが使えない環境（設定前の環境）では、端末の設定（マイページの切り替え。初期値は Pro） */

export interface Me { enabled: boolean; loggedIn: boolean; email?: string; plan?: Plan }

const CACHE_KEY = "rm_account";   // 最後に確認できたアカウントとプラン（通信できないときに使う）

async function fetchMe(): Promise<Me> {
  try {
    const res = await fetch("/api/me", { cache: "no-store" });
    if (!res.ok) throw new Error("me failed");
    const me = (await res.json()) as Me;
    try {
      if (me.loggedIn) localStorage.setItem(CACHE_KEY, JSON.stringify({ email: me.email, plan: me.plan }));
      else localStorage.removeItem(CACHE_KEY);
    } catch { /* 保存できなくても、使える */ }
    return me;
  } catch {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
      if (c?.email && (c.plan === "free" || c.plan === "pro")) return { enabled: true, loggedIn: true, email: c.email, plan: c.plan };
    } catch { /* 読めなければ、端末の設定 */ }
    return { enabled: false, loggedIn: false };
  }
}

export function usePlan() {
  const [local, setLocal] = useState<Plan>("pro");
  const [me, setMe] = useState<Me | null>(null);

  const refresh = useCallback(() => fetchMe().then(setMe), []);
  useEffect(() => {
    setLocal(planOf(getSettings().historyView));
    void refresh();
  }, [refresh]);

  const plan: Plan = me?.loggedIn && me.plan ? me.plan : me?.enabled ? "free" : local;
  return { plan, me, loggedIn: !!me?.loggedIn, loaded: me !== null, refresh, setLocalPlan: setLocal };
}
