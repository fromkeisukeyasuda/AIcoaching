"use client";

import { useEffect, useState } from "react";

/* チュートリアルの案内。実際の画面の上に重ねて、押す場所（data-coach="名前"）を囲んで示す。
   囲んだ所は、そのまま押せる。まわりは、押せないようにする */
export default function TutorialCoach({ target, text, step, total, nextLabel, onNext, onClose, busy = false }: {
  target: string; text: string; step: number; total: number; nextLabel: string;
  onNext: () => void; onClose: () => void; busy?: boolean;
}) {
  const [box, setBox] = useState<{ top: number; left: number; width: number; height: number; vw: number; vh: number } | null>(null);

  // 画面の大きさや、ヒントの表示で位置が変わるので、ときどき測り直す
  useEffect(() => {
    const measure = () => {
      const r = document.querySelector(`[data-coach="${target}"]`)?.getBoundingClientRect();
      if (!r) return setBox(null);
      const next = { top: r.top - 6, left: r.left - 6, width: r.width + 12, height: r.height + 12, vw: window.innerWidth, vh: window.innerHeight };
      setBox((b) => (b && JSON.stringify(b) === JSON.stringify(next) ? b : next));
    };
    measure();
    const t = setInterval(measure, 200);
    window.addEventListener("resize", measure);
    return () => { clearInterval(t); window.removeEventListener("resize", measure); };
  }, [target]);

  if (!box) return null;
  const { top, left, width, height, vw, vh } = box;
  const above = top > vh - (top + height);   // 空きが広いほうに、説明を出す
  const bubbleWidth = Math.min(300, vw - 24);
  const bubbleLeft = Math.max(12, Math.min(left + width / 2 - bubbleWidth / 2, vw - bubbleWidth - 12));
  const dim = "fixed bg-black/55";

  return (
    <div className="z-[70]">
      <div className={`${dim} left-0 right-0 top-0 z-[70]`} style={{ height: Math.max(0, top) }} />
      <div className={`${dim} bottom-0 left-0 right-0 z-[70]`} style={{ top: top + height }} />
      <div className={`${dim} left-0 z-[70]`} style={{ top, height, width: Math.max(0, left) }} />
      <div className={`${dim} right-0 z-[70]`} style={{ top, height, left: left + width }} />
      <div aria-hidden className="pointer-events-none fixed z-[71] animate-pulse rounded-2xl" style={{ top, left, width, height, boxShadow: "0 0 0 3px #FF5A36" }} />
      <div role="dialog" aria-label="使い方の案内" className="fixed z-[72] rounded-2xl p-4 shadow-2xl" style={{ left: bubbleLeft, width: bubbleWidth, background: "#FFFFFF", color: "#1B1A1F", ...(above ? { bottom: vh - top + 12 } : { top: top + height + 12 }) }}>
        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#D9381E" }}>使い方 {step} / {total}</p>
        <p style={{ margin: "4px 0 12px", fontSize: 15, fontWeight: 700, lineHeight: 1.7 }}>{text}</p>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <button onClick={onClose} style={{ fontSize: 12, color: "#8A8691", background: "none", border: "none", cursor: "pointer" }}>案内を閉じる</button>
          <button onClick={onNext} disabled={busy} style={{ fontSize: 13, fontWeight: 700, color: "#FFFFFF", background: "#1B1A1F", border: "none", borderRadius: 999, padding: "8px 18px", cursor: busy ? "default" : "pointer", opacity: busy ? 0.5 : 1 }}>{nextLabel}</button>
        </div>
      </div>
    </div>
  );
}
