"use client";

import React from "react";
import { avatarEmotionMap, isAvatarId } from "@/lib/avatars";
import { videoAvatarFor } from "@/lib/videoAvatars";
import VideoStage from "@/components/VideoStage";

interface CharacterAvatarProps {
  clientName: string;
  speaking: boolean;
  loading?: boolean;
  emotion?: string;   // idle | neutral | happy | smile | worried | sad | surprised | serious | angry | smirk | warm
  size?: "md" | "lg" | "xl" | "fill" | "stage"; // md=148px, lg=240px, xl=400px, fill=親要素に合わせる, stage=画面いっぱい（ビデオ通話の形）
  avatarId?: string;  // 作成時に選んだ見た目（lib/avatars.ts の id）。名前による判定より優先する
  imageSrc?: string;  // 表情の差分がない、1枚の画像（面接官など）。いちばん優先する
  videoId?: string;   // stage のとき: 動画のループで動かすキャラクター（lib/videoAvatars.ts）。動画がなければ、絵
  nodKey?: number;    // stage の動画: この数字が変わると、1回うなずく
}

/* ── SVG animation styles — DefaultCharacter のみ使用 ── */
const blinkAnim = {
  transformBox: "fill-box",
  transformOrigin: "center",
  animation: "eyeBlink 4.5s ease-in-out infinite",
} as React.CSSProperties;
const blinkAnimDelay = {
  transformBox: "fill-box",
  transformOrigin: "center",
  animation: "eyeBlink 4.5s ease-in-out 0.06s infinite",
} as React.CSSProperties;
const speakAnim = {
  transformBox: "fill-box",
  transformOrigin: "center",
  animation: "speakMouth 0.35s ease-in-out infinite alternate",
} as React.CSSProperties;

/* ── Emotion → image path mappings ── */
const EMOTION_MAPS: Record<string, Record<string, string>> = {
  tanaka: {
    idle:      "/characters/tanaka.webp",
    neutral:   "/characters/tanaka_neutral.webp",
    happy:     "/characters/tanaka_happy.webp",
    smile:     "/characters/tanaka_smile.webp",
    worried:   "/characters/tanaka_worried.webp",
    sad:       "/characters/tanaka_sad.webp",
    surprised: "/characters/tanaka_surprised.webp",
    serious:   "/characters/tanaka_serious.webp",
    angry:     "/characters/tanaka_serious.webp",  // fallback to serious
  },
  sato: {
    idle:      "/characters/sato.webp",
    neutral:   "/characters/sato_neutral.webp",
    happy:     "/characters/sato_happy.webp",
    smile:     "/characters/sato_smile.webp",
    worried:   "/characters/sato_worried.webp",
    sad:       "/characters/sato_sad.webp",
    surprised: "/characters/sato_surprised.webp",
    angry:     "/characters/sato_angry.webp",
    serious:   "/characters/sato_neutral.webp",
  },
  suzuki: {
    idle:      "/characters/suzuki.webp",
    neutral:   "/characters/suzuki.webp",
    happy:     "/characters/suzuki_happy.webp",
    smile:     "/characters/suzuki_smile.webp",
    worried:   "/characters/suzuki_sad.webp",   // no worried → sad
    sad:       "/characters/suzuki_sad.webp",
    surprised: "/characters/suzuki_surprised.webp",
    angry:     "/characters/suzuki_angry.webp",
    serious:   "/characters/suzuki.webp",
    smirk:     "/characters/suzuki_smirk.webp",
    warm:      "/characters/suzuki_warm.webp",
  },
};

