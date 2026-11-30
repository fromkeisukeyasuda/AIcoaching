import { cookies } from "next/headers";
import { authEnabled, readSessionValue, SESSION_COOKIE } from "@/lib/auth/session";
import { accountExists, getAccountPlan } from "@/lib/auth/store";

export const dynamic = "force-dynamic";

/** ログイン中のアカウント（管理画面で登録された、Pro の利用者）を返す。ログインしていなければ、loggedIn: false */
export async function GET() {
  const enabled = authEnabled();
  const email = readSessionValue((await cookies()).get(SESSION_COOKIE)?.value);
  // 登録されたメールだけが、ログイン中として扱われる（登録が消えたら、Free に戻る）
  if (!email || !(await accountExists(email))) return Response.json({ enabled, loggedIn: false });
  const plan = (await getAccountPlan(email)) ?? "pro";   // 登録された人は、Pro
  return Response.json({ enabled, loggedIn: true, email, plan });
}
