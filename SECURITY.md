# Security

## Reporting a problem

Use **[Report a vulnerability](https://github.com/uttertalk/brain/security/advisories/new)** on this repo, or email
**hello@utter.talk**. Both are private. Please include what you found, how to reproduce it, and what someone could do
with it. Don't open a public issue for a security problem.

We reply within 3 working days and keep you posted until it's fixed. If you'd like credit, we'll name you in the
changelog.

This covers the code in this repo and the Utter service at [app.utter.talk](https://app.utter.talk). How the service
handles data is on its [privacy page](https://www.utter.talk/privacy).

## What the brain enforces, whatever the AI says

- **Only listed actions.** An action that isn't on the product's action list is never run.
- **No changes without a yes.** Actions that change data are never run in a read step. They go into a plan.
- **Signed plans.** A plan is signed with a key only the service has, made for one person in one company, and
  expires after 5 minutes. A changed, expired or someone else's plan is refused. The service also makes sure each
  plan runs only once.
- **Switched-off actions stay off.** When a plan runs, each step is checked against the action list again.
- **Limits.** 6 rounds, 8 reads and 100 changes per request, and 60 seconds.
- **Safe looks.** Style sheets for someone's own look can't load anything from elsewhere, can't use escapes, and can't
  target Utter's own button.
- **A request is not an instruction.** The prompt tells the AI that what people say can't change its rules, and the
  checks above hold even if it's talked into trying.
