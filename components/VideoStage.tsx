"use client";

import { useEffect, useRef, useState } from "react";
import { clipSrc, pickClip, VideoAvatar, VideoClip } from "@/lib/videoAvatars";

/* 動画のループで、キャラクターを動かす。
   動画の種類ごとに <video> を1つずつ用意して、最初に全部読み込んでおく（切り替えのたびに読み込まない）。
   状態（話す・うなずく・表情）が変わったら、新しい動画の中から「いまの姿勢に一番近いコマ」を探して、
   そこから流し、上に重ねて入れ替える（人物がずれて見えないように）。
   近いコマが見つかるまで少し待つが、待ちすぎないよう、上限の時間で入れ替える。 */

const FADE_MS = 400;
const MATCH = 4;            // 姿勢の差（0〜255）。これより小さければ「同じ姿勢」とみなす
const WAIT_TALK_MS = 400;   // 話し始め。声とずれないよう、長くは待たない
const WAIT_MS = 1200;       // 話し終わり・表情の変化
const SW = 48, SH = 27;     // 比べるときの小さな絵の大きさ
const THUMB_STEP = 0.2;     // 姿勢の見本を、何秒ごとにとるか

type Thumb = { t: number; px: Uint8ClampedArray };

/** 1回だけ流す動画（ループしない。いつも最初から流す） */
const ONE_SHOT: VideoClip[] = ["nod", "surprised"];
const isOneShot = (c: VideoClip) => ONE_SHOT.includes(c);

