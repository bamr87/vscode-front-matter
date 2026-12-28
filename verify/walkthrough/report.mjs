// verify/walkthrough/report.mjs — what a run found, as report.json (for a program), summary.md (for a pull request)
// and index.html (for a person: the video, with what the model saw, did and said beside it; choose a step to go there).
import fs from 'node:fs';
import path from 'node:path';

import { noticedOf, OUTCOMES, ratesOf, verdictOf } from './lib.mjs';

const html = (value) =>
  String(value ?? '').replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
  );
const cell = (value) =>
  String(value ?? '')
    .replaceAll('|', '\\|')
    .replace(/\s+/g, ' ');
// What the model reads is an outline; a person reviewing it wants the words.
const plainly = (text) =>
  String(text ?? '')
    .replace(/\*\*/g, '')
    .replace(/(^|: | )- (?='?[a-z-]+\b)/g, '$1')
    .replace(/ \[[^\]]+\]/g, '')
    .replace(/\s+/g, ' ');
const good = (outcome) => outcome === 'passed' || outcome === 'unnoticed';
const share = (rate) => (rate ? `${rate.passed}/${rate.of}` : '–');
const percent = (value) => `${Math.round(value * 100)}%`;

/** What a person should look into, each with what it rests on. Facts first; the model's opinions are marked as such. */
export function findingsOf({ attempts, looks, questions, measured = [] }) {
  const guided = attempts.filter((one) => one.given === 'guide' && OUTCOMES[one.outcome].counts);
  const facts = [];
  const opinions = [];
  for (const one of guided) {
    if (one.outcome !== 'passed')
      facts.push({
        about: one.title,
        says: `The model ${OUTCOMES[one.outcome].says}${one.why ? `: ${one.why}` : ''}`,
        at: one,
      });
    for (const fault of one.faults)
      facts.push({ about: one.title, says: `the page logged: ${fault}`, at: one });
  }
  const controls = new Map();
  for (const one of guided) {
    // A control is missed only by someone who got past it: after the last one they saw, they just never got there.
    const past =
      one.outcome === 'passed'
        ? one.coverage
        : one.coverage.slice(0, one.coverage.findLastIndex((c) => c.state !== 'never') + 1);
    for (const { name, step, state } of past) {
      const key = `${one.title}\n${name}`;
      const seen = controls.get(key) ?? { about: one.title, name, step, never: true };
      controls.set(key, { ...seen, never: seen.never && state === 'never' });
    }
  }
  for (const { about, name, step, never } of controls.values()) {
    if (never)
      facts.push({
        about,
        says: `the guide names “${name}”, which was never on screen: “${step}”`,
      });
  }
  for (const [rule, on] of Map.groupBy(measured, (one) => one.rule)) {
    facts.push({
      about: `axe rule ${rule} (${on[0].impact})`,
      says: `${on[0].help}: ${on.map((one) => `${one.screen} ${one.count}`).join(', ')}. For example \`${on[0].example}\``,
    });
  }
  for (const one of guided) {
    if (one.complaint)
      opinions.push({
        about: one.title,
        says: `“${one.complaint.instruction}” — ${one.complaint.problem}`,
      });
  }
  for (const look of looks.filter((l) => !l.planted && l.flagged)) {
    const { ask, believed } = questions.find((q) => q.id === look.question);
    if (believed)
      opinions.push({
        about: `the ${look.screen} screen`,
        says: `${ask} ${look.where}`,
        picture: look.file,
      });
  }
  return { facts, opinions };
}

function summaryOf(report) {
  const { attempts, questions, mode } = report;
  const { facts, opinions } = findingsOf(report);
  const rates = ratesOf(attempts);
  const titles = new Map(attempts.map((one) => [one.task, one.title]));
  const guided = attempts.filter((one) => one.given === 'guide' && OUTCOMES[one.outcome].counts);
  const passed = guided.filter((one) => good(one.outcome)).length;
  const table =
    mode === 'measure'
      ? [
          '| Task | With the guide | No guide | Did the guide help? | One wrong instruction | Would a wrong one be noticed? |',
          '| --- | --- | --- | --- | --- | --- |',
          ...[...titles].map(
            ([id, title]) =>
              `| ${title} | ${share(rates[id]?.guide)} | ${share(rates[id]?.none)} | ${verdictOf(rates[id])} | ${share(rates[id]?.broken)} | ${noticedOf(rates[id])} |`
          ),
        ]
      : [
          '| Task | How it ended | Steps | Seconds |',
          '| --- | --- | --- | --- |',
          ...attempts.map(
            (one) =>
              `| ${one.title} | ${OUTCOMES[one.outcome].says}${one.why ? `: ${cell(one.why)}` : ''} | ${one.steps.length} | ${Math.round(one.until - one.from)} |`
          ),
        ];
  return [
    '# A local model follows the guides',
    '',
    `\`${report.actor}\` reached the goal in ${passed} of ${guided.length} attempts that had the guide, in ${Math.round(report.seconds / 60)} minutes, at commit \`${report.commit}\` (${report.started.slice(0, 10)}).`,
    '',
    ...table,
    '',
    '## What to look into',
    '',
    ...(facts.length ? facts.map((f) => `- **${f.about}:** ${cell(f.says)}`) : ['Nothing.']),
    '',
    "## The models' opinions",
    '',
    'Not facts. Look at the picture or the video before acting on one.',
    '',
    ...(opinions.length ? opinions.map((o) => `- **${o.about}:** ${cell(o.says)}`) : ['None.']),
    ...(questions.length
      ? [
          '',
          '## Can the vision model be believed?',
          '',
          'A flaw was planted on half of the screens. A question counts only if the model saw the planted flaws and did not see them everywhere.',
          '',
          '| Question | Planted flaws caught | Real screens flagged | Counted |',
          '| --- | --- | --- | --- |',
          ...questions.map(
            (q) =>
              `| ${q.ask} | ${percent(q.caught)} | ${percent(q.flagged)} | ${q.believed ? 'yes' : 'no'} |`
          ),
        ]
      : []),
    '',
  ].join('\n');
}

const STYLE = `
:root { color-scheme: light dark; --line: light-dark(#d9dde2, #3a4048); --soft: light-dark(#5b6470, #a3adb8); --panel: light-dark(#f6f7f9, #1c2026); --good: light-dark(#1a7f4b, #4cc38a); --bad: light-dark(#b42318, #ff9592); }
body { font: 16px/1.5 system-ui, sans-serif; margin: 0 auto; max-width: 1400px; padding: 24px; }
h1 { margin: 0 0 4px; } h2 { margin-top: 40px; } p { max-width: 75ch; }
.soft { color: var(--soft); } .good { color: var(--good); } .bad { color: var(--bad); }
table { border-collapse: collapse; } th, td { text-align: left; padding: 6px 16px 6px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
.attempt { border-top: 1px solid var(--line); padding-top: 24px; margin-top: 32px; display: grid; gap: 8px 24px; grid-template-columns: minmax(0, 3fr) minmax(280px, 2fr); }
.attempt > header { grid-column: 1 / -1; } .attempt h3 { margin: 0; }
video { width: 100%; border: 1px solid var(--line); border-radius: 6px; background: #000; position: sticky; top: 16px; }
video::cue { font-size: 18px; }
ol.steps { list-style: none; margin: 0; padding: 0; max-height: 78vh; overflow: auto; }
ol.steps button { all: unset; box-sizing: border-box; display: block; width: 100%; padding: 8px 10px; border-radius: 6px; cursor: pointer; }
ol.steps button:hover { background: var(--panel); } ol.steps button:focus-visible { outline: 2px solid; outline-offset: -2px; }
ol.steps button[aria-current] { background: var(--panel); }
ol.steps span { display: block; } pre { white-space: pre-wrap; background: var(--panel); padding: 12px; border-radius: 6px; }
@media (max-width: 900px) { .attempt { grid-template-columns: 1fr; } video { position: static; } ol.steps { max-height: none; } }
`;

// Runs in the page: captions from the steps, a click goes to the moment, and the step being played is marked.
const SCRIPT = `
for (const attempt of document.querySelectorAll('.attempt')) {
  const video = attempt.querySelector('video');
  const steps = [...attempt.querySelectorAll('ol.steps button')];
  if (!video || !steps.length) continue;
  const track = video.addTextTrack('captions', 'What the model does');
  track.mode = 'showing';
  steps.forEach((step, i) => {
    const at = Number(step.dataset.at);
    const until = Number(steps[i + 1]?.dataset.at ?? attempt.dataset.until);
    track.addCue(new VTTCue(at, Math.max(until, at + 0.5), step.dataset.says));
    step.onclick = () => { video.currentTime = at; video.play(); };
  });
  video.onloadedmetadata = () => { video.currentTime = Number(attempt.dataset.from); };
  video.ontimeupdate = () => {
    const now = steps.findLast((step) => Number(step.dataset.at) <= video.currentTime);
    for (const step of steps) step.toggleAttribute('aria-current', step === now);
  };
}
`;

function attemptHtml(one) {
  const did = (step) =>
    `${step.action}${step.target ? ` ${step.target}` : ''}${step.place ? ` in ${step.place}` : ''}${step.text && step.action !== 'click' ? ` “${step.text}”` : ''}`;
  const steps = one.steps
    .map(
      (
        step
      ) => `<li><button data-at="${step.at.toFixed(1)}" data-says="${html(plainly(`${step.n}. ${step.see}`))}">
<span><b>${step.n}. ${html(did(step))}</b> <small class="soft">${step.at.toFixed(0)} s</small></span>
<span class="soft">${html(plainly(step.see))} Still needed: ${html(plainly(step.left))}</span>${step.step ? `<span class="soft">In the guide: ${html(plainly(step.step))}</span>` : ''}${step.result ? `<span>→ ${html(plainly(step.result))}</span>` : ''}</button></li>`
    )
    .join('');
  const controls = one.coverage.length
    ? `<p class="soft">Controls the guide names: ${one.coverage.map((c) => `${html(c.name)} (${{ used: 'used', seen: 'on screen, not used', never: 'never on screen' }[c.state]})`).join(', ')}.</p>`
    : '';
  const name = one.screen.replace('.png', '');
  return `<section class="attempt" data-from="${one.from.toFixed(1)}" data-until="${one.until.toFixed(1)}">
<header><h3>${html(one.title)} <span class="${good(one.outcome) ? 'good' : 'bad'}">${html(OUTCOMES[one.outcome].says)}</span></h3>
<p>${html(one.goal)}</p>${one.why ? `<p><b>Why:</b> ${html(one.why)}</p>` : ''}${one.answer ? `<p><b>Its answer:</b> ${html(one.answer)}</p>` : ''}
<p class="soft">${{ guide: one.guide ? 'It had the guide.' : 'It had no guide: none covers this.', none: 'It had no guide.', broken: 'It had a guide with one wrong instruction.' }[one.given]} Attempt ${one.run}. <a href="${name}.screens.txt">What it read on screen</a>, <a href="${one.screen}">the last screen</a>.</p>
${one.guide ? `<details><summary>The guide it was given</summary><pre>${html(one.guide)}</pre></details>` : ''}${controls}</header>
<div><video controls preload="metadata" src="${html(one.video)}"></video></div><ol class="steps">${steps}</ol></section>`;
}

function pageOf(report) {
  const { facts, opinions } = findingsOf(report);
  const list = (items) =>
    items.length
      ? `<ul>${items.map((i) => `<li><b>${html(i.about)}:</b> ${html(i.says)}${i.picture ? ` <a href="${i.picture}">picture</a>` : ''}</li>`).join('')}</ul>`
      : '<p>None.</p>';
  const rows = (lines) =>
    lines
      .filter((l) => l.startsWith('|') && !/^\| ---/.test(l))
      .map(
        (l, i) =>
          `<tr>${l
            .slice(2, -2)
            .split(/ (?<!\\)\| /)
            .map((c) => (i ? `<td>${html(c)}</td>` : `<th>${html(c)}</th>`))
            .join('')}</tr>`
      )
      .join('');
  const parts = summaryOf(report).split('\n## ');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Walkthrough: ${html(report.actor)}</title><style>${STYLE}</style>
<h1>A local model follows the guides</h1>
<p>${html(parts[0].split('\n')[2]).replaceAll('`', '')}</p>
<table>${rows(parts[0].split('\n'))}</table>
<h2>What to look into</h2>${list(facts)}
<h2>The models’ opinions</h2><p class="soft">Not facts. Look at the picture or the video before acting on one.</p>${list(opinions)}
${report.looks.length ? `<h2>Can the vision model be believed?</h2><p class="soft">A flaw was planted on half of the screens. A question counts only if the model saw the planted flaws and did not see them everywhere.</p><table>${rows(parts.at(-1).split('\n'))}</table>` : ''}
<h2>The attempts</h2>${report.attempts.map(attemptHtml).join('')}
<script>${SCRIPT}</script></html>`;
}

export function writeReport(report, out) {
  fs.writeFileSync(path.join(out, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  fs.writeFileSync(path.join(out, 'summary.md'), summaryOf(report));
  fs.writeFileSync(path.join(out, 'index.html'), pageOf(report));
}
