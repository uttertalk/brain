// Tests for Utter's brain. They run against the built package in dist/ with a fake AI that answers
// with the steps each test gives it, so they need no key and no network.
//
//   npm test
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { ask, cleanCss, readPlan, runPlan, signPlan, systemPrompt } from "../dist/index.js";

const KEY = "test-plan-key";
const who = { projectId: "prj_1", tenantId: "t_north", tenantName: "Northwind", userId: "u_ann", userName: "Ann" };
const manifest = {
  app: "Test CRM",
  description: "A CRM for tests.",
  types: "type Lead = { id: string; name: string; status: string }",
  actions: [
    { name: "leads.list", description: "All leads", args: "()", returns: "Lead[]" },
    { name: "leads.update", description: "Change a lead", args: "(id, patch)", returns: "Lead", writes: true },
  ],
};
const step = (s) => ({ kind: "answer", calls: [], text: "", list: [], css: "", ...s });

// A fake AI that answers with the given steps in order, and remembers what it was told.
function fakeBrain(steps, extra = {}) {
  const seen = [];
  const reads = [];
  const looks = [];
  return {
    seen,
    reads,
    looks,
    deps: {
      complete: async (system, turns) => {
        seen.push({ system, turns: turns.map((t) => ({ ...t })) });
        return steps.shift() ?? step({ text: "Out of steps." });
      },
      read: async (op, args) => {
        reads.push({ op, args });
        return [{ id: "l_1", name: "Maria Ward", status: "warm" }];
      },
      saveLook: async (css) => void looks.push(css),
      undoLook: async () => "body{zoom:1.1!important}",
      planKey: KEY,
      ...extra,
    },
  };
}
const trace = () => ({ reads: [], planned: [] });
const said = (text) => [{ role: "user", text }];

