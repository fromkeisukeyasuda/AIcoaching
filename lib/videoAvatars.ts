/* 相談者・面接官を、短い動画のループで動かす（参考: ビデオ通話のような、ピクサー風の3Dキャラクター）。

   動画は public/characters/video/{キャラクター}/ に置き、下の VIDEO_AVATARS に、ある動画だけを書く。
   書いていないキャラクターは、これまでどおり、表情ごとの絵で表示する。

   動画の種類:
     idle      … 聞いている（待っている）。ループ。必須
     talk      … 話している。ループ。必須
     nod       … うなずく（1回）。あなたが話し終えたときに流す。なくてもよい
     smile / worried / sad / surprised … 表情つきで聞いている。ループ。なくてもよい（なければ idle）
     talk_sad / talk_worried / talk_smile … 表情つきで話している。ループ。なくてもよい（なければ talk）

   作り方は docs/video-avatar-guide.md */

export type VideoClip =
  | "idle" | "talk" | "nod" | "smile" | "worried" | "sad" | "surprised"
  // 表情つきで話す（悲しい話・困った話・うれしい話）。なければ talk
  | "talk_sad" | "talk_worried" | "talk_smile";

export interface VideoAvatar {
  /** 動画の置き場所（public からのパス） */
  dir: string;
  /** ある動画（idle と talk は必須） */
  clips: VideoClip[];
  /** 拡張子（mp4 を推奨。iPhone でも再生できる） */
  ext?: "mp4" | "webm";
  /** ファイル名の頭につける文字（例: "tanaka_" → tanaka_idle.mp4）。なければ idle.mp4 */
  prefix?: string;
  /** 動画の前半だけを使う秒数（例: { nod: 3 } → うなずきは最初の3秒だけ）。
      動画生成AIは、長さをプロンプトでは決められず、5秒・10秒などで出てくるため */
  seconds?: Partial<Record<VideoClip, number>>;
  /** PCで、動画の左右（または上下）が空くときに、ぼかして敷く絵（小さな画像） */
  backdrop?: string;
}

/** キャラクター（tanaka / sato / suzuki / interviewer / HINA など） → 動画 */
export const VIDEO_AVATARS: Record<string, VideoAvatar> = {
  // 動画を置いたら、ここに書く（あるものだけ）
  tanaka: {
    dir: "/characters/video/tanaka", prefix: "tanaka_",
    clips: ["idle", "talk", "talk_worried", "talk_sad", "talk_smile", "nod", "smile", "worried", "sad", "surprised"],
    seconds: { nod: 3.5, surprised: 5 },   // 1回だけ流す動画（nod は、面接のはじめの「よろしくお願いします」のときだけ流す）
    backdrop: "/characters/video/tanaka/tanaka_backdrop.webp",
  },
  sato: {
    dir: "/characters/video/sato", prefix: "sato_",
    clips: ["idle", "talk", "talk_worried", "talk_sad", "talk_smile", "nod", "smile", "worried", "sad", "surprised"],
    seconds: { nod: 3, surprised: 4.5 },   // 1回だけ流す動画（nod は、面接のはじめの「よろしくお願いします」のときだけ流す）
    backdrop: "/characters/video/sato/sato_backdrop.webp",
  },
  suzuki: {
    dir: "/characters/video/suzuki", prefix: "suzuki_",
    clips: ["idle", "talk", "talk_worried", "talk_sad", "talk_smile", "nod", "smile", "worried", "sad", "surprised"],
    seconds: { nod: 4, surprised: 5 },   // 1回だけ流す動画（nod は、面接のはじめの「よろしくお願いします」のときだけ流す）
    backdrop: "/characters/video/suzuki/suzuki_backdrop.webp",
  },
  interviewer: {
    dir: "/characters/video/interviewer", prefix: "interviewer_",
    clips: ["idle", "talk"],   // 面接官は、お辞儀（interviewer_nod.mp4）を使わない
    backdrop: "/characters/video/interviewer/interviewer_backdrop.webp",
  },
};

/** 表情の名前 → 表情つきの動画（なければ idle） */
const EMOTION_CLIP: Record<string, VideoClip> = {
  happy: "smile", smile: "smile", warm: "smile", smirk: "smile",
  worried: "worried", serious: "worried", angry: "worried",
  sad: "sad",
  surprised: "surprised",
};

export function videoAvatarFor(id: string | undefined): VideoAvatar | null {
  const v = id ? VIDEO_AVATARS[id] : undefined;
  return v && v.clips.includes("idle") && v.clips.includes("talk") ? v : null;
}

/** いまの状態で流す動画を決める（話している > うなずき > 表情 > 待つ） */
export function pickClip(v: VideoAvatar, s: { speaking: boolean; nodding: boolean; emotion?: string }): VideoClip {
  if (s.speaking) {
    // 話の中身に合う顔で話す（悲しい話なら talk_sad など）。なければ、ふつうの talk
    const g = s.emotion ? EMOTION_CLIP[s.emotion] : undefined;
    const t = g && g !== "surprised" ? (`talk_${g}` as VideoClip) : undefined;
    if (t && v.clips.includes(t)) return t;
    // 悲しい話で talk_sad がないときは、困った顔の talk_worried でも、近い
    if (g === "sad" && v.clips.includes("talk_worried")) return "talk_worried";
    return "talk";
  }
  if (s.nodding && v.clips.includes("nod")) return "nod";
  const e = s.emotion ? EMOTION_CLIP[s.emotion] : undefined;
  if (e && v.clips.includes(e)) return e;
  return "idle";
}

export const clipSrc = (v: VideoAvatar, clip: VideoClip) => `${v.dir}/${v.prefix ?? ""}${clip}.${v.ext ?? "mp4"}`;
