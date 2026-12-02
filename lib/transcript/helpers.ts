import type { ExamBody } from "@/lib/settings";

export const SAMPLE_RATE = 16000;
export const SEGMENT_SECONDS = 90;
export const MAX_TEXT = 60000;
export const validJobId = (v: unknown): v is string => typeof v === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(v);
export interface Utterance { speaker: "A" | "B"; text: string }
export interface TranscriptLine { no: number; speaker: "CL" | "CC"; text: string }
export interface TranscriptResult {
  scores: { category: string; score: number; maxScore: number; feedback: string }[];
  overallScore: number; summary: string;
  strengths: { no: number; feedback: string }[];
  improvements: { no: number; feedback: string }[];
  alternatives: { no: number; text: string; reason: string }[];
}
export interface TranscriptJob {
  id: string; fileName: string; createdAt: string; lines: TranscriptLine[];
  result?: TranscriptResult; examBody?: ExamBody;
}

export function segmentRanges(length: number, rate = SAMPLE_RATE): { start: number; end: number }[] {
  if (!Number.isSafeInteger(length) || length <= 0 || !Number.isSafeInteger(rate) || rate <= 0) throw new Error("音声の長さが、正しくありません。");
  const size = rate * SEGMENT_SECONDS;
  return Array.from({ length: Math.ceil(length / size) }, (_, i) => ({ start: i * size, end: Math.min(length, (i + 1) * size) }));
}

export function encodeWav(samples: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const tag = (offset: number, text: string) => { for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i)); };
  tag(0, "RIFF"); view.setUint32(4, buffer.byteLength - 8, true); tag(8, "WAVE");
  tag(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, SAMPLE_RATE, true); view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); tag(36, "data"); view.setUint32(40, samples.length * 2, true);
  samples.forEach((sample, i) => { const s = Math.max(-1, Math.min(1, Number.isFinite(sample) ? sample : 0)); view.setInt16(44 + i * 2, Math.round(s * (s < 0 ? 32768 : 32767)), true); });
  return buffer;
}

export function normalizeUtterances(raw: unknown): Utterance[] {
  const list = (raw as { utterances?: unknown })?.utterances;
  if (!Array.isArray(list) || list.length > 500) throw new Error("発言を、読み取れませんでした。");
  const rows: Utterance[] = [];
  for (const row of list) {
    if (!row || !["A", "B"].includes(row.speaker) || typeof row.text !== "string") throw new Error("発言の形式が、正しくありません。");
    const text = row.text.trim().slice(0, 5000);
    if (text) rows.push({ speaker: row.speaker, text });
  }
  if (JSON.stringify(rows).length > MAX_TEXT) throw new Error("発言が、長すぎます。");
  return mergeUtterances(rows);
}

export function mergeUtterances<T extends { speaker: string; text: string }>(rows: T[]): T[] {
  const out: T[] = [];
  for (const row of rows) {
    if (out.length && out[out.length - 1].speaker === row.speaker) out[out.length - 1].text += ` ${row.text}`;
    else out.push({ ...row });
  }
  return out;
}

/** 話者ごとの番号。CC1、CL1、CC2、CL2 のように、CCとCLそれぞれで、1から数える（行番号 no の順に対応） */
export function speakerLabels(lines: { speaker: string }[]): string[] {
  const count: Record<string, number> = {};
  return lines.map((l) => { count[l.speaker] = (count[l.speaker] ?? 0) + 1; return `${l.speaker}${count[l.speaker]}`; });
}

/** 相槌だけの発言（「はい」「うんうん」「なるほど」など）。長い言葉から先に並べる */
const BACKCHANNELS = ["なるほどですね", "そうなんですね", "そうなんですか", "そうなんだ", "そうですよね", "そうですか", "そうですね", "なるほどね", "なるほど", "うんうん", "はいはい", "ふんふん", "たしかに", "確かに", "ですよね", "そっか", "うーん", "うん", "はい", "ええ", "ふん", "ああ", "あー", "あぁ", "あっ", "あ", "へえ", "へぇ", "ほう", "はあ", "ふむ", "うーむ", "ん"];
const BACKCHANNEL_ONLY = new RegExp(String.raw`^(?:(?:${BACKCHANNELS.join("|")})[、。．，,！!？?…ー〜~\s]*)+$`);

