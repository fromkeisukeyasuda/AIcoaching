// Run with: node scripts/test-essay.cjs (also works without child-process access).
// The real route is loaded with in-memory auth, credit and AI adapters. No API calls.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
function load(file, mocks = {}, cache = new Map()) {
  const absolute = path.resolve(root, file);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const mod = { exports: {} };
  cache.set(absolute, mod);
  const source = ts.transpileModule(fs.readFileSync(absolute, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const localRequire = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/") || name.startsWith(".")) {
      const target = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(absolute), name);
      return load(`${target}.ts`, mocks, cache);
    }
    return require(name);
  };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename: absolute })(localRequire, mod, mod.exports);
  return mod.exports;
}

const { essayProblems } = load("lib/essay/problems.ts");
const { countChars } = load("lib/essay/types.ts");
const { normalizeEssayResult } = load("lib/essay/normalize.ts");
const problem = essayProblems[0];
const answers = Object.fromEntries(problem.questions.map((q) => [q.id, q.modelAnswer]));
const aiResult = () => ({
  questions: problem.questions.map((q) => ({ id: q.id, score: q.points, goodPoints: ["根拠がある。"], problems: [], correctedAnswer: q.modelAnswer })),
  overallComment: "根拠を示して、整理できています。",
});

function harness() {
  let credits = 1;
  let calls = 0;
  let refunds = 0;
  let fail = false;
  let malformed = false;
  const refs = new Set();
  const route = load("app/api/essay/route.ts", {
    "@/lib/auth/who": { whoAmI: async (uid) => uid === "valid" ? { subject: "u:valid", plan: "free" } : null },
    "@/lib/credits": {
      useCredit: async (subject, plan, kind, ref) => {
        assert.equal(kind, "essay");
        assert.equal(ref.length, 64);
        if (refs.has(ref)) return true;
        if (!credits) return false;
        credits--; refs.add(ref); return true;
      },
      refundCredit: async (subject, plan, kind, ref) => { credits++; refs.delete(ref); refunds++; },
    },
    "@/lib/json": { completeJson: async () => { calls++; if (fail) throw new Error("AI unavailable"); return malformed ? { questions: [] } : aiResult(); } },
  });
  return {
    send: (patch = {}) => route.POST(new Request("http://localhost/api/essay", { method: "POST", body: JSON.stringify({ problemId: problem.id, answers, uid: "valid", plan: "free", attemptId: "attempt-1", ...patch }) })),
    route,
    setFail: (value) => { fail = value; },
    setMalformed: (value) => { malformed = value; },
    state: () => ({ credits, calls, refunds }),
  };
}

test("three original cases have numbered lines, four questions and answers within limits", () => {
  assert.equal(essayProblems.length, 3);
  assert.equal(new Set(essayProblems.map((p) => p.id)).size, 3);
  for (const p of essayProblems) {
    assert.ok(p.transcript.length >= 15 && p.transcript.length <= 25);
    p.transcript.forEach((line, index) => { assert.equal(line.no, index + 1); assert.ok(["CL", "CC"].includes(line.speaker)); });
    assert.equal(p.questions.length, 4);
    assert.equal(p.questions.reduce((sum, q) => sum + q.points, 0), 100);
    p.questions.forEach((q) => { assert.ok(countChars(q.modelAnswer) <= q.maxChars); assert.ok(q.rubric.length); });
  }
  assert.equal(countChars("あ😀、\n "), 5);
});

test("normalization clamps scores and Unicode character limits; rejects missing or invalid grades", () => {
  const raw = aiResult();
  raw.questions[0].score = 999;
  raw.questions[1].score = -3;
  raw.questions[0].correctedAnswer = "😀".repeat(200);
  const result = normalizeEssayResult(raw, problem);
  assert.equal(result.questions[0].score, 20);
  assert.equal(result.questions[1].score, 0);
  assert.equal(countChars(result.questions[0].correctedAnswer), 100);
  assert.throws(() => normalizeEssayResult({ ...raw, questions: raw.questions.slice(1) }, problem));
  raw.questions[0].score = NaN;
  assert.throws(() => normalizeEssayResult(raw, problem));
});

test("route charges one essay credit; identical retry succeeds at zero; changed answers return 402", async () => {
  const h = harness();
  assert.equal((await h.send()).status, 200);
  assert.equal((await h.send()).status, 200);
  assert.deepEqual(h.state(), { credits: 0, calls: 2, refunds: 0 });
  const blocked = await h.send({ answers: { ...answers, q1: "別の答案。" } });
  assert.equal(blocked.status, 402);
  assert.equal((await blocked.json()).code, "no_credit");
  assert.equal((await h.send({ attemptId: "attempt-2" })).status, 402);
});

test("AI failure refunds credit and the same attempt can be retried", async () => {
  const h = harness();
  h.setFail(true);
  assert.equal((await h.send()).status, 500);
  assert.deepEqual(h.state(), { credits: 1, calls: 1, refunds: 1 });
  h.setFail(false);
  assert.equal((await h.send()).status, 200);
  assert.equal(h.state().credits, 0);
});

test("invalid requests are rejected before consuming credit", async () => {
  const h = harness();
  assert.equal((await h.send({ problemId: "missing" })).status, 404);
  assert.equal((await h.send({ answers: {} })).status, 400);
  assert.equal((await h.send({ answers: { ...answers, q1: "あ".repeat(101) } })).status, 400);
  assert.equal((await h.send({ attemptId: "" })).status, 400);
  assert.equal((await h.send({ uid: "invalid" })).status, 400);
  assert.equal((await h.route.POST(new Request("http://localhost/api/essay", { method: "POST", body: "{" }))).status, 400);
  assert.deepEqual(h.state(), { credits: 1, calls: 0, refunds: 0 });
});

test("malformed AI grades also refund credit", async () => {
  const h = harness();
  h.setMalformed(true);
  assert.equal((await h.send()).status, 500);
  assert.deepEqual(h.state(), { credits: 1, calls: 1, refunds: 1 });
});

test("local history keeps newest 50, replaces retries and tolerates damaged storage", () => {
  const data = new Map();
  const previous = global.localStorage;
  global.localStorage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) };
  try {
    const { saveEssayAttempt, readEssayHistory, readEssayDraft, draftKey } = load("lib/essay/storage.ts");
    for (let i = 0; i < 52; i++) saveEssayAttempt({ id: String(i), problemId: problem.id, createdAt: new Date().toISOString(), answers, result: aiResult() });
    assert.equal(readEssayHistory().length, 50);
    assert.equal(readEssayHistory()[0].id, "51");
    saveEssayAttempt(readEssayHistory()[0]);
    assert.equal(readEssayHistory().length, 50);
    data.set(draftKey(problem.id), JSON.stringify({ answers, attemptId: "pending-id", pending: true }));
    assert.equal(readEssayDraft(problem.id).attemptId, "pending-id");
    assert.equal(readEssayDraft(problem.id).pending, true);
    data.set("essayHistory", "{bad");
    assert.deepEqual(readEssayHistory(), []);
  } finally { global.localStorage = previous; }
});
