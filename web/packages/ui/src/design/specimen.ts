// The specimen the Design workspace previews a design on: one small page —
// headings and text, links, buttons, a card, inline code and a code block, a
// form field at rest and with its focus ring, a callout — as a whole HTML
// document for an <iframe srcdoc>, so nothing of the studio's own styles
// reaches it and nothing of it reaches the studio.
//
// It is styled by two stylesheets and nothing else: the token stylesheet the
// design-system builder generated for the design being edited, and the rules
// below, which take every colour, font, radius, shadow and space from the
// custom properties that stylesheet declares and hold no colour or font of
// their own (only the specimen's layout: a measure, a hairline). The mode is the `data-theme` attribute
// the generated stylesheet reads. Its controls are there to be looked at —
// each state is drawn (a hovered button, a focused field) — so they are out
// of the tab order and the studio's keyboard path does not run through them.
// Each <style> carries the page's CSP nonce:
// a srcdoc document inherits the policy of the page that frames it, and both
// hosts allow inline styles only by nonce (content/api/studio.py,
// src/core/studio/page.ts).
import type { Mode } from '@zer0/design';

const RULES = `
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  padding: var(--zer0-space-4);
  background: var(--zer0-color-bg);
  color: var(--zer0-color-ink);
  font-family: var(--zer0-font-sans);
  font-size: var(--zer0-text-base);
  line-height: var(--zer0-leading-normal);
}
main { display: grid; gap: var(--zer0-space-3); max-width: 44rem; }
h1, h2 { margin: 0; line-height: var(--zer0-leading-tight); font-weight: var(--zer0-font-weight-bold); }
h1 { font-size: var(--zer0-text-h3); }
h2 { font-size: var(--zer0-text-h5); }
p { margin: 0; }
.muted { color: var(--zer0-color-ink-muted); font-size: var(--zer0-text-sm); }
a { color: var(--zer0-color-link); text-underline-offset: 0.15em; }
a:hover { color: var(--zer0-color-link-hover); }
.row { display: flex; flex-wrap: wrap; gap: var(--zer0-space-2); align-items: center; }
button {
  font: inherit;
  font-weight: var(--zer0-font-weight-medium);
  padding: var(--zer0-space-2) var(--zer0-space-3);
  border-radius: var(--zer0-radius);
  border: 1px solid var(--zer0-color-primary);
  background: var(--zer0-color-primary);
  color: var(--zer0-color-on-primary);
  cursor: pointer;
  transition: background-color var(--zer0-motion-duration-fast) var(--zer0-motion-ease-standard);
}
button:hover, button.hover { background: var(--zer0-color-primary-hover); border-color: var(--zer0-color-primary-hover); }
button:active, button.active { background: var(--zer0-color-primary-active); border-color: var(--zer0-color-primary-active); }
button.outline { background: none; color: var(--zer0-color-link); }
button.quiet { background: var(--zer0-color-bg-muted); border-color: var(--zer0-color-border); color: var(--zer0-color-ink); }
.card {
  display: grid;
  gap: var(--zer0-space-2);
  padding: var(--zer0-space-3);
  background: var(--zer0-color-bg-elevated);
  border: 1px solid var(--zer0-color-border);
  border-radius: var(--zer0-radius-lg);
  box-shadow: var(--zer0-shadow-sm);
}
code, pre { font-family: var(--zer0-font-mono); font-size: var(--zer0-text-sm); }
code { padding: 0 var(--zer0-space-1); border-radius: var(--zer0-radius-sm); background: var(--zer0-color-code-bg); color: var(--zer0-color-code-ink); }
pre { margin: 0; padding: var(--zer0-space-3); overflow: auto; border: 1px solid var(--zer0-color-border); border-radius: var(--zer0-radius); background: var(--zer0-color-code-bg); }
pre code { padding: 0; background: none; }
label { display: grid; gap: var(--zer0-space-1); font-size: var(--zer0-text-sm); font-weight: var(--zer0-font-weight-medium); }
input {
  font: inherit;
  padding: var(--zer0-space-2);
  color: var(--zer0-color-ink);
  background: var(--zer0-color-bg);
  border: 1px solid var(--zer0-color-border);
  border-radius: var(--zer0-radius);
}
input:focus, input.focus { outline: none; border-color: var(--zer0-color-primary); box-shadow: var(--zer0-shadow-focus); }
.fields { display: grid; gap: var(--zer0-space-3); grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr)); }
.callout {
  padding: var(--zer0-space-3);
  border: 1px solid var(--zer0-color-border);
  border-left: var(--zer0-space-1) solid var(--zer0-color-info);
  border-radius: var(--zer0-radius);
  background: var(--zer0-color-bg-muted);
}
`;

const BODY = `<main>
<h1>The quick brown fox</h1>
<p>Body text on the page background, with <a href="#link" tabindex="-1">a link</a>, <code>inline code</code> and a longer sentence, so the line height and the measure show.</p>
<p class="muted">Muted text, for captions and help.</p>
<div class="row">
<button type="button" tabindex="-1">Primary</button>
<button type="button" tabindex="-1" class="hover">Hovered</button>
<button type="button" tabindex="-1" class="active">Pressed</button>
<button type="button" tabindex="-1" class="outline">Outline</button>
<button type="button" tabindex="-1" class="quiet">Quiet</button>
</div>
<section class="card">
<h2>A card</h2>
<p>Text on a raised surface, inside the border and the shadow.</p>
<p><a href="#more" tabindex="-1">A link on the card</a></p>
</section>
<pre><code>const theme = "zer0";
build(theme, { mode: "dark" });</code></pre>
<div class="fields">
<label>A field<input type="text" tabindex="-1" readonly value="At rest"></label>
<label>A focused field<input type="text" tabindex="-1" readonly class="focus" value="With its focus ring"></label>
</div>
<aside class="callout"><strong>Note.</strong> A callout: muted background, a border, an accent along its edge.</aside>
</main>`;

/** `<` cannot end the style element early: inside CSS it is written as its escape. */
const inStyle = (css: string) => css.replaceAll('<', '\\3c ');
const inAttribute = (text: string) => text.replaceAll('&', '&amp;').replaceAll('"', '&quot;');

/** The specimen as a document: `css` is the generated token stylesheet, `mode` the scheme it is shown in. */
export function specimen(css: string, mode: Mode, nonce?: string): string {
  const style = nonce ? `<style nonce="${inAttribute(nonce)}">` : '<style>';
  return `<!doctype html>
<html lang="en" data-theme="${mode}">
<head>
<meta charset="utf-8">
<title>Design specimen</title>
${style}${inStyle(css)}</style>
${style}${RULES}</style>
</head>
<body>
${BODY}
</body>
</html>`;
}