/* ── Portrait character with emotion-driven expression ──────────────────────
   emotion prop を受け取り EMOTION_MAPS で画像を決定。
   表情が変わるとき 220ms フェードアウト → 新画像フェードイン。
   サイクルアニメーションは廃止。speaking は border glow のみで表現。
──────────────────────────────────────────────────────────────────────────── */
function CharacterImage({
  charType,
  emotion = "idle",
  alt,
  speaking,
  size = "md",
  fixedSrc,
}: {
  charType: string;
  emotion?: string;
  alt: string;
  speaking: boolean;
  size?: "md" | "lg" | "xl" | "fill" | "stage";
  fixedSrc?: string;
}) {
  const isFill = size === "fill";
  const dim    = size === "xl" ? 400 : size === "lg" ? 240 : 148;
  const radius = size === "xl" ? 24  : size === "lg" ? 18  : 14;

  const map       = EMOTION_MAPS[charType] ?? (isAvatarId(charType) ? avatarEmotionMap(charType) : {});
  const targetSrc = fixedSrc ?? map[emotion] ?? map["idle"] ?? `/characters/${charType}.webp`;

  /* フェードトランジション */
  const [displaySrc, setDisplaySrc] = React.useState(targetSrc);
  const [fading,     setFading]     = React.useState(false);

  React.useEffect(() => {
    if (targetSrc === displaySrc) return;
    setFading(true);
    const t = setTimeout(() => {
      setDisplaySrc(targetSrc);
      setFading(false);
    }, 220);
    return () => clearTimeout(t);
  }, [targetSrc, displaySrc]);

  /* fill モード: 親コンテナいっぱいに広がる */
  const containerStyle: React.CSSProperties = isFill
    ? {
        width: "100%",
        height: "100%",
        borderRadius: 20,
        overflow: "hidden",
        background: "#f0ece4",
        position: "relative",
        boxShadow: speaking
          ? "0 0 0 3px rgba(99,102,241,0.55), 0 12px 40px rgba(0,0,0,0.5)"
          : "0 4px 20px rgba(0,0,0,0.35)",
        transition: "box-shadow 0.4s ease",
      }
    : {
        width: dim,
        height: dim,
        borderRadius: radius,
        overflow: "hidden",
        background: "#f0ece4",
        flexShrink: 0,
        position: "relative",
        boxShadow: speaking
          ? "0 0 0 2px rgba(99,102,241,0.55), 0 8px 32px rgba(0,0,0,0.5)"
          : "0 4px 20px rgba(0,0,0,0.35)",
        transition: "box-shadow 0.4s ease",
      };

  return (
    <div style={containerStyle}>
      <img
        src={displaySrc}
        alt={alt}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "contain",
          objectPosition: "center",
          display: "block",
          opacity: fading ? 0 : 1,
          transition: "opacity 0.22s ease",
        }}
      />
    </div>
  );
}

