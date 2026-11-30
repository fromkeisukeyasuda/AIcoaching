"use client";

import { useEffect, useRef, useState } from "react";
import { clipSrc, pickClip, VideoAvatar, VideoClip } from "@/lib/videoAvatars";

/* 動画のループで、キャラクターを動かす。
   2枚の動画を重ねておき、状態（話す・うなずく・表情）が変わったら、裏の動画を読み込んで、0.25秒で重ねて入れ替える。
   うなずき（nod）は1回だけ流して、元に戻る。 */

const FADE_MS = 500;   // 背景が少し違う動画どうしでも、切り替えが目立ちにくいよう、ゆっくり重ねる

export default function VideoStage({ avatar, speaking, emotion, nodKey, alt }: {
  avatar: VideoAvatar;
  speaking: boolean;
  emotion?: string;
  /** この数字が変わると、1回うなずく */
  nodKey?: number;
  alt: string;
}) {
  const [nodding, setNodding] = useState(false);
  const firstNod = useRef(true);
  useEffect(() => {
    if (firstNod.current) { firstNod.current = false; return; }
    if (avatar.clips.includes("nod")) setNodding(true);
  }, [nodKey, avatar]);

  const want: VideoClip = pickClip(avatar, { speaking, nodding, emotion });

  // 2枚の動画（front が見えている方）
  const refs = [useRef<HTMLVideoElement>(null), useRef<HTMLVideoElement>(null)];
  const [front, setFront] = useState(0);
  const [clips, setClips] = useState<[VideoClip | null, VideoClip | null]>([want, null]);
  const [showBack, setShowBack] = useState(false);

  // 最初の動画を流す
  useEffect(() => {
    refs[0].current?.play().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 流したい動画が変わったら、裏の動画に読み込んで、入れ替える
  useEffect(() => {
    if (clips[front] === want) return;
    const back = 1 - front;
    const el = refs[back].current;
    if (!el) return;
    let cancelled = false;
    setClips((c) => { const n: [VideoClip | null, VideoClip | null] = [...c]; n[back] = want; return n; });
    const start = () => {
      if (cancelled) return;
      el.currentTime = 0;
      el.play().catch(() => {});
      setShowBack(true);
      setTimeout(() => {
        if (cancelled) return;
        refs[front].current?.pause();
        setFront(back);
        setShowBack(false);
      }, FADE_MS);
    };
    el.addEventListener("canplay", start, { once: true });
    el.load();
    return () => { cancelled = true; el.removeEventListener("canplay", start); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [want]);

  // 見えていないタブでは止める（電池のため）
  useEffect(() => {
    const onVis = () => {
      const el = refs[front].current;
      if (!el) return;
      if (document.hidden) el.pause(); else el.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front]);

  return (
    <div className="absolute inset-0 isolate" role="img" aria-label={alt}>
      {/* PC: 動画を切らずに全体を見せる。空いたところには、同じ人の絵をぼかして敷く */}
      {avatar.backdrop && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar.backdrop} alt="" aria-hidden className="absolute inset-0 hidden h-full w-full scale-110 object-cover blur-2xl md:block" />
      )}
      {[0, 1].map((i) => {
        const clip = clips[i];
        const visible = i === front || (showBack && i === 1 - front);
        return (
          <video
            key={i}
            ref={refs[i]}
            src={clip ? clipSrc(avatar, clip) : undefined}
            muted
            playsInline
            autoPlay={i === 0}
            loop={clip !== "nod"}
            preload="auto"
            onEnded={() => { if (clip === "nod") setNodding(false); }}
            // 長さの指定（lib/videoAvatars.ts の seconds）があれば、その秒数で、ループに戻す（うなずきは、終える）
            onTimeUpdate={(e) => {
              const limit = clip ? avatar.seconds?.[clip] : undefined;
              const el = e.currentTarget;
              if (!limit || el.currentTime < limit) return;
              if (clip === "nod") { el.pause(); setNodding(false); } else el.currentTime = 0;
            }}
            className="absolute inset-0 h-full w-full object-cover md:object-contain"
            style={{ objectPosition: "50% 25%", opacity: visible ? 1 : 0, transition: `opacity ${FADE_MS}ms ease`, zIndex: i === front ? 1 : 2 }}
          />
        );
      })}
    </div>
  );
}
