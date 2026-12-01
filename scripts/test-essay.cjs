// node scripts/test-essay.cjs で実行します。子プロセスの起動は不要です。
// 認証・クレジット・AIを置き換え、実際のAPIを呼ばずにルートを検証します。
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
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  const localRequire = (name) => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name.startsWith("@/") || name.startsWith(".")) {
      const target = name.startsWith("@/") ? path.join(root, name.slice(2)) : path.resolve(path.dirname(absolute), name);
      return load(fs.existsSync(`${target}.ts`) ? `${target}.ts` : `${target}.tsx`, mocks, cache);
    }
    return require(name);
  };
  vm.runInThisContext(`(function(require,module,exports){${source}\n})`, { filename: absolute })(localRequire, mod, mod.exports);
  return mod.exports;
}

const { essayProblems, essayProblemsFor, getEssayProblem } = load("lib/essay/problems.ts");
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
    "@/lib/json": { completeJson: async ({ prompt }) => {
      calls++;
      if (fail) throw new Error("AI unavailable");
      const selected = essayProblems.find((p) => prompt.includes(`"id":"${p.id}"`));
      assert.ok(selected);
      return malformed ? { questions: [] } : {
        questions: selected.questions.map((q) => ({ id: q.id, score: q.points, goodPoints: [], problems: [], correctedAnswer: q.modelAnswer })),
        overallComment: "根拠を確かめ、振り返りましょう。",
      };
    } },
  });
  return {
    send: (patch = {}) => route.POST(new Request("http://localhost/api/essay", { method: "POST", body: JSON.stringify({ problemId: problem.id, answers, uid: "valid", plan: "free", attemptId: "attempt-1", ...patch }) })),
    route,
    setFail: (value) => { fail = value; },
    setMalformed: (value) => { malformed = value; },
    state: () => ({ credits, calls, refunds }),
  };
}

test("両団体の18題が、本番の構成・配点・字数を満たす", () => {
  assert.equal(essayProblems.length, 18);
  assert.equal(new Set(essayProblems.map((p) => p.id)).size, 18);
  for (const body of ["council", "jcda"]) {
    assert.deepEqual(essayProblemsFor(body).map((p) => p.level), ["基礎", "基礎", "基礎", "標準", "標準", "標準", "応用", "応用", "応用"]);
  }
  for (const p of essayProblems) {
    if (p.examBody === "council") {
      assert.equal(p.paragraphs.filter((row) => row.underline).length, 1);
      assert.ok(p.paragraphs.filter((row) => row.kind === "cl").length >= 6);
      assert.ok([3, 4].includes(p.paragraphs.filter((row) => row.kind === "cc").length));
      assert.deepEqual(p.questions.map((q) => q.points), [10, 10, 10, 10, 10]);
      assert.deepEqual(p.questions.map((q) => q.lines), [2, 2, 2, 3, 5]);
    } else {
      assert.equal(p.common.length, 7);
      p.common.forEach((row, index) => {
        assert.equal(row.speaker, index % 2 === 0 ? "CL" : "CCt");
        assert.equal(row.no, Math.floor(index / 2) + 1);
      });
      for (const rows of [p.laterA, p.laterB]) {
        assert.equal(rows.length, 8);
        rows.forEach((row, index) => {
          assert.equal(row.speaker, index % 2 === 0 ? "CCt" : "CL");
          assert.equal(row.no, 4 + Math.ceil(index / 2));
        });
      }
      assert.deepEqual(p.questions.map((q) => q.points), [15, 10, 10, 15]);
      assert.deepEqual(p.questions.map((q) => q.lines), [5, 2, 3, 5]);
      assert.equal(new Set(p.questions[0].keywords).size, 5);
      p.questions[0].keywords.forEach((word) => assert.ok(p.questions[0].modelAnswer.includes(word)));
    }
    assert.equal(p.questions.reduce((sum, q) => sum + q.points, 0), 50);
    assert.equal(new Set(p.questions.map((q) => q.group?.id ?? q.id)).size, p.examBody === "council" ? 4 : 3);
    p.questions.forEach((q) => {
      assert.equal(q.maxChars, q.lines * 40);
      assert.ok(countChars(q.modelAnswer) <= q.maxChars, `${p.id}/${q.id}: ${countChars(q.modelAnswer)}字`);
      assert.equal(q.rubric.length, 3);
    });
  }
  assert.equal(getEssayProblem("return-to-work"), undefined);
  assert.equal(countChars("あ😀、\n "), 5);
});

