/* note ID の読み取り（ブラウザとサーバーの両方で使う） */

/** 入力の揺れ（全角・@・URL ごとの貼り付け）をそろえて、小文字の ID にする */
export function normalizeNoteId(v: string): string {
  const s = v.normalize("NFKC").trim().replace(/^(https?:\/\/)?(www\.)?note\.com\//i, "").replace(/^@/, "");
  return s.split(/[/?#]/)[0].toLowerCase();
}

export const isNoteId = (v: string) => /^[a-z0-9_-]{1,40}$/.test(v);

/** note からダウンロードしたメンバー一覧（どんな区切りでもよい）から、ID になりうる語を取り出す */
export function noteIdsIn(text: string): Set<string> {
  return new Set(text.split(/[\s,;"'、|]+/).map(normalizeNoteId).filter(isNoteId));
}
