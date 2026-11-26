// A person's own look: they say "make it dark" or "hide the Source column", Utter's AI writes a
// style sheet, and the Utter button applies it on every page, for that person only. It's styling
// only, so it can't change data or run anything. Every style sheet goes through cleanCss first.

export const MAX_CSS = 20_000;
// The outline of what's on screen the AI writes the style sheet against; anything longer is cut.
export const MAX_OUTLINE = 8000;

// Checks a style sheet from the AI before anyone's browser gets it. Returns the cleaned style sheet,
// or what's wrong with it. Nothing that can load from elsewhere (so it can't send what's on the page
// anywhere), no escapes that could hide that, and nothing aimed at Utter's own button.
export function cleanCss(raw: string): { css: string } | { error: string } {
  const css = String(raw ?? "").trim();
  if (css.length > MAX_CSS) return { error: `The style sheet is too long (${css.length} characters, ${MAX_CSS} at most). Keep it shorter.` };
  if (/\\/.test(css)) return { error: "No backslashes or escapes." };
  if (/</.test(css)) return { error: "No < characters." };
  if (/@import|@font-face|@namespace|@charset/i.test(css)) return { error: "No @import, @font-face, @namespace or @charset." };
  if (/url\s*\(|image-set\s*\(|(^|[^-\w])image\s*\(|src\s*\(|expression\s*\(|javascript:|behavior\s*:|-moz-binding/i.test(css)) {
    return { error: "Nothing that loads from elsewhere: no url(), image-set(), image(), src() or expression()." };
  }
  if (/\butter/i.test(css)) return { error: 'Never target anything with "utter" in its name: that\'s Utter\'s own button.' };
  let depth = 0;
  for (const ch of css) {
    if (ch === "{") depth++;
    if (ch === "}" && --depth < 0) break;
  }
  if (depth !== 0) return { error: "The braces { } don't match." };
  return { css };
}
