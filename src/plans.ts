import { createHmac, timingSafeEqual } from "node:crypto";
import type { Plan } from "./types.ts";

// Signed plans. Actions that change data never run while the AI is working: they go into a plan,
// signed by Utter with a key only Utter has. The person's browser holds the plan and sends it back
// with a yes. Utter then checks the signature, who it's for and that it hasn't expired, and the
// service makes sure each plan runs only once.

const mac = (plan: string, key: string) => createHmac("sha256", key).update(`plan.${plan}`).digest("base64url");

export function signPlan(p: Plan, key: string): { plan: string; sig: string } {
  const plan = Buffer.from(JSON.stringify(p)).toString("base64url");
  return { plan, sig: mac(plan, key) };
}

// The plan, if Utter signed it, it hasn't expired, and it was made for this person in this project.
// Otherwise what's wrong, in plain words.
export function readPlan(
  plan: string,
  sig: string,
  who: { projectId: string; tenantId: string; userId: string },
  key: string,
  now = Date.now(),
): Plan | string {
  const a = Buffer.from(String(sig));
  const b = Buffer.from(mac(String(plan), key));
  if (a.length !== b.length || !timingSafeEqual(a, b)) return "That plan wasn't made by Utter.";
  let p: Plan;
  try {
    p = JSON.parse(Buffer.from(plan, "base64url").toString("utf8")) as Plan;
  } catch {
    return "That plan can't be read.";
  }
  if (p.projectId !== who.projectId || p.tenantId !== who.tenantId || p.userId !== who.userId) {
    return "That plan was made for someone else.";
  }
  if (!(p.exp > now)) return "That plan expired. Ask again and I'll make a new one.";
  return p;
}