/** 相槌だけのCCの発言は、直前のCLの発言の最後に、かっこ書きで入れる（行としては、残さない） */
export function absorbBackchannels<T extends { speaker: string; text: string }>(rows: T[]): T[] {
  const out: T[] = [];
  for (const row of rows) {
    const prev = out[out.length - 1];
    const word = row.text.trim().replace(/[。．！!？?\s]+$/, "");
    if (row.speaker === "CC" && prev?.speaker === "CL" && word && BACKCHANNEL_ONLY.test(row.text.trim())) {
      prev.text = `${prev.text}（${word}）`;
    } else out.push({ ...row });
  }
  return out;
}

export function finalizeLines(segments: Utterance[][], raw: unknown): TranscriptLine[] {
  const mappings = (raw as { consultants?: unknown })?.consultants;
  if (!Array.isArray(mappings) || mappings.length !== segments.length || mappings.some((s) => s !== "A" && s !== "B")) throw new Error("CL・CCを、判定できませんでした。");
  const rows = segments.flatMap((segment, i) => segment.map((u) => ({ speaker: (u.speaker === mappings[i] ? "CC" : "CL") as "CC" | "CL", text: u.text })));
  const lines = mergeUtterances(absorbBackchannels(rows)).map((row, i) => ({ ...row, no: i + 1 }));
  if (!lines.length) throw new Error("発言が、見つかりませんでした。音声を、確認してください。");
  return lines;
}

export function validateLines(value: unknown): TranscriptLine[] {
  if (!Array.isArray(value) || !value.length || value.length > 2000 || JSON.stringify(value).length > MAX_TEXT) throw new Error("逐語録は、空欄をなくし、60,000字以内にしてください。");
  return value.map((row, i) => {
    if (!row || row.no !== i + 1 || !["CL", "CC"].includes(row.speaker) || typeof row.text !== "string" || !row.text.trim()) throw new Error("行番号と、発言を確認してください。");
    return { no: i + 1, speaker: row.speaker, text: row.text.trim() };
  });
}

function text(v: unknown): string {
  if (typeof v !== "string" || !v.trim()) throw new Error("評価の文章を、読み取れませんでした。");
  return v.trim().slice(0, 3000);
}
export function normalizeResult(raw: unknown, categories: { name: string }[], lines: TranscriptLine[]): TranscriptResult {
  const labels = speakerLabels(lines);
  const r = raw as Record<string, unknown>;
  if (!r || !Array.isArray(r.scores)) throw new Error("評価を、読み取れませんでした。");
  const scores = categories.map(({ name }) => {
    const s = (r.scores as Record<string, unknown>[]).find((s) => s?.category === name);
    if (!s || typeof s.score !== "number" || !Number.isFinite(s.score)) throw new Error("評価の点数を、読み取れませんでした。");
    const feedback = text(s.feedback);
    if (!lines.some((l, i) => feedback.includes(labels[i]) || feedback.includes(`${l.no} ${l.speaker}`))) throw new Error("評価の根拠となる行が、ありません。");
    return { category: name, score: Math.max(0, Math.min(10, Math.round(s.score))), maxScore: 10, feedback };
  });
  function points(key: "strengths" | "improvements") {
    const list = r[key];
    if (!Array.isArray(list) || list.length !== 3) throw new Error("評価の項目が、足りません。");
    return list.map((p) => { if (!p || !lines.some((l) => l.no === p.no)) throw new Error("評価の行番号が、正しくありません。"); return { no: p.no as number, feedback: text(p.feedback) }; });
  }
  if (!Array.isArray(r.alternatives) || r.alternatives.length < 3 || r.alternatives.length > 5) throw new Error("別の応答例を、読み取れませんでした。");
  const alternatives = r.alternatives.map((a) => {
    if (!a || !lines.some((l) => l.no === a.no && l.speaker === "CC")) throw new Error("応答例の行番号が、正しくありません。");
    return { no: a.no as number, text: text(a.text), reason: text(a.reason) };
  });
  if (new Set(alternatives.map((a) => a.no)).size !== alternatives.length) throw new Error("応答例の行が、重複しています。");
  return { scores, overallScore: Math.round(scores.reduce((sum, s) => sum + s.score, 0) / (scores.length * 10) * 100), summary: text(r.summary), strengths: points("strengths"), improvements: points("improvements"), alternatives };
}
