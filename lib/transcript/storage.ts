import { validJobId, type TranscriptJob } from "./helpers";

const KEY = "transcriptHistory";
export function readTranscriptHistory(): TranscriptJob[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter((job): job is TranscriptJob => {
      try { return validJobId(job.id) && typeof job.fileName === "string" && typeof job.createdAt === "string" && Number.isFinite(Date.parse(job.createdAt)) && Array.isArray(job.lines) && job.lines.every((line: { no: number; speaker: string; text: string }, i: number) => line.no === i + 1 && ["CL", "CC"].includes(line.speaker) && typeof line.text === "string"); }
      catch { return false; }
    }).slice(0, 20);
  } catch { return []; }
}
export function saveTranscriptJob(job: TranscriptJob): TranscriptJob[] {
  const rows = [...readTranscriptHistory().filter((row) => row.id !== job.id), job]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)).slice(0, 20);
  localStorage.setItem(KEY, JSON.stringify(rows));
  return rows;
}