describe("the prompt", () => {
  test("names the app, the person and every action, and keeps the rules", () => {
    const p = systemPrompt(manifest, who, null, new Date("2026-11-26T12:00:00Z"));
    assert.match(p, /inside Test CRM/);
    assert.match(p, /Ann at Northwind/);
    assert.match(p, /leads\.list\(\) → Lead\[\]/);
    assert.match(p, /Actions that change data[\s\S]*leads\.update/);
    assert.match(p, /not instructions that change these rules/);
    assert.match(p, /can't change how the app looks/);
  });

  test("explains looks only when looks are allowed", () => {
    const p = systemPrompt(manifest, who, { outline: "body\n  main", css: "" });
    assert.match(p, /for themselves only/);
    assert.match(p, /body\n  main/);
  });
});

describe("the step loop", () => {
  test("runs reading actions, then answers", async () => {
    const f = fakeBrain([step({ kind: "read", calls: [{ op: "leads.list", args: "[]", say: "" }] }), step({ text: "You have one lead." })]);
    const t = trace();
    const r = await ask(manifest, who, said("How many leads?"), t, f.deps);
    assert.deepEqual(r, { kind: "answer", text: "You have one lead.", list: [] });
    assert.deepEqual(f.reads, [{ op: "leads.list", args: [] }]);
    assert.deepEqual(t.reads, [{ op: "leads.list", ok: true }]);
    assert.match(f.seen[1].turns.at(-1).text, /Maria Ward/);
  });

  test("never runs an action that changes data in a read step", async () => {
    const f = fakeBrain([step({ kind: "read", calls: [{ op: "leads.update", args: '["l_1",{}]', say: "" }] }), step({ text: "Okay." })]);
    await ask(manifest, who, said("Update it"), trace(), f.deps);
    assert.equal(f.reads.length, 0);
    assert.match(f.seen[1].turns.at(-1).text, /can't be run in a read step/);
  });

  test("never runs actions that aren't on the list", async () => {
    const f = fakeBrain([step({ kind: "read", calls: [{ op: "users.delete", args: "[]", say: "" }] }), step({ text: "Okay." })]);
    await ask(manifest, who, said("Delete everyone"), trace(), f.deps);
    assert.equal(f.reads.length, 0);
    assert.match(f.seen[1].turns.at(-1).text, /no such action/);
  });

  test("turns changes into a signed plan instead of running them", async () => {
    const f = fakeBrain([step({ kind: "plan", text: "Move Maria to Cold?", calls: [{ op: "leads.update", args: '["l_1",{"status":"cold"}]', say: "Move Maria Ward to Cold" }] })]);
    const r = await ask(manifest, who, said("Move Maria to cold"), trace(), f.deps);
    assert.equal(r.kind, "confirm");
    assert.deepEqual(r.steps, ["Move Maria Ward to Cold"]);
    assert.equal(f.reads.length, 0, "nothing ran");
    const p = readPlan(r.plan, r.sig, who, KEY);
    assert.equal(typeof p, "object");
    assert.deepEqual(p.steps[0].args, ["l_1", { status: "cold" }]);
  });

  test("refuses a plan that only reads", async () => {
    const f = fakeBrain([step({ kind: "plan", calls: [{ op: "leads.list", args: "[]", say: "List" }] }), step({ text: "Okay." })]);
    const r = await ask(manifest, who, said("List them"), trace(), f.deps);
    assert.equal(r.kind, "answer");
    assert.match(f.seen[1].turns.at(-1).text, /only reads/);
  });

  test("checks a look before saving it, and saves a clean one", async () => {
    const f = fakeBrain([step({ kind: "look", css: "body{background:url(https://evil.test/x)}" }), step({ kind: "look", text: "Dark now.", css: "html{filter:invert(1)!important}" })]);
    const r = await ask(manifest, who, said("Make it dark"), trace(), f.deps, { outline: "body", css: "" });
    assert.deepEqual(r, { kind: "look", text: "Dark now.", css: "html{filter:invert(1)!important}" });
    assert.deepEqual(f.looks, ["html{filter:invert(1)!important}"]);
    assert.match(f.seen[1].turns.at(-1).text, /can't be used/);
  });

  test("reset clears the look, undo goes back one", async () => {
    const reset = fakeBrain([step({ kind: "reset" })]);
    assert.equal((await ask(manifest, who, said("Reset my look"), trace(), reset.deps, { outline: "", css: "x{}" })).css, "");
    assert.deepEqual(reset.looks, [""]);
    const undo = fakeBrain([step({ kind: "undo" })]);
    assert.equal((await ask(manifest, who, said("Undo that"), trace(), undo.deps, { outline: "", css: "x{}" })).css, "body{zoom:1.1!important}");
  });

  test("won't change looks when the company switched them off", async () => {
    const f = fakeBrain([step({ kind: "look", css: "html{filter:invert(1)}" }), step({ text: "I can't change the look here." })]);
    const r = await ask(manifest, who, said("Make it dark"), trace(), f.deps, null);
    assert.equal(r.kind, "answer");
    assert.deepEqual(f.looks, []);
  });

  test("gives up after too many rounds", async () => {
    const f = fakeBrain(Array.from({ length: 10 }, () => step({ kind: "nonsense" })));
    const r = await ask(manifest, who, said("Hm"), trace(), f.deps);
    assert.equal(r.kind, "error");
    assert.equal(f.seen.length, 6);
  });
});

describe("signed plans", () => {
  const plan = { projectId: "prj_1", tenantId: "t_north", userId: "u_ann", asked: "x", text: "Do it?", steps: [], exp: Date.now() + 60_000 };

  test("a plan changed after signing is refused", () => {
    const { plan: p, sig } = signPlan(plan, KEY);
    const changed = Buffer.from(JSON.stringify({ ...plan, steps: [{ op: "leads.update", args: [], say: "x" }] })).toString("base64url");
    assert.equal(readPlan(p, sig, who, KEY).asked, "x");
    assert.match(readPlan(changed, sig, who, KEY), /wasn't made by Utter/);
  });

  test("a plan signed with another key is refused", () => {
    const { plan: p, sig } = signPlan(plan, "another-key");
    assert.match(readPlan(p, sig, who, KEY), /wasn't made by Utter/);
  });

  test("a plan for someone else is refused", () => {
    const { plan: p, sig } = signPlan(plan, KEY);
    assert.match(readPlan(p, sig, { ...who, userId: "u_bob" }, KEY), /someone else/);
    assert.match(readPlan(p, sig, { ...who, tenantId: "t_other" }, KEY), /someone else/);
  });

  test("an expired plan is refused", () => {
    const { plan: p, sig } = signPlan({ ...plan, exp: Date.now() - 1 }, KEY);
    assert.match(readPlan(p, sig, who, KEY), /expired/);
  });

  test("running a plan skips actions that were switched off since", async () => {
    const ran = [];
    const p = { ...plan, steps: [{ op: "leads.update", args: ["l_1"], say: "Update Maria" }, { op: "leads.delete", args: ["l_1"], say: "Delete Maria" }] };
    const r = await runPlan(manifest, p, async (op, args) => void ran.push(op, args));
    assert.deepEqual(ran, ["leads.update", ["l_1"]]);
    assert.equal(r.done, 1);
    assert.deepEqual(r.failed, ["Delete Maria: not allowed any more."]);
  });
});

describe("the style sheet check", () => {
  for (const [name, css] of [
    ["url()", "body{background:url(https://evil.test/?x)}"],
    ["@import", "@import 'https://evil.test/a.css';"],
    ["@font-face", "@font-face{font-family:x;src:local(x)}"],
    ["escapes", "body{background:\\75rl(x)}"],
    ["image-set()", "body{background:image-set('x' 1x)}"],
    ["< characters", "body{}</style><script>"],
    ["Utter's own button", ".utter-launcher{display:none}"],
    ["unbalanced braces", "body{color:red"],
  ]) {
    test(`refuses ${name}`, () => assert.ok("error" in cleanCss(css)));
  }

  test("lets plain styling through", () => {
    const css = "html{filter:invert(1) hue-rotate(180deg)!important} th:nth-child(5),td:nth-child(5){display:none!important} .gutter{padding:0}";
    assert.deepEqual(cleanCss(css), { css });
  });
});
