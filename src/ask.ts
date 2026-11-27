import type { AskResult, AskTrace, LookContext, Manifest, Plan, PlanStep, Turn, Who } from "./types.ts";
import { MAX_READS, MAX_ROUNDS, MAX_STEPS, MAX_TURNS, PLAN_TTL_MS, RESULT_CHARS, TIME_LIMIT_MS } from "./limits.ts";
import { say, STEP_SCHEMA, systemPrompt } from "./prompts.ts";
import { cleanCss } from "./looks.ts";
import { signPlan } from "./plans.ts";

// Utter's brain: what someone said in, an answer, a question back, a plan to confirm or a new look out.
// Reading actions run right away. Actions that change data never run here: they go into a plan,
// signed by Utter, that only runs once, after the person said yes (see runPlan).

// What the brain needs from the service around it.
export type BrainDeps = {
  // The AI: answers with one JSON step matching `schema`.
  complete: (system: string, turns: Turn[], schema: Record<string, unknown>) => Promise<unknown>;
  // Runs one of the product's reading actions, as this person, inside their company.
  read: (op: string, args: unknown[]) => Promise<unknown>;
  // Saves this person's new look, and goes back one look. Only used when `look` is given.
  saveLook?: (css: string) => Promise<void>;
  undoLook?: () => Promise<string>;
  // The key plans are signed with. Only the service has it.
  planKey: string;
};

type Step = {
  kind: "read" | "plan" | "answer" | "question" | "look" | "undo" | "reset";
  calls: { op: string; args: string; say: string }[];
  text: string;
  list: string[];
  css: string;
};

const trim = (s: string) => (s.length > RESULT_CHARS ? `${s.slice(0, RESULT_CHARS)}… (cut off, ${s.length} characters in total)` : s);

function parseArgs(raw: string): unknown[] | null {
  try {
    const v = JSON.parse(raw || "[]");
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

export async function ask(
  manifest: Manifest,
  who: Who,
  conversation: Turn[],
  trace: AskTrace,
  deps: BrainDeps,
  look: LookContext | null = null,
): Promise<AskResult> {
  const actions = new Map(manifest.actions.map((a) => [a.name, a]));
  const turns: Turn[] = conversation.slice(-MAX_TURNS).map((t) => ({ role: t.role, text: String(t.text).slice(0, 2000) }));
  const asked = [...turns].reverse().find((t) => t.role === "user")?.text ?? "";
  const system = systemPrompt(manifest, who, look);
  const started = Date.now();
  let readsLeft = MAX_READS;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    if (Date.now() - started > TIME_LIMIT_MS) break;
    const step = (await deps.complete(system, turns, STEP_SCHEMA)) as Step;
    const calls = Array.isArray(step.calls) ? step.calls : [];
    const text = String(step.text ?? "").trim();
    turns.push({ role: "assistant", text: JSON.stringify(step) });

    if (step.kind === "answer") return { kind: "answer", text: text || "Done.", list: (step.list ?? []).map(String).slice(0, 12) };
    if (step.kind === "question") return { kind: "question", text: text || "Could you say that another way?" };

    if (step.kind === "look" || step.kind === "undo" || step.kind === "reset") {
      if (!look || !deps.saveLook || !deps.undoLook) {
        turns.push({ role: "user", text: say.noLooks });
        continue;
      }
      if (step.kind === "undo") {
        const css = await deps.undoLook();
        return { kind: "look", text: text || "Okay, I undid that.", css };
      }
      if (step.kind === "reset") {
        await deps.saveLook("");
        return { kind: "look", text: text || "Okay, it's back to normal.", css: "" };
      }
      const clean = cleanCss(step.css);
      if ("error" in clean) {
        turns.push({ role: "user", text: say.badCss(clean.error) });
        continue;
      }
      await deps.saveLook(clean.css);
      return { kind: "look", text: text || "Done.", css: clean.css };
    }

    if (step.kind === "read") {
      const results: string[] = [];
      for (const c of calls) {
        const action = actions.get(c.op);
        const args = parseArgs(c.args);
        if (!action) results.push(say.noSuchAction(c.op));
        else if (action.writes) results.push(say.writeInRead(c.op));
        else if (!args) results.push(say.badArgs(c.op));
        else if (readsLeft <= 0) results.push(say.readsUsedUp(c.op, MAX_READS));
        else {
          readsLeft--;
          try {
            const result = await deps.read(c.op, args);
            trace.reads.push({ op: c.op, ok: true });
            results.push(`${c.op}(${c.args}) returned:\n${trim(JSON.stringify(result))}`);
          } catch (e) {
            trace.reads.push({ op: c.op, ok: false });
            results.push(`${c.op}(${c.args}) failed: ${(e as Error).message}`);
          }
        }
      }
      turns.push({ role: "user", text: say.results(results) });
      continue;
    }

    if (step.kind === "plan") {
      const problems: string[] = [];
      const steps: PlanStep[] = [];
      for (const c of calls) {
        const action = actions.get(c.op);
        const args = parseArgs(c.args);
        if (!action) problems.push(say.noSuchAction(c.op));
        else if (!action.writes) problems.push(say.readInPlan(c.op));
        else if (!args) problems.push(say.badArgs(c.op));
        else steps.push({ op: c.op, args, say: String(c.say || c.op).slice(0, 300) });
      }
      if (!steps.length && !problems.length) problems.push(say.emptyPlan);
      if (steps.length > MAX_STEPS) {
        return { kind: "answer", text: `That would change ${steps.length} things, more than the ${MAX_STEPS} I can do at once. Could you narrow it down?`, list: [] };
      }
      if (problems.length) {
        turns.push({ role: "user", text: say.planUnusable(problems) });
        continue;
      }
      trace.planned = steps.map((s) => s.say);
      const question = text || `Make ${steps.length} change${steps.length === 1 ? "" : "s"}?`;
      const { plan, sig } = signPlan(
        {
          projectId: who.projectId,
          tenantId: who.tenantId,
          userId: who.userId,
          asked,
          text: question,
          steps,
          exp: Date.now() + PLAN_TTL_MS,
        },
        deps.planKey,
      );
      return { kind: "confirm", text: question, steps: trace.planned, plan, sig };
    }

    turns.push({ role: "user", text: say.wrongKind });
  }
  return { kind: "error", text: "That took too many steps. Could you ask it a simpler way?" };
}

// Runs a confirmed plan's steps in order. Each step is checked against the action list again first,
// in case the company switched an action off since the plan was made. Call it only once per plan.
export async function runPlan(manifest: Manifest, p: Plan, run: (op: string, args: unknown[]) => Promise<unknown>) {
  const actions = new Map(manifest.actions.map((a) => [a.name, a]));
  let done = 0;
  const failed: string[] = [];
  for (const step of p.steps.slice(0, MAX_STEPS)) {
    if (!actions.get(step.op)?.writes) {
      failed.push(`${step.say}: not allowed any more.`);
      continue;
    }
    try {
      await run(step.op, step.args);
      done++;
    } catch (e) {
      failed.push(`${step.say}: ${(e as Error).message}`);
    }
  }
  const total = p.steps.length;
  const text = !failed.length
    ? total === 1
      ? "Done."
      : `Done. I made all ${total} changes.`
    : done === 0
      ? `That didn't work. ${failed.length === 1 ? failed[0] : `None of the ${total} changes went through.`}`
      : `I made ${done} of the ${total} changes. ${failed.length} didn't go through.`;
  return { text, done, failed };
}
