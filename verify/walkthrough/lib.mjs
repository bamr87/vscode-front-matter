// verify/walkthrough/lib.mjs — the harness's logic without a browser, a model or a clock, so its tests need none:
// a guide's sections and the controls it names, the screen as the model reads it, the prompt, what counts as done,
// and what a set of attempts is worth.

const text = (maxLength) => ({ type: 'string', maxLength });
const shape = (properties) => ({ type: 'object', properties, required: Object.keys(properties) });

/**
 * The answer the model must give each turn. Ollama holds it to this shape: it cannot ramble past the lengths, and it can
 * only click or fill what is on screen, because `refs` are those of the controls there. Ollama does not show the shape
 * to the model, so what each field is for is said in systemOf. Only a model with a guide says which step of it is next:
 * one without a guide would make steps up and follow those.
 */
export function decisionOf(guide, refs) {
  const one = (action, more = {}) => shape({ action: { const: action }, ...more });
  const ref = { enum: refs };
  return shape({
    see: text(240),
    left: text(240),
    ...(guide && { step: text(240) }),
    do: {
      anyOf: [
        ...(refs.length ? [one('click', { ref }), one('fill', { ref, text: text(600) })] : []),
        one('press', { text: text(20) }),
        one('back'),
        one('answer', { text: text(600) }),
        one('done'),
        one('stuck', { text: text(240) }),
      ],
    },
  });
}

/** What it is asked once, when an attempt is over: whether an instruction was wrong, in the guide's words. */
export const REVIEW = shape({ instruction: text(300), problem: text(300) });
export const REVIEW_WORDS = `Was one instruction of the guide wrong, or did the guide leave out a step you needed?
- instruction: that instruction, copied word for word from the guide.
- problem: what happened when you followed it, in one sentence.
Most guides are right. Leave both empty unless what happened shows a problem.`;

/** What the vision model answers about a picture: what decides it, before the verdict. */
export const LOOK = shape({ where: text(160), yes: { type: 'boolean' } });

