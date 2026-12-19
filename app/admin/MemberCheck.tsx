"use client";

import { useState } from "react";
import { noteIdsIn } from "@/lib/noteId";

/* note のメンバー一覧を貼り付けて、退会した人（一覧にない note ID）を探す。貼った内容は、送信も保存もしない */
export default function MemberCheck({ accounts, adminKey, remove }: {
  accounts: { email: string; noteId: string }[];
  adminKey: string;
  remove: (formData: FormData) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const ids = noteIdsIn(text);
  const registered = accounts.filter((a) => a.noteId);
  const missing = registered.filter((a) => !ids.has(a.noteId));
  const unknown = accounts.length - registered.length;
  const matched = registered.length - missing.length;
  const note: React.CSSProperties = { fontSize: 12, color: "#8A8691", margin: "0 0 10px", lineHeight: 1.7 };

  return (
    <div>
      <p style={note}>note からダウンロードした、いまのメンバー一覧を、全部貼り付けてください。一覧にない note ID の人が表示されます。貼った内容は、送信も保存もしません。</p>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} aria-label="note のメンバー一覧" style={{ width: "100%", fontSize: 13, color: "#1B1A1F", background: "rgba(27,26,31,0.06)", border: "1px solid rgba(27,26,31,0.14)", borderRadius: 10, padding: "8px 12px" }} />
      {text.trim() && registered.length > 0 && matched === 0 && (
        <p style={{ ...note, color: "#D9381E" }}>登録した note ID が、1つも見つかりません。貼り付けた一覧が正しいか、確認してください。</p>
      )}
      {text.trim() && matched > 0 && (
        <>
          <p style={{ ...note, marginTop: 8, color: "#1B1A1F" }}>一覧にある人：{matched}人 / 一覧にない人：{missing.length}人</p>
          {missing.map((a) => (
            <form key={a.email} action={remove} onSubmit={(e) => { if (!confirm(`${a.email} を削除しますか？`)) e.preventDefault(); }} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center", fontSize: 13, padding: "4px 0" }}>
              <input type="hidden" name="key" value={adminKey} />
              <input type="hidden" name="email" value={a.email} />
              <span>{a.email}（{a.noteId}）</span>
              <button type="submit" style={{ fontSize: 11, color: "#D9381E", background: "transparent", border: "1px solid rgba(217,56,30,0.4)", borderRadius: 999, padding: "3px 10px", cursor: "pointer" }}>Proを解除</button>
            </form>
          ))}
        </>
      )}
      {unknown > 0 && <p style={{ ...note, marginTop: 8 }}>note ID が未登録の人が {unknown}人います。この確認の対象外です。</p>}
    </div>
  );
}
