import { MAX_TEXT } from "./helpers";

/** Content-Lengthを信用せず、読み込み中も上限を確認する。 */
export async function readLimited(req: Request, limit: number): Promise<Uint8Array> {
  if (Number(req.headers.get("content-length")) > limit) throw new Error("送信内容が、長すぎます。");
  const reader = req.body?.getReader();
  if (!reader) throw new Error("送信内容が、ありません。");
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) { await reader.cancel(); throw new Error("送信内容が、長すぎます。"); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) { out.set(chunk, offset); offset += chunk.length; }
  return out;
}

export async function readTextBody(req: Request): Promise<Record<string, unknown>> {
  const content = new TextDecoder("utf-8", { fatal: true }).decode(await readLimited(req, MAX_TEXT * 4));
  if (content.length > MAX_TEXT) throw new Error("送信内容は、60,000字以内にしてください。");
  const body = JSON.parse(content);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("送信内容を、確認してください。");
  return body;
}