/** Its complaint, kept only when the words it quotes are in the guide: a small model will also invent them. */
export function complaintOf(guide, { instruction = '', problem = '' }) {
  const plain = (text) =>
    text
      .replace(/\*\*|`/g, '')
      .replace(/^\s*(\d+\.|-)\s*/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  const quoted = plain(instruction);
  return quoted.length > 12 &&
    problem.trim() &&
    plain(guide.replace(/\n\d+\. /g, '\n')).includes(quoted)
    ? { instruction: instruction.trim(), problem: problem.trim() }
    : null;
}

export const systemOf = (
  guide
) => `You are using a web application for the first time. You reach a goal by using its screen, one action at a time.

You read the screen as an outline. A control you can use has a ref, such as [ref=e12]. Each turn you answer with:
- see: what on the screen matters for the next step, in one short sentence.
- left: which parts of the goal are not reached yet, judging by the screen. "nothing" when all are.${guide ? '\n- step: the first instruction of the guide you have not carried out yet, copied from it.' : ''}
- do: what you do now. One action, with the ref or the text it needs:
  - click: press a button, a link, a tab, an option or a checkbox. ref is its ref.
  - fill: type into a textbox. ref is its ref; text is all it should hold. A date and time is typed as 2027-05-31T14:30.
  - press: press one key. text is the key, such as Escape or Enter.
  - back: go to the page before this one.
  - answer: the goal is a question and you know the answer. text is the answer.
  - done: nothing is left, and the screen shows it. To press a button, use click.
  - stuck: you cannot go on. text says why.

Rules:
- A combobox is a list: click it, then click the option you want.
- A [disabled] control cannot be used yet. Look for what is missing.
- If the last action changed nothing, do something else.
${guide ? '- Follow the steps of the guide in order. It names controls in **bold**.\n' : ''}- Do only what the goal asks for.`;

/** GitHub's anchor for a heading, as the studio makes them (web/packages/ui/src/help/guides.ts). */
export const slugOf = (heading) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

/** One section of a guide, heading and all; throws when it is not there, so a renamed heading is noticed. */
export function sectionOf(markdown, slug) {
  const parts = markdown.split(/^(?=## )/m);
  const found = parts.find((part) => slugOf(part.split('\n')[0].replace(/^#+ /, '')) === slug);
  if (!found) throw new Error(`no section #${slug}`);
  return found.trim().replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'); // a link's words, as a reader sees them
}

/**
 * What a person who follows these sections (`file#heading`) has in front of them: each guide's title, which names the
 * area of the studio it is about, what that area is for, and the sections. `read` gives a guide's Markdown.
 */
export function guideOf(places, read) {
  const files = Map.groupBy(
    places.map((place) => place.split('#')),
    ([file]) => file
  );
  return [...files]
    .flatMap(([file, sections]) => [
      read(file).split(/^## /m)[0].trim(),
      ...sections.map(([, slug]) => sectionOf(read(file), slug)),
    ])
    .join('\n\n');
}

/** The guide with one instruction made wrong; throws when the instruction is gone, or the canary would test nothing. */
export function breakGuide(guide, { find, with: put }) {
  if (!guide.includes(find)) throw new Error(`the guide no longer says: ${find}`);
  return guide.replace(find, put);
}

/** The controls a guide's numbered steps name in bold, each once, with the step that names it first. */
export function controlsIn(guide) {
  const found = new Map();
  for (const line of guide.split('\n')) {
    const step = /^(\d+)\. (.*)/.exec(line);
    if (!step) continue;
    for (const [, name] of step[2].matchAll(/\*\*(.+?)\*\*/g)) {
      const plain = name.replace(/[….?!]+$/, '');
      if (!found.has(plain)) found.set(plain, { name: plain, step: step[2] });
    }
  }
  return [...found.values()];
}

/**
 * The accessibility outline of a page (Playwright's, mode "ai") with what says nothing left out: the addresses, the
 * boxes with no role or words of their own. A box that can be clicked but has no role stays, marked, because a person
 * who uses a screen reader would be stuck on it too.
 */
export function outlineOf(snapshot, limit = 16000) {
  const lines = [];
  const kept = []; // the indent of each line kept above the current one, to indent by what is left
  for (const line of snapshot.split('\n')) {
    const indent = line.length - line.trimStart().length;
    let text = line.trim();
    while (kept.length && kept.at(-1) >= indent) kept.pop(); // before a box is dropped: it closes what came before it
    if (!text || text.startsWith('- /url:')) continue;
    if (/^- (generic|paragraph)( \[ref=\w+\])?:?$/.test(text)) continue;
    if (/^- generic/.test(text)) text = text.replace(' [cursor=pointer]', ' [clickable]');
    text = text.replace(' [cursor=pointer]', '');
    lines.push('  '.repeat(kept.length) + text);
    kept.push(indent);
  }
  const outline = lines.join('\n');
  return outline.length > limit
    ? `${outline.slice(0, limit)}\n(the rest of this long page is not shown)`
    : outline;
}

/** What is left to use while a window is open: the window and what it opens, without the page that waits behind it. */
export function inFront(outline) {
  const kept = [];
  let behind = Infinity; // the indent of the part of the page being left out
  let window = Infinity; // the indent of the window the line is in
  for (const line of outline.split('\n')) {
    const indent = line.search(/\S/);
    if (indent > behind) continue;
    behind = Infinity;
    if (indent <= window) window = /^\s*- dialog\b/.test(line) ? indent : Infinity;
    if (window === Infinity && /^\s*- (main|navigation|banner)\b/.test(line)) behind = indent;
    else kept.push(line);
  }
  return `(A window is open. The page behind it can be used again once the window is closed.)\n${kept.join('\n')}`;
}

/** The outline without its refs, which change on every page: what two screens are compared by. */
export const wordsOf = (outline) => outline.replace(/ ?\[ref=\w+\]/g, '');

/** What is on screen now and was not before, a line each. What a notice says comes first, as it does for a person. */
export function newOn(before, after, most = 6) {
  const old = new Set(
    wordsOf(before)
      .split('\n')
      .map((line) => line.trim())
  );
  let notice = -1; // the indent of the notice the line is in, if it is in one
  const news = { notices: [], others: [] };
  for (const line of wordsOf(after).split('\n')) {
    const indent = line.length - line.trimStart().length;
    if (indent <= notice) notice = -1;
    if (/^\s*- alert\b/.test(line)) notice = indent;
    if (line.trim() && !old.has(line.trim()))
      news[notice < 0 ? 'others' : 'notices'].push(line.trim());
  }
  return [...news.notices, ...news.others].slice(0, most);
}

/** The control behind a ref, as a person would name it: `button "Save draft"`. */
export function labelOf(outline, ref) {
  const line = outline.split('\n').find((l) => l.includes(`[ref=${ref}]`));
  const [, role, name] = /^\s*- '?([\w-]+)(?: "((?:[^"\\]|\\.)*)")?/.exec(line ?? '') ?? [];
  const words = name ?? /\]: (.+?)'?$/.exec(line ?? '')?.[1];
  return role ? `${role === 'generic' ? 'item' : role}${words ? ` "${words}"` : ''}` : '';
}

/** The named card or window a ref is in, because "Accept" says little where two cards have one: `article "Title tag"`. */
export function placeOf(outline, ref) {
  const lines = outline.split('\n');
  const at = lines.findIndex((line) => line.includes(`[ref=${ref}]`));
  let indent = at < 0 ? 0 : lines[at].search(/\S/);
  for (let i = at - 1; i >= 0 && indent > 0; i -= 1) {
    const own = lines[i].search(/\S/);
    if (own >= indent) continue;
    indent = own;
    const [, place] =
      /^\s*- '?((?:article|dialog|form|region) "(?:[^"\\]|\\.)*")/.exec(lines[i]) ?? [];
    if (place) return place;
  }
  return '';
}

/** The refs of what can be used on a screen: controls, and boxes that can be clicked. Not headings, lists or text. */
export const refsOf = (outline) =>
  outline
    .split('\n')
    .filter((line) =>
      /^\s*- '?(button|link|textbox|searchbox|combobox|option|tab|radio|checkbox|switch|slider|spinbutton|menuitem\w*|treeitem)\b|\[clickable\]/.test(
        line
      )
    )
    .flatMap((line) => /\[ref=(\w+)\]/.exec(line)?.[1] ?? []);