/* ── stage 用の画像。表情が変わるときは、前の表情に、新しい表情を重ねて、ゆっくり入れ替える ── */
function StageImage({ charType, emotion = "idle", alt, fixedSrc }: { charType: string; emotion?: string; alt: string; fixedSrc?: string }) {
  const map = EMOTION_MAPS[charType] ?? (isAvatarId(charType) ? avatarEmotionMap(charType) : {});
  const target = fixedSrc ?? map[emotion] ?? map["idle"] ?? `/characters/${charType}.webp`;
  const [layers, setLayers] = React.useState<{ src: string; key: number }[]>([{ src: target, key: 0 }]);
  React.useEffect(() => {
    setLayers((ls) => (ls[ls.length - 1]?.src === target ? ls : [...ls.slice(-1), { src: target, key: (ls[ls.length - 1]?.key ?? 0) + 1 }]));
  }, [target]);
  return (
    <>
      {/* PC: 絵を切らずに全体を見せる。空いたところには、同じ絵をぼかして敷く */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={layers[layers.length - 1].src} alt="" aria-hidden className="absolute inset-0 hidden h-full w-full scale-110 object-cover blur-2xl md:block" />
      {layers.map((l, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={l.key}
          src={l.src}
          alt={i === layers.length - 1 ? alt : ""}
          className="absolute inset-0 h-full w-full object-cover md:object-contain"
          style={{ objectPosition: "50% 12%", animation: i === layers.length - 1 && layers.length > 1 ? "stageFade 0.45s ease both" : undefined }}
        />
      ))}
    </>
  );
}

/* ── Default SVG character (名前が不明なシナリオ用) ── */
function DefaultCharacter({ speaking }: { speaking: boolean }) {
  return (
    <svg viewBox="0 0 160 200" width="140" height="175" xmlns="http://www.w3.org/2000/svg">
      <rect x="70" y="134" width="20" height="18" rx="2" fill="#e0a880" />
      <path d="M22,168 Q38,150 68,148 L72,160 L80,170 L88,160 L92,148 Q122,150 138,168 L138,200 L22,200 Z" fill="#3730a3" />
      <path d="M74,148 L77,162 L80,170 L83,162 L86,148 L80,155 Z" fill="#4338ca" opacity="0.5" />
      <rect x="70" y="131" width="20" height="20" rx="2" fill="#f5c4a0" />
      <ellipse cx="80" cy="81" rx="47" ry="44" fill="#374151" />
      <path d="M36,85 Q43,44 80,41 Q117,44 124,85 Q110,57 80,55 Q50,57 36,85 Z" fill="#374151" />
      <ellipse cx="80" cy="89" rx="44" ry="47" fill="#f5c4a0" />
      <ellipse cx="55" cy="97" rx="9" ry="5" fill="#f0a88a" opacity="0.2" />
      <ellipse cx="105" cy="97" rx="9" ry="5" fill="#f0a88a" opacity="0.2" />
      <path d="M54,71 Q63,65 73,69" stroke="#374151" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M87,69 Q97,65 106,71" stroke="#374151" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <g style={blinkAnim}>
        <ellipse cx="63" cy="80" rx="8" ry="7" fill="white" />
        <ellipse cx="63" cy="80" rx="5.5" ry="5.5" fill="#1a1a2e" />
        <ellipse cx="61" cy="78" rx="2" ry="1.5" fill="white" opacity="0.6" />
      </g>
      <g style={blinkAnimDelay}>
        <ellipse cx="97" cy="80" rx="8" ry="7" fill="white" />
        <ellipse cx="97" cy="80" rx="5.5" ry="5.5" fill="#1a1a2e" />
        <ellipse cx="95" cy="78" rx="2" ry="1.5" fill="white" opacity="0.6" />
      </g>
      <path d="M76,93 Q80,99 84,93" stroke="#c09880" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.5" />
      {speaking ? (
        <ellipse cx="80" cy="107" rx="10" ry="7" fill="#2a0a0a" style={speakAnim} />
      ) : (
        <path d="M70,105 Q80,114 90,105" stroke="#c08878" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      )}
    </svg>
  );
}

/* ── Main export ── */
export default function CharacterAvatar({
  clientName,
  speaking,
  loading = false,
  emotion = "idle",
  size = "md",
  avatarId,
  imageSrc,
  videoId,
  nodKey,
}: CharacterAvatarProps) {
  const charType = imageSrc
    ? "fixed"
    : isAvatarId(avatarId)
    ? avatarId
    : clientName.includes("田中")
    ? "tanaka"
    : clientName.includes("佐藤")
    ? "sato"
    : clientName.includes("鈴木")
    ? "suzuki"
    : "default";

  const isImage = charType !== "default";

  /* stage モード: 画面いっぱいに映す。呼吸のようにゆっくり動き、話すときは小さく揺れる */
  if (size === "stage" && isImage) {
    // 動画があれば、動画のループで動かす（動画そのものが動くので、揺れは付けない）
    const video = videoAvatarFor(videoId ?? charType);
    if (video) {
      return (
        <div className="relative h-full w-full overflow-hidden">
          <VideoStage key={video.dir} avatar={video} speaking={speaking} emotion={emotion} nodKey={nodKey} alt={clientName} />
          {loading && (
            <div className="absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold text-black">考えています…</div>
          )}
        </div>
      );
    }
    return (
      <div className="relative h-full w-full overflow-hidden" style={{ animation: speaking ? "stageTalk 0.9s ease-in-out infinite" : "stageBreath 5s ease-in-out infinite", transformOrigin: "50% 100%" }}>
        <StageImage charType={charType} emotion={emotion} alt={clientName} fixedSrc={imageSrc} />
        {loading && (
          <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full bg-white/80 px-3 py-1 text-[11px] font-bold text-black">考えています…</div>
        )}
      </div>
    );
  }

  /* fill モード: 親要素全体を使うシンプルなレイアウト */
  if (size === "fill" && isImage) {
    return (
      <div className="relative w-full h-full">
        {/* Speaking glow rings (% ベース) */}
        {speaking && (
          <>
            <div className="absolute -inset-3 rounded-[22px] border border-blue-600/15"
              style={{ animation: "ping 2s cubic-bezier(0,0,0.2,1) infinite" }} />
            <div className="absolute -inset-1.5 rounded-[21px] border border-blue-600/20"
              style={{ animation: "ping 2s cubic-bezier(0,0,0.2,1) 0.5s infinite" }} />
          </>
        )}
        {/* Loading spinner */}
        {loading && (
          <div className="absolute -inset-1 rounded-[21px]"
            style={{
              border: "2px solid transparent",
              borderTopColor: "rgba(99,102,241,0.6)",
              animation: "spin 1s linear infinite",
            }} />
        )}
        <CharacterImage charType={charType} emotion={emotion} alt={clientName} speaking={speaking} size="fill" fixedSrc={imageSrc} />
      </div>
    );
  }

  /* コンテナ・リングサイズ（固定 px モード） */
  const containerDim = size === "xl" ? 440 : size === "lg" ? 280 : 200;
  const containerH   = size === "xl" ? 440 : size === "lg" ? 280 : 195;
  const ring1        = size === "xl" ? 428 : size === "lg" ? 268 : 175;
  const ring2        = size === "xl" ? 408 : size === "lg" ? 250 : 148;
  const spinnerDim   = size === "xl" ? 412 : size === "lg" ? 252 : 158;

  /* DefaultCharacter 用フロートアニメーション */
  const floatStyle: React.CSSProperties = {
    display: "block",
    animation: speaking
      ? "characterBob 1.5s ease-in-out infinite"
      : "characterFloat 4s ease-in-out infinite",
    filter: speaking
      ? "drop-shadow(0 0 22px rgba(99,102,241,0.4))"
      : "drop-shadow(0 0 6px rgba(255,255,255,0.03))",
    transition: "filter 0.5s ease",
  };

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: containerDim, height: containerH }}
    >
      {/* Speaking pulse rings */}
      {speaking && (
        <>
          <div
            className="absolute rounded-full border border-blue-600/15"
            style={{
              width: ring1, height: ring1,
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              animation: "ping 2s cubic-bezier(0,0,0.2,1) infinite",
            }}
          />
          <div
            className="absolute rounded-full border border-blue-600/20"
            style={{
              width: ring2, height: ring2,
              top: "50%", left: "50%",
              transform: "translate(-50%, -50%)",
              animation: "ping 2s cubic-bezier(0,0,0.2,1) 0.5s infinite",
            }}
          />
        </>
      )}

      {/* Loading spinner */}
      {loading && (
        <div
          className="absolute rounded-full"
          style={{
            width: spinnerDim, height: spinnerDim,
            top: "50%", left: "50%",
            transform: "translate(-50%, -50%)",
            border: "2px solid transparent",
            borderTopColor: "rgba(99,102,241,0.6)",
            animation: "spin 1s linear infinite",
          }}
        />
      )}

      {/* Character */}
      <div style={isImage ? { display: "block" } : floatStyle}>
        {isImage ? (
          <CharacterImage
            charType={charType}
            emotion={emotion}
            alt={clientName}
            speaking={speaking}
            size={size}
            fixedSrc={imageSrc}
          />
        ) : (
          <DefaultCharacter speaking={speaking} />
        )}
      </div>
    </div>
  );
}
