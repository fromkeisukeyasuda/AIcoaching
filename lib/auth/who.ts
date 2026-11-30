import { cookies } from "next/headers";
import { authEnabled, readSessionValue, SESSION_COOKIE } from "@/lib/auth/session";
import { accountExists, getAccountPlan } from "@/lib/auth/store";
import { UID_PATTERN } from "@/lib/usage";
import { CreditPlan } from "@/lib/credits";

/**
 * いまの利用者と、プラン（サーバー側）。クレジットを数えるときに使う。
 * ログイン中（登録されたメール）は Pro。していなければ、端末の匿名ID で、Free。
 * ログインが使えない環境（設定前）では、端末の設定（clientPlan）に従う
 */
export async function whoAmI(uid: unknown, clientPlan?: unknown): Promise<{ subject: string; plan: CreditPlan } | null> {
  const email = readSessionValue((await cookies()).get(SESSION_COOKIE)?.value);
  if (email && (await accountExists(email))) {
    const plan = (await getAccountPlan(email)) ?? "pro";
    return { subject: `a:${email}`, plan };
  }
  if (typeof uid !== "string" || !UID_PATTERN.test(uid)) return null;
  const plan: CreditPlan = authEnabled() ? "free" : clientPlan === "free" ? "free" : "pro";
  return { subject: `u:${uid}`, plan };
}