/** What the model is told each turn: the goal, the guide it was given, what it did, and the screen. */
export function promptOf({ goal, guide, done, address, outline }) {
  return [
    `GOAL\n${goal}`,
    guide ? `THE GUIDE\n${guide}` : '',
    `WHAT YOU DID SO FAR\n${done.length ? done.map((line, i) => `${i + 1}. ${line}`).join('\n') : 'Nothing yet.'}`,
    `THE SCREEN NOW (${address})\n${outline}`,
    'Choose the next action.',
  ]
    .filter(Boolean)
    .join('\n\n');
}

const matches = (item, wanted) =>
  Object.entries(wanted).every(([key, value]) => item?.[key] === value);

/**
 * Whether a task's checks hold: `read` gets a document from the platform, `heard` is the model's answer and `seen`
 * every screen it had. Returns the first thing that is not so, or '' when all of it is.
 */
export async function missing(checks, { read, heard = '', seen = '' }) {
  for (const check of checks) {
    if (check.answer) {
      if (!new RegExp(check.answer, 'i').test(heard))
        return `the answer does not say it: ${heard || '(none given)'}`;
      if (!seen.includes(check.seen))
        return `it answered without reading “${check.seen}” on screen`;
      continue;
    }
    const document = await read(check.get);
    if ('count' in check && document.count !== check.count)
      return `${check.get} counts ${document.count}, not ${check.count}`;
    const item = check.where
      ? (document.results ?? []).find((result) => matches(result, check.where))
      : document;
    if (!item) return `nothing matches ${JSON.stringify(check.where)}`;
    if (check.has && !matches(item, check.has)) {
      return Object.keys(check.has)
        .filter((key) => item[key] !== check.has[key])
        .map(
          (key) => `${key} is ${JSON.stringify(item[key])}, not ${JSON.stringify(check.has[key])}`
        )
        .join('; ');
    }
    if (check.open) {
      const text = JSON.stringify(await read(check.open.replace('{id}', item.id)));
      if (!text.includes(check.contains)) return `the page does not contain ${check.contains}`;
    }
  }
  return '';
}

