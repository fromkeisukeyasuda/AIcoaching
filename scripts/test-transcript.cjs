// Run: node scripts/test-transcript.cjs. No network calls or API keys required.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
function load(file, mocks = {}, cache = new Map()) {
  const absolute = path.resolve(root, file);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const mod = { exports: {} }; cache.set(absolute, mod);
  const source = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const localRequire = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith('@/') || name.startsWith('.')) return load((name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(path.dirname(absolute), name)) + '.ts', mocks, cache);
    return require(name);
  };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename: absolute })(localRequire, mod, mod.exports);
  return mod.exports;
}
const h = load('lib/transcript/helpers.ts');
test('WAV header, signed little endian samples and 90 second body size', () => {
  const wav = Buffer.from(h.encodeWav(new Float32Array([-2, -1, 0, 1, 2, NaN])));
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 16), 'WAVEfmt ');
  assert.equal(wav.readUInt32LE(4), wav.length - 8);
  assert.equal(wav.readUInt16LE(20), 1); assert.equal(wav.readUInt16LE(22), 1);
  assert.equal(wav.readUInt32LE(24), 16000); assert.equal(wav.readUInt32LE(28), 32000);
  assert.equal(wav.readUInt16LE(32), 2); assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.toString('ascii', 36, 40), 'data'); assert.equal(wav.readUInt32LE(40), 12);
  assert.deepEqual(Array.from({ length: 6 }, (_, i) => wav.readInt16LE(44 + i * 2)), [-32768, -32768, 0, 32767, 32767, 0]);
  assert.equal(h.encodeWav(new Float32Array(90 * 16000)).byteLength, 2880044);
});
test('segment boundaries cover all samples exactly, including 30 minutes', () => {
  for (const n of [1, 1440000, 1440001, 1800 * 16000]) {
    const ranges = h.segmentRanges(n);
    assert.equal(ranges[0].start, 0); assert.equal(ranges.at(-1).end, n);
    ranges.forEach((r, i) => { assert.ok(r.end > r.start && r.end - r.start <= 1440000); if (i) assert.equal(r.start, ranges[i - 1].end); });
  }
  assert.equal(h.segmentRanges(1800 * 16000).length, 20);
  assert.throws(() => h.segmentRanges(0));
});
test('utterances merge without mutation; segment swaps are resolved before boundary merging', () => {
  const segment = [{ speaker: 'A', text: 'one' }, { speaker: 'A', text: 'two' }, { speaker: 'B', text: 'three' }];
  assert.equal(h.mergeUtterances(segment)[0].text, 'one two'); assert.equal(segment[0].text, 'one');
  const lines = h.finalizeLines([segment, [{ speaker: 'A', text: 'four' }, { speaker: 'B', text: 'five' }]], { consultants: ['A', 'B'] });
  assert.deepEqual(lines.map(l => [l.no, l.speaker, l.text]), [[1, 'CC', 'one two'], [2, 'CL', 'three four'], [3, 'CC', 'five']]);
  assert.throws(() => h.finalizeLines([segment], { consultants: [] }));
  assert.deepEqual(h.normalizeUtterances({ utterances: [{ speaker: 'A', text: '  ' }] }), []);
  assert.throws(() => h.normalizeUtterances({ utterances: [{ speaker: 'CL', text: 'x' }] }));
  assert.equal(h.normalizeUtterances({ utterances: [{ speaker: 'A', text: 'a'.repeat(6000) }] })[0].text.length, 5000);
});
const lines = Array.from({ length: 6 }, (_, i) => ({ no: i + 1, speaker: i % 2 ? 'CL' : 'CC', text: `line ${i + 1}` }));
const result = () => ({ scores: [{ category: 'one', score: 99, feedback: '1 CC feedback' }, { category: 'two', score: -9, feedback: '2 CL feedback' }], overallScore: 999, summary: 'summary', strengths: [1, 2, 3].map(no => ({ no, feedback: 'strength' })), improvements: [2, 4, 6].map(no => ({ no, feedback: 'improve' })), alternatives: [1, 3, 5].map(no => ({ no, text: 'alternative', reason: 'reason' })) });
test('evaluation clamps scores, recomputes total and validates real line references', () => {
  const categories = [{ name: 'one' }, { name: 'two' }];
  const normalized = h.normalizeResult(result(), categories, lines);
  assert.equal(normalized.overallScore, 50); assert.deepEqual(normalized.scores.map(s => s.score), [10, 0]);
  for (const mutate of [r => r.scores.pop(), r => r.scores[0].score = NaN, r => r.strengths[0].no = 999, r => r.alternatives[0].no = 2, r => r.alternatives[0].no = 3, r => r.improvements.pop()]) {
    const r = result(); mutate(r); assert.throws(() => h.normalizeResult(r, categories, lines));
  }
  assert.throws(() => h.validateLines([{ no: 2, speaker: 'CC', text: 'x' }]));
});
test('history preserves edits, newest twenty, results and job ids', () => {
  const previous = global.localStorage; const data = new Map();
  global.localStorage = { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v) };
  try {
    const s = load('lib/transcript/storage.ts');
    for (let i = 0; i < 22; i++) s.saveTranscriptJob({ id: `job-${i}`, fileName: 'audio.wav', createdAt: new Date(1700000000000 + i).toISOString(), lines });
    assert.equal(s.readTranscriptHistory().length, 20); assert.equal(s.readTranscriptHistory()[0].id, 'job-21');
    const job = s.readTranscriptHistory()[0]; job.lines = []; job.result = result(); s.saveTranscriptJob(job);
    assert.deepEqual(s.readTranscriptHistory()[0].lines, []); assert.ok(s.readTranscriptHistory()[0].result);
    data.set('transcriptHistory', '{'); assert.deepEqual(s.readTranscriptHistory(), []);
  } finally { global.localStorage = previous; }
});
test('segment route charges once per job, retries without refunds, rejects invalid WAV before credits', async () => {
  const previous = process.env.GEMINI_API_KEY; process.env.GEMINI_API_KEY = 'test-only';
  let used = 0, aiCalls = 0, fail = false; const refs = new Set();
  const route = load('app/api/transcript/segment/route.ts', {
    '@/lib/auth/who': { whoAmI: async () => ({ subject: 'test', plan: 'free' }) },
    '@/lib/credits': { useCredit: async (_, __, kind, ref) => { assert.equal(kind, 'transcript'); if (refs.has(ref)) return true; if (used) return false; refs.add(ref); used++; return true; } },
    '@/lib/llm': { transcribeAudio: async () => { aiCalls++; if (fail) throw Error('failure'); return '{"utterances":[{"speaker":"A","text":"test"}]}'; } },
  });
  const send = (id, index = 0, audio = h.encodeWav(new Float32Array(160))) => route.POST(new Request(`http://localhost/api/transcript/segment?job=${id}&index=${index}&total=2&uid=valid&plan=free`, { method: 'POST', headers: { 'Content-Type': 'audio/wav' }, body: audio }));
  try {
    assert.equal((await send('one', 0, new ArrayBuffer(50))).status, 400); assert.equal(used, 0);
    fail = true; assert.equal((await send('one')).status, 500); assert.equal(used, 1);
    fail = false; assert.equal((await send('one')).status, 200); assert.equal((await send('one', 1)).status, 200);
    assert.equal(used, 1); assert.equal(aiCalls, 3);
    const denied = await send('two'); assert.equal(denied.status, 402); assert.equal((await denied.json()).code, 'no_credit');
    delete process.env.GEMINI_API_KEY; assert.equal((await send('one')).status, 503);
  } finally { if (previous === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previous; }
});

test('finalize preserves source text, caps input and rejects incomplete speaker mappings', async () => {
  let calls = 0, mapping = ['A', 'B'];
  const route = load('app/api/transcript/finalize/route.ts', {
    '@/lib/json': { completeJson: async opts => { calls++; assert.equal(opts.role, 'eval'); return { consultants: mapping }; } },
  });
  const body = { jobId: 'job-1', segments: [[{ speaker: 'A', text: 'question' }, { speaker: 'B', text: 'answer' }], [{ speaker: 'A', text: 'continued' }, { speaker: 'B', text: 'reflection' }]] };
  const send = data => route.POST(new Request('http://localhost/api/transcript/finalize', { method: 'POST', body: JSON.stringify(data) }));
  const response = await send(body); assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).lines.map(l => [l.no, l.speaker, l.text]), [[1, 'CC', 'question'], [2, 'CL', 'answer continued'], [3, 'CC', 'reflection']]);
  mapping = ['A']; assert.equal((await send(body)).status, 500);
  assert.equal((await send({ ...body, jobId: '' })).status, 400);
  assert.equal((await send({ ...body, extra: 'a'.repeat(60000) })).status, 400);
  assert.equal(calls, 2);
});