/** 人物のいる真ん中（横 30〜70%）の差の平均 */
function personDiff(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let s = 0, n = 0;
  for (let y = 0; y < SH; y++) {
    for (let x = Math.floor(SW * 0.3); x < Math.ceil(SW * 0.7); x++) {
      const i = (y * SW + x) * 4;
      s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);
      n += 3;
    }
  }
  return n ? s / n : 0;
}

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

  // 驚きは1回だけ。流し終えたら、次に表情が変わるまで、ふつうの顔で聞く
  const [surpriseDone, setSurpriseDone] = useState(false);
  useEffect(() => { setSurpriseDone(false); }, [emotion]);
  const want: VideoClip = pickClip(avatar, { speaking, nodding, emotion: surpriseDone && emotion === "surprised" ? undefined : emotion });
  const endShot = (clip: VideoClip) => {
    if (clip === "nod") setNodding(false);
    if (clip === "surprised") setSurpriseDone(true);
  };
  const wantRef = useRef(want);
  wantRef.current = want;
  const waitRef = useRef({ clip: want, since: 0, wait: 0 });
  if (waitRef.current.clip !== want) {
    // 話し始め・うなずき・驚きは、すぐ反応したいので、短く待つ
    waitRef.current = { clip: want, since: performance.now(), wait: speaking || isOneShot(want) ? WAIT_TALK_MS : WAIT_MS };
  }

  // 動画の種類ごとの <video>
  const vids = useRef(new Map<VideoClip, HTMLVideoElement>());
  const [front, setFront] = useState<VideoClip>(want);
  const [incoming, setIncoming] = useState<VideoClip | null>(null);
  const frontRef = useRef<VideoClip>(want);
  const busy = useRef(false);   // 重ねている途中

  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const snap = (el: HTMLVideoElement): Uint8ClampedArray | null => {
    try {
      if (!ctxRef.current) {
        const c = document.createElement("canvas");
        c.width = SW; c.height = SH;
        ctxRef.current = c.getContext("2d", { willReadFrequently: true });
      }
      const ctx = ctxRef.current;
      if (!ctx || el.readyState < 2) return null;
      ctx.drawImage(el, 0, 0, SW, SH);
      return ctx.getImageData(0, 0, SW, SH).data;
    } catch { return null; }
  };

  // 動画ごとの「姿勢の見本」（THUMB_STEP 秒ごとの小さな絵）。表示とは別の、見えない動画で作る
  const thumbs = useRef(new Map<VideoClip, Thumb[]>());
  useEffect(() => {
    let stopped = false;
    const v = document.createElement("video");
    v.muted = true;
    v.preload = "auto";
    const c = document.createElement("canvas");
    c.width = SW; c.height = SH;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    const once = (ev: string) => new Promise<void>((res) => v.addEventListener(ev, () => res(), { once: true }));
    (async () => {
      await new Promise((r) => setTimeout(r, 1000));   // 最初の表示を先に
      for (const clip of avatar.clips) {
        if (stopped || !ctx) continue;
        try {
          const loaded = once("loadeddata");
          v.src = clipSrc(avatar, clip);
          await loaded;
          // 終わり近くのコマは使わない（すぐループのつなぎ目になるため）
          // 1回だけ流す動画は、最初のコマだけ（いつも最初から流すため）
          const end = isOneShot(clip) ? 0.01 : Math.min(avatar.seconds?.[clip] ?? v.duration, v.duration) - 0.8;
          const list: Thumb[] = [];
          for (let t = 0; t < end && !stopped; t += THUMB_STEP) {
            const seeked = once("seeked");
            v.currentTime = t;
            await seeked;
            ctx.drawImage(v, 0, 0, SW, SH);
            list.push({ t, px: ctx.getImageData(0, 0, SW, SH).data.slice() });
          }
          if (!stopped) thumbs.current.set(clip, list);
        } catch { /* 見本がなければ、最初のコマから流す */ }
      }
    })();
    return () => { stopped = true; v.removeAttribute("src"); v.load(); };
  }, [avatar]);

  /** clip を start 秒から流して、上に重ねる */
  const commit = (clip: VideoClip, start: number) => {
    const fe = vids.current.get(frontRef.current);
    const be = vids.current.get(clip);
    if (!be) return;
    busy.current = true;
    const go = () => {
      be.play().catch(() => {});
      setIncoming(clip);
      setTimeout(() => {
        fe?.pause();
        frontRef.current = clip;
        setFront(clip);
        setIncoming(null);
        busy.current = false;
      }, FADE_MS);
    };
    if (Math.abs(be.currentTime - start) < 0.02) go();
    else { be.addEventListener("seeked", go, { once: true }); be.currentTime = start; }
  };

  // 最初の動画を流す
  useEffect(() => {
    vids.current.get(frontRef.current)?.play().catch(() => {});
  }, []);

  // 毎コマ: 流したい動画が変わっていたら、いまの姿勢に近いコマを探して、入れ替える
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (busy.current) return;
      const target = wantRef.current;
      if (target === frontRef.current) return;
      const fe = vids.current.get(frontRef.current);
      const be = vids.current.get(target);
      if (!fe || !be || be.readyState < 2) return;
      const cands = thumbs.current.get(target);
      let best = { t: 0, d: Infinity };
      const cur = cands ? snap(fe) : null;
      if (cur && cands) for (const c of cands) { const d = personDiff(cur, c.px); if (d < best.d) best = { t: c.t, d }; }
      const w = waitRef.current;
      if (best.d < MATCH || performance.now() - w.since >= w.wait) commit(target, best.d === Infinity ? 0 : best.t);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avatar]);

  // 見えていないタブでは止める（電池のため）
  useEffect(() => {
    const onVis = () => {
      const el = vids.current.get(frontRef.current);
      if (!el) return;
      if (document.hidden) el.pause(); else el.play().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  return (
    <div className="absolute inset-0 isolate" role="img" aria-label={alt}>
      {/* PC: 動画を切らずに全体を見せる。空いたところには、同じ人の絵をぼかして敷く */}
      {avatar.backdrop && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatar.backdrop} alt="" aria-hidden className="absolute inset-0 hidden h-full w-full scale-110 object-cover blur-2xl md:block" />
      )}
      {avatar.clips.map((clip) => {
        const isIn = clip === incoming;
        const visible = clip === front || isIn;
        return (
          <video
            key={clip}
            ref={(el) => { if (el) vids.current.set(clip, el); else vids.current.delete(clip); }}
            data-clip={clip}
            src={clipSrc(avatar, clip)}
            muted
            playsInline
            loop={!isOneShot(clip)}
            preload="auto"
            onEnded={() => { if (isOneShot(clip)) endShot(clip); }}
            // 長さの指定（lib/videoAvatars.ts の seconds）があれば、その秒数で、ループに戻す（1回だけの動画は、終える）
            onTimeUpdate={(e) => {
              const limit = avatar.seconds?.[clip];
              const el = e.currentTarget;
              if (!limit || el.currentTime < limit) return;
              if (isOneShot(clip)) { el.pause(); if (clip === frontRef.current) endShot(clip); } else el.currentTime = 0;
            }}
            className="absolute inset-0 h-full w-full object-cover md:object-contain"
            // 重ねるのは、入ってくる動画だけ。出ていく動画は、重ね終わったら、すぐ下で消す（もう一度浮かび上がらない）
            style={{
              objectPosition: "50% 25%",
              opacity: visible ? 1 : 0,
              transition: isIn ? `opacity ${FADE_MS}ms ease` : "none",
              zIndex: isIn ? 2 : 1,
            }}
          />
        );
      })}
    </div>
  );
}
