<img src="https://raw.githubusercontent.com/uttertalk/brain/main/assets/cover.png" alt="Utter brain: every prompt and safety rule, in the open">

# Utter brain

The brain behind [Utter](https://www.utter.talk), which lets your users ask and your app change for them: every prompt its AI is told,
the step loop, signed plans and the style sheet check, exactly as they run on app.utter.talk.

[![npm](https://img.shields.io/npm/v/utter-brain?color=3341ff&labelColor=eceeff)](https://www.npmjs.com/package/utter-brain)
![Node](https://img.shields.io/badge/node-20%2B-3341ff?labelColor=eceeff)
![License: FSL-1.1-ALv2](https://img.shields.io/badge/license-FSL--1.1--ALv2-3341ff?labelColor=eceeff)
[![Tests](https://github.com/uttertalk/brain/actions/workflows/test.yml/badge.svg)](https://github.com/uttertalk/brain/actions/workflows/test.yml)

When someone presses the Utter button and says "move my stale leads to Cold", this is the code that decides what
happens. It's public so you can read exactly what the AI is told and check the safety rules yourself.

## What's in here

| file | what it is |
|---|---|
| [`src/prompts.ts`](https://github.com/uttertalk/brain/blob/main/src/prompts.ts) | **Every word the AI is told.** The instructions it gets with each request, the six kinds of step it can take, the rules for changing someone's look, and what Utter says back when a step can't be used. |
| [`src/ask.ts`](https://github.com/uttertalk/brain/blob/main/src/ask.ts) | **The step loop.** The AI works in rounds: read, plan, answer, question, or change a look. Reading actions run right away. Actions that change data never run here; they become a plan. |
| [`src/plans.ts`](https://github.com/uttertalk/brain/blob/main/src/plans.ts) | **Signed plans.** A plan is signed with a key only Utter has, made for one person, and expires after 5 minutes. A changed, expired or someone else's plan is refused. |
| [`src/looks.ts`](https://github.com/uttertalk/brain/blob/main/src/looks.ts) | **The style sheet check.** When people change how an app looks for themselves, nothing that loads from elsewhere gets through, no escapes, and nothing aimed at Utter's own button. |
| [`src/limits.ts`](https://github.com/uttertalk/brain/blob/main/src/limits.ts) | **How far one request can go:** 6 rounds, 8 reads, 100 changes per plan, 60 seconds. |

Not in here, because it's the service around the brain: accounts, the dashboard, the database, AI keys, and the
part that makes sure each plan runs only once. The code that goes inside your app is in
[uttertalk/sdk](https://github.com/uttertalk/sdk).

## Verify

```bash
git clone https://github.com/uttertalk/brain.git
cd brain
npm install
npm test
```

Runs the brain against a fake AI in [`test/brain.test.mjs`](https://github.com/uttertalk/brain/blob/main/test/brain.test.mjs). No key, no cost. You should see
`pass 25` and `fail 0`. The tests check that changes never run without a plan, actions that aren't on the list never
run, plans can't be changed, reused by someone else or used late, and unsafe style sheets are refused.

## Use it

```bash
npm install utter-brain
```

```ts
import { ask } from "utter-brain";

const result = await ask(manifest, who, conversation, { reads: [], planned: [] }, {
  complete: (system, turns, schema) => callYourAi(system, turns, schema), // answers with one JSON step
  read: (op, args) => runReadingAction(op, args),                        // as this person, in their company
  planKey: process.env.PLAN_KEY,                                         // signs plans
});
```

## License

[FSL-1.1-ALv2](https://github.com/uttertalk/brain/blob/main/LICENSE.md). Read it, run it, change it and use it in your own products. You can't use it to offer a
competing voice-assistant service. Two years after each release, that version becomes Apache 2.0.

Questions: hello@utter.talk · [X](https://x.com/utterdottalk) · [utter.talk](https://www.utter.talk)

© 2026 Utter LLC
