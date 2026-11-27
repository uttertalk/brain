// Types shared by every part of Utter's brain.

// One thing Utter may do in a product. `writes` marks actions that change data: those only run after
// the person said yes to a plan.
export type Action = { name: string; description: string; args: string; returns: string; writes?: boolean };

// What a product tells Utter about itself: the action list.
export type Manifest = {
  app: string;
  description: string;
  // The product's data, as TypeScript types, so the AI understands what actions take and return.
  types: string;
  actions: Action[];
};

// Who is talking: one person in one customer company of one product.
export type Who = {
  projectId: string;
  tenantId: string;
  tenantName: string;
  userId: string;
  userName: string;
  userTitle?: string;
};

export type Turn = { role: "user" | "assistant"; text: string };

// What Utter answers when someone says or types something.
export type AskResult =
  | { kind: "answer"; text: string; list: string[] }
  | { kind: "question"; text: string }
  | { kind: "confirm"; text: string; steps: string[]; plan: string; sig: string }
  | { kind: "look"; text: string; css: string }
  | { kind: "error"; text: string };

// When the person may change their own look: what's on their screen and their look so far.
export type LookContext = { outline: string; css: string };

// A reading action run while working out the answer.
export type Read = { op: string; ok: boolean };

// What happened while answering, for the activity log.
export type AskTrace = { reads: Read[]; planned: string[] };

export type PlanStep = { op: string; args: unknown[]; say: string };

// A plan as it travels to the browser and back: who it's for, what it changes, and until when it's good.
export type Plan = {
  projectId: string;
  tenantId: string;
  userId: string;
  asked: string;
  text: string;
  steps: PlanStep[];
  exp: number;
};
