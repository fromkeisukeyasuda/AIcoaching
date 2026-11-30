import { creditStatus } from "@/lib/credits";
import { whoAmI } from "@/lib/auth/who";

export const dynamic = "force-dynamic";

/** 今月のクレジットの、上限と、使った回数 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const me = await whoAmI(url.searchParams.get("uid"), url.searchParams.get("plan"));
  if (!me) return Response.json({ error: "利用者を確認できませんでした。" }, { status: 400 });
  return Response.json(await creditStatus(me.subject, me.plan));
}
