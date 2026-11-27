# Changelog

## 0.1.3

- **Recolouring the whole app changes everything again.** "Make it red" shifts every colour with one hue-rotate filter, now worked out from the app's main colour in the page outline instead of guessed, so it lands on the colour asked for. Recolouring one part ("make the buttons red") still sets those colours directly. 0.1.2 recoloured element by element, which left parts of the app in the old colour.

## 0.1.2

- **Recolouring works.** The look instructions now tell the AI to change colours by setting them (the app's colour variables, or background, text and border colours), and never with hue-rotate, which only belongs in the dark mode filter. With utter-sdk 0.2.2 the page outline lists the page's colours to use.

## 0.1.1

- No code changes. A new cover image and a README intro that describes Utter the way the site does.

## 0.1.0

First public release of the brain that runs on app.utter.talk, on npm as `utter-brain`.

- **Every prompt** the AI is told, in `src/prompts.ts`.
- **The step loop:** read, plan, answer, question, and changing someone's own look (look, undo, reset).
- **Signed plans** for every change, made for one person and good for 5 minutes.
- **The style sheet check** for people's own looks.
- 25 tests against a fake AI, so they need no key.
