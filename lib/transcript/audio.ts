import { TRANSCRIPT_MAX_MINUTES } from "@/lib/creditDefs";
import { SAMPLE_RATE } from "./helpers";

export async function decodeFile(file: File): Promise<Float32Array> {
  // メタデータで長さが分かれば、大きな音声を展開する前に止める。
  const url = URL.createObjectURL(file);
  const audio = document.createElement("audio");
  try {
    const duration = await new Promise<number>((resolve) => {
      const finish = (value: number) => { clearTimeout(timer); audio.onloadedmetadata = null; audio.onerror = null; resolve(value); };
      const timer = setTimeout(() => finish(NaN), 5000);
      audio.onloadedmetadata = () => finish(audio.duration);
      audio.onerror = () => finish(NaN);
      audio.preload = "metadata"; audio.src = url;
    });
    if (Number.isFinite(duration) && duration > TRANSCRIPT_MAX_MINUTES * 60) throw new Error(`音声は、${TRANSCRIPT_MAX_MINUTES}分以内のものを選んでください。`);
  } finally { audio.removeAttribute("src"); audio.load(); URL.revokeObjectURL(url); }
  const context = new AudioContext({ sampleRate: SAMPLE_RATE });
  try {
    let decoded: AudioBuffer;
    try { decoded = await context.decodeAudioData(await file.arrayBuffer()); }
    catch { throw new Error("この音声を、読み込めませんでした。m4a、mp3、wav、webm、ogg、aacの別の形式に変換し、もう一度お試しください。対応する形式は、ブラウザによって異なります。"); }
    if (!decoded.length || decoded.duration > TRANSCRIPT_MAX_MINUTES * 60) throw new Error(`音声は、${TRANSCRIPT_MAX_MINUTES}分以内のものを選んでください。`);
    if (decoded.sampleRate !== SAMPLE_RATE) throw new Error("16kHzで、音声を読み込めませんでした。別のブラウザで、お試しください。");
    const mono = new Float32Array(decoded.length);
    for (let channel = 0; channel < decoded.numberOfChannels; channel++) {
      const samples = decoded.getChannelData(channel);
      for (let i = 0; i < samples.length; i++) mono[i] += samples[i] / decoded.numberOfChannels;
    }
    return mono;
  } finally { await context.close(); }
}