/** How an attempt can end. `counts` is false when the harness, not the guide or the screen, is to blame. */
export const OUTCOMES = {
  passed: { counts: true, says: 'reached the goal and said so' },
  unnoticed: {
    counts: true,
    says: 'reached the goal but did not notice, so the screen did not make it plain',
  },
  past: { counts: true, says: 'reached the goal, then went on and undid it' },
  mistaken: { counts: true, says: 'said it was done when it was not' },
  stuck: { counts: true, says: 'gave up' },
  circles: { counts: true, says: 'repeated the same action with no effect' },
  slow: { counts: true, says: 'ran out of steps' },
  error: { counts: false, says: 'the harness failed, so this attempt says nothing' },
};

/** The guide's controls against what happened: used, on screen but not used, or never on screen. */
export function coverageOf(guide, steps) {
  const screens = steps.map((step) => step.outline.toLowerCase());
  const used = steps.map((step) => (step.target ?? '').toLowerCase());
  return controlsIn(guide).map((control) => {
    const name = control.name.toLowerCase();
    const state = used.some((label) => label.includes(name))
      ? 'used'
      : screens.some((s) => s.includes(name))
        ? 'seen'
        : 'never';
    return { ...control, state };
  });
}

/** Passes out of the attempts that count, by task and by what the model was given. */
export function ratesOf(attempts) {
  const rates = {};
  for (const { task, given, outcome } of attempts) {
    if (!OUTCOMES[outcome].counts) continue;
    const cell = ((rates[task] ??= {})[given] ??= { passed: 0, of: 0 });
    cell.of += 1;
    // Reaching the goal is what the guide is for; not noticing it is held against the screen, and reported on its own.
    if (outcome === 'passed' || outcome === 'unnoticed') cell.passed += 1;
  }
  return rates;
}

/** The chance of a gap at least this wide between two sets of tries if both were equally good (Fisher, one-sided). */
export function chanceOf(better, worse) {
  const choose = (n, k) => (k < 0 || k > n ? 0 : k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);
  const passed = better.passed + worse.passed;
  let chance = 0;
  for (let k = better.passed; k <= Math.min(better.of, passed); k += 1)
    chance += choose(better.of, k) * choose(worse.of, passed - k);
  return chance / choose(better.of + worse.of, passed);
}

const clear = (better, worse) => chanceOf(better, worse) <= 0.05;

/** Did the guide help? Its tries against the ones with no guide, in words that claim no more than they show. */
export function verdictOf({ guide, none } = {}) {
  if (!guide?.of) return 'not tried with its guide';
  if (!guide.passed) return 'no: the guide did not get it there';
  if (!none?.of) return guide.passed === guide.of ? 'it got there' : 'it got there sometimes';
  if (clear(guide, none)) return 'yes';
  if (clear(none, guide)) return 'no: it did better without';
  return none.passed === none.of ? 'not needed: the screen is enough' : 'too few tries to tell';
}

/** Would a run notice a wrong line in this guide? Only if the wrong guide led the model astray. */
export function noticedOf({ guide, broken } = {}) {
  if (!guide?.of || !broken?.of) return '–';
  return clear(guide, broken) ? 'yes' : 'no: the screen put it right';
}

/**
 * Whether the vision model can be believed on a question: it must see the flaw where one was planted and not see it
 * everywhere. `looks` are { question, planted, flagged }.
 */
export function trustOf(looks, question) {
  const of = (planted) =>
    looks.filter((look) => look.question === question && look.planted === planted);
  const share = (set) => (set.length ? set.filter((look) => look.flagged).length / set.length : 0);
  const caught = share(of(true));
  const flagged = share(of(false));
  return {
    caught,
    flagged,
    believed: of(true).length > 0 && caught >= 0.75 && caught - flagged > 0.5,
  };
}
