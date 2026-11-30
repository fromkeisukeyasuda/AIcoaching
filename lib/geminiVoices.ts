/* 読み上げの声（Gemini の音声）。相談者・面接官ごとに、声と話し方を決める。
   声の名前は、Gemini の用意した声（Kore、Puck、Charon など）。日本語も話せる */

export interface GeminiVoice {
  /** Gemini の声の名前 */
  voice: string;
  /** 話し方の指示（英語で書くと、安定する） */
  style: string;
}

export const GEMINI_VOICES: Record<string, GeminiVoice> = {
  tanaka: { voice: "Orus", style: "a Japanese man in his early 30s, a new team leader, speaking calmly and a little tiredly, natural conversational pace" },
  sato: { voice: "Leda", style: "a Japanese woman in her late 20s, gentle and slightly worried, natural conversational pace" },
  suzuki: { voice: "Iapetus", style: "a Japanese man in his mid 30s, calm and thoughtful, natural conversational pace" },
  interviewer: { voice: "Charon", style: "a Japanese male exam interviewer in his 50s, calm, polite and clear, unhurried" },
  HINA: { voice: "Aoede", style: "a young Japanese woman, friendly and soft, natural conversational pace" },
  MIKA: { voice: "Kore", style: "a Japanese woman in her 30s, composed and a little reserved, natural conversational pace" },
  HARU: { voice: "Puck", style: "a young Japanese man, bright but a little nervous, natural conversational pace" },
};

export const DEFAULT_GEMINI_VOICE: GeminiVoice = { voice: "Kore", style: "a Japanese adult, natural and calm conversational tone" };

/** 相談者の名前・見た目から、声を選ぶ */
export function geminiVoiceKeyFor(clientName: string, avatar?: string): string {
  if (avatar && GEMINI_VOICES[avatar]) return avatar;
  if (clientName.includes("田中")) return "tanaka";
  if (clientName.includes("佐藤")) return "sato";
  if (clientName.includes("鈴木")) return "suzuki";
  return "default";
}

export const geminiVoiceOf = (key?: string | null): GeminiVoice => (key && GEMINI_VOICES[key]) || DEFAULT_GEMINI_VOICE;
