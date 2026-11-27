# Contributing

Thanks for helping make apps you can just talk to.

## Reporting a problem

Open an [issue](https://github.com/uttertalk/brain/issues/new/choose) with what was said, what you expected Utter to
do, and what it did instead. A failing test in `test/brain.test.mjs` is the best report.

Leave out your project secret and anything from your users' data. For security problems, use a private report instead
(see [SECURITY.md](SECURITY.md)).

## Suggesting a change

Open an issue first for anything bigger than a small fix, so we can agree on the approach before you write code.
Changes to the prompts in `src/prompts.ts` change what every Utter user hears, so say what you tried and what got
better.

## Making a pull request

```bash
git clone https://github.com/uttertalk/brain.git
cd brain
npm install
npm test
```

- Keep pull requests small and focused on one thing.
- `npm test` must pass. It builds the package with no type errors, then runs the tests against a fake AI, so it needs
  no key.
- If you change a safety rule (plans, limits, the style sheet check), add a test for it and say why in the pull
  request.
- Add a line to [CHANGELOG.md](CHANGELOG.md) under a new "Unreleased" heading.

By contributing, you agree that your contribution is licensed under the same [license](LICENSE.md) as the project.
