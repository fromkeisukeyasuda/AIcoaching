/* 販売する商品（ブラウザからも使う）。金額は税込の円 */
export type ItemKey = "pro" | "ticket";

export const PRO_DAYS = 30;
export const TICKET_AMOUNT = 10;
export const TICKET_MONTHS = 3;

export const ITEMS: Record<ItemKey, { label: string; price: number; lines: string[] }> = {
  pro: { label: "Proプラン（30日）", price: 1980, lines: ["面接練習（会話）は、24時間に1回", "面接採点・論述評価・逐語録作成は、30日ごとに各4回", "相談者3人と、オリジナルのシナリオ", "30日で終了します（自動更新はありません）"] },
  ticket: { label: "追加クレジット 10回分", price: 3000, lines: ["Proの方が購入できます", "面接採点・論述・逐語録のどれにも使えます", "Proの回数を使い切ると、使われます", "期限は3か月です"] },
};

export const yen = (n: number) => `${n.toLocaleString("ja-JP")}円`;