test('evaluation uses selected exam categories, normalizes scores and validates before AI', async () => {
  let calls = 0;
  const route = load('app/api/transcript/evaluate/route.ts', {
    '@/lib/exam': { examCategories: body => { assert.equal(body, 'jcda'); return [{ name: 'one' }, { name: 'two' }]; } },
    '@/lib/json': { completeJson: async opts => { calls++; assert.equal(opts.role, 'eval'); assert.match(opts.prompt, /JCDA/); return result(); } },
  });
  const send = data => route.POST(new Request('http://localhost/api/transcript/evaluate', { method: 'POST', body: JSON.stringify(data) }));
  const body = { jobId: 'job-1', lines, examBody: 'jcda' };
  const res = await send(body); assert.equal(res.status, 200); assert.equal((await res.json()).overallScore, 50);
  assert.equal((await send({ ...body, lines: lines.slice(0, 2) })).status, 400);
  assert.equal((await send({ ...body, jobId: null })).status, 400);
  assert.equal(calls, 1);
});

test('Gemini transcription sends inline audio, JSON mode and follows model redirects', async () => {
  const previousFetch = global.fetch, previousKey = process.env.GEMINI_API_KEY, previousModel = process.env.AI_TRANSCRIBE_MODEL;
  process.env.GEMINI_API_KEY = 'test-only'; process.env.AI_TRANSCRIBE_MODEL = 'gemini:gemini-test';
  let calls = 0;
  global.fetch = async (url, init) => {
    calls++;
    const body = JSON.parse(init.body);
    assert.deepEqual(body.contents, [{ role: 'user', parts: [{ inline_data: { mime_type: 'audio/wav', data: 'AQID' } }, { text: 'transcribe' }] }]);
    assert.equal(body.generationConfig.responseMimeType, 'application/json');
    if (calls === 1) return new Response('models/gemini-next not found', { status: 404 });
    assert.match(url, /gemini-next:generateContent/);
    return Response.json({ candidates: [{ content: { parts: [{ text: '{"utterances":[]}' }] } }] });
  };
  try {
    const llm = load('lib/llm.ts');
    assert.equal(await llm.transcribeAudio({ audio: Buffer.from([1,2,3]), mimeType: 'audio/wav', prompt: 'transcribe', maxTokens: 100 }), '{"utterances":[]}');
    assert.equal(calls, 2);
    process.env.AI_TRANSCRIBE_MODEL = 'anthropic';
    await assert.rejects(llm.transcribeAudio({ audio: Buffer.alloc(0), mimeType: 'audio/wav', prompt: '', maxTokens: 1 }));
  } finally {
    global.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.GEMINI_API_KEY; else process.env.GEMINI_API_KEY = previousKey;
    if (previousModel === undefined) delete process.env.AI_TRANSCRIBE_MODEL; else process.env.AI_TRANSCRIBE_MODEL = previousModel;
  }
});
