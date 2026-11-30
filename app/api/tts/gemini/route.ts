// 読み上げ（Gemini の音声）。人に近い、自然な日本語の声で、1文ずつ WAV を返す。
// 初期状態では使わない（読み上げは VOICEVOX）。使うときは TTS_PROVIDER=gemini と、GEMINI_API_KEY（または GOOGLE_API_KEY）を設定する。
// モデルは AI_TTS_MODEL で変えられる
import { geminiVoiceOf } from "@/lib/geminiVoices";

export const maxDuration = 60;

const MAX_TEXT_LENGTH = 300; // 1回の読み上げは1文ずつ。長すぎる依頼は断る（費用を守るため）
const BASE = () => (process.env.GEMINI_API_BASE?.trim() || "https://generativelanguage.googleapis.com/v1beta").replace(/\/+$/, "");
const KEY = () => process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim() || "";
const ENABLED = () => process.env.TTS_PROVIDER?.trim().toLowerCase() === "gemini" && !!KEY();
const MODELS = () => [process.env.AI_TTS_MODEL?.trim(), "gemini-2.5-flash-preview-tts", "gemini-2.5-flash-tts"].filter(Boolean) as string[];

/** 16bit・モノラルの PCM に、WAV の頭（44バイト）を付ける */
function pcmToWav(pcm: Buffer, rate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8);
  h.write("fmt ", 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write("data", 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

export async function GET() {
  // 使えるか（キーがあるか）だけを返す。中身は返さない
  return Response.json({ available: ENABLED() });
}

export async function POST(req: Request) {
  const { text, voice: key }: { text: string; voice?: string } = await req.json();
  if (!text?.trim()) return Response.json({ error: "テキストが空です" }, { status: 400 });
  if (text.length > MAX_TEXT_LENGTH) return Response.json({ error: "テキストが長すぎます" }, { status: 413 });
  if (!ENABLED()) return Response.json({ error: "Gemini の読み上げは、使わない設定です（TTS_PROVIDER=gemini で使えます）。" }, { status: 503 });

  const v = geminiVoiceOf(key);
  const body = {
    contents: [{ role: "user", parts: [{ text: `Say the following Japanese line exactly as written, in the voice of ${v.style}. Do not add or read anything else.\n${text.trim()}` }] }],
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: v.voice } } },
    },
  };

  let lastError = "";
  for (const model of MODELS()) {
    try {
      const res = await fetch(`${BASE()}/models/${model}:generateContent`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": KEY() },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        lastError = `${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`;
        if (res.status === 404) continue; // このモデルが使えないときは、次のモデルで
        break;
      }
      const data = await res.json();
      const part = data?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: { data?: string } }) => p?.inlineData?.data);
      const b64: string | undefined = part?.inlineData?.data;
      if (!b64) { lastError = "音声が返ってきませんでした"; break; }
      const mime: string = part.inlineData.mimeType ?? "";
      const rate = Number(mime.match(/rate=(\d+)/)?.[1]) || 24000;
      const wav = pcmToWav(Buffer.from(b64, "base64"), rate);
      return new Response(new Uint8Array(wav), { headers: { "Content-Type": "audio/wav", "Cache-Control": "no-store" } });
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }
  console.warn("[tts/gemini] failed:", lastError);
  return Response.json({ error: "音声を作れませんでした。" }, { status: 502 });
}
