// How far one request can go, whatever the AI says.

// Rounds of read / plan / answer per request.
export const MAX_ROUNDS = 6;
// Reading actions per request.
export const MAX_READS = 8;
// Changes in one plan.
export const MAX_STEPS = Number(process.env.UTTER_MAX_STEPS) || 100;
// Earlier turns of the conversation the AI sees.
export const MAX_TURNS = 12;
// Time for one request, all rounds together.
export const TIME_LIMIT_MS = 60_000;
// Characters of one action's result the AI sees.
export const RESULT_CHARS = 6000;
// How long a plan waits for a yes.
export const PLAN_TTL_MS = 5 * 60_000;