test("normalization clamps scores and Unicode character limits; rejects missing or invalid grades", () => {
  const raw = aiResult();
  raw.questions[0].score = 999;
  raw.questions[1].score = -3;
  raw.questions[0].correctedAnswer = "😀".repeat(200);
  const result = normalizeEssayResult(raw, problem);
  assert.equal(result.questions[0].score, 10);
  assert.equal(result.questions[1].score, 0);
  assert.equal(countChars(result.questions[0].correctedAnswer), 80);
  assert.throws(() => normalizeEssayResult({ ...raw, questions: raw.questions.slice(1) }, problem));
  raw.questions[0].score = NaN;
  assert.throws(() => normalizeEssayResult(raw, problem));
});

test("全6題を全設問の答案付きで採点APIへ送信できる", async () => {
  for (const p of essayProblems) {
    const h = harness();
    const response = await h.send({ problemId: p.id, answers: Object.fromEntries(p.questions.map((q) => [q.id, q.modelAnswer])) });
    assert.equal(response.status, 200, p.id);
    const result = await response.json();
    assert.equal(result.questions.reduce((sum, q) => sum + q.score, 0), 50);
    assert.deepEqual(h.state(), { credits: 0, calls: 1, refunds: 0 });
  }
});

test("全6題の紙面と設問を描画し、①②を同じ見出しの下にまとめる", () => {
  const React = require("react");
  const { renderToStaticMarkup } = require("react-dom/server");
  const Practice = load("app/essay/[id]/EssayPractice.tsx").default;
  for (const p of essayProblems) {
    const html = renderToStaticMarkup(React.createElement(Practice, { problem: p }));
    assert.ok(html.includes(p.title));
    assert.equal((html.match(/<textarea/g) || []).length, p.questions.length);
    p.questions.forEach((q) => assert.ok(html.includes(`id="${q.id}"`)));
    assert.equal((html.match(/<h3 class="font-bold">(?:設問|問い)/g) || []).length, p.examBody === "council" ? 4 : 3);
    if (p.examBody === "council") {
      for (const label of ["【事例記録】", "【略Ａ】", "【下線Ｂ】", "所感（キャリアコンサルタントの見立てと今後の方針）"]) assert.ok(html.includes(label));
      assert.equal((html.match(/underline decoration-1/g) || []).length, 1);
    } else {
      for (const label of ["【事例の前半（共通部分）】", "【後半Ａ】", "【後半Ｂ】", "下線の代わりに、自動で判定します。", "使っていない語句:"]) assert.ok(html.includes(label));
      assert.equal((html.match(/<strong>CCt4：<\/strong>/g) || []).length, 2);
      assert.equal((html.match(/<strong>CL8：<\/strong>/g) || []).length, 2);
    }
  }
});

test("JCDAの未使用語句を1語3点減点し、再検証では重ねて減点しない", async () => {
  const p = essayProblemsFor("jcda")[0];
  for (const missingCount of [0, 1, 3, 5]) {
    const h = harness();
    const answer = p.questions[0].keywords.slice(missingCount).join("、") || "対応の違いを述べます。";
    const response = await h.send({ problemId: p.id, answers: { ...Object.fromEntries(p.questions.map((q) => [q.id, q.modelAnswer])), q1: answer } });
    assert.equal(response.status, 200);
    const result = await response.json();
    assert.equal(result.questions[0].score, 15 - missingCount * 3);
    assert.equal(result.questions[0].problems.length, missingCount ? 1 : 0);
    p.questions[0].keywords.slice(0, missingCount).forEach((word) => assert.ok(result.questions[0].problems[0].includes(word)));
    assert.deepEqual(normalizeEssayResult(result, p), result);
  }
  const raw = { questions: p.questions.map((q) => ({ id: q.id, score: q.points, goodPoints: [], problems: Array(8).fill("内容の改善点です。"), correctedAnswer: q.modelAnswer })), overallComment: "確認しましょう。" };
  const normalized = normalizeEssayResult(raw, p, { q1: "比較します。" });
  assert.equal(normalized.questions[0].problems.length, 8);
  assert.deepEqual(normalizeEssayResult(normalized, p), normalized);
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
  assert.equal((await h.send({ answers: { ...answers, q1: "あ".repeat(problem.questions[0].maxChars + 1) } })).status, 400);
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
    data.set("essayHistory", JSON.stringify([{ id: "old", problemId: "return-to-work", createdAt: new Date().toISOString(), answers, result: aiResult() }]));
    assert.deepEqual(readEssayHistory(), []);
    data.set("essayHistory", "{bad");
    assert.deepEqual(readEssayHistory(), []);
  } finally { global.localStorage = previous; }
});
