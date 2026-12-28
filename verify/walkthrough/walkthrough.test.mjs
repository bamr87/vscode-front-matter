// The harness's own tests: node --test verify/walkthrough/*.test.mjs — no model, no browser, no network.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

import * as lib from './lib.mjs';
import { findingsOf } from './report.mjs';

const HERE = import.meta.dirname;
const guide = (name) =>
  fs.readFileSync(path.join(HERE, '../../web/packages/ui/guides', `${name}.md`), 'utf8');

test('every task names guide sections that exist, and its wrong guide still changes one', () => {
  // Read without a YAML library, so the tests need nothing installed.
  const tasks = fs
    .readFileSync(path.join(HERE, 'tasks.yml'), 'utf8')
    .split(/^ {2}- id: /m)
    .slice(1);
  let checked = 0;
  for (const task of tasks) {
    const at = /^ {4}guide: \[(.+)\]/m.exec(task)?.[1];
    if (!at) continue;
    const text = lib.guideOf(at.split(', '), guide);
    assert.ok(lib.controlsIn(text).length > 0);
    const [, find] = /^ {6}find: '(.+)'$/m.exec(task);
    const [, put] = /^ {6}with: '(.+)'$/m.exec(task);
    assert.notEqual(lib.breakGuide(text, { find, with: put }), text);
    checked += 1;
  }
  assert.ok(checked >= 5);
  assert.throws(() => lib.sectionOf(guide('write'), 'no-such-heading'), /no section/);
  assert.throws(() => lib.breakGuide('1. Go.', { find: 'Stop', with: '' }), /no longer says/);
});

const SNAPSHOT = `- generic [ref=e1]:
  - link "Create" [ref=e2] [cursor=pointer]:
    - /url: /studio/create
  - main [ref=e3]:
    - generic [ref=e4]:
      - button "Save draft" [disabled] [ref=e5]
      - generic [ref=e6] [cursor=pointer]: Write from a prompt
      - 'textbox "Brief: what is it about?" [ref=e7]'
      - paragraph [ref=e8]: A copy every night.`;

test('the outline keeps what a person can read or use, and marks what can be clicked but has no role', () => {
  const outline = lib.outlineOf(SNAPSHOT);
  assert.equal(
    outline,
    [
      '- link "Create" [ref=e2]:',
      '- main [ref=e3]:',
      '  - button "Save draft" [disabled] [ref=e5]',
      '  - generic [ref=e6] [clickable]: Write from a prompt',
      '  - \'textbox "Brief: what is it about?" [ref=e7]\'',
      '  - paragraph [ref=e8]: A copy every night.',
    ].join('\n')
  );
  assert.equal(lib.labelOf(outline, 'e5'), 'button "Save draft"');
  assert.equal(lib.labelOf(outline, 'e6'), 'item "Write from a prompt"');
  assert.equal(lib.labelOf(outline, 'e7'), 'textbox "Brief: what is it about?"');
  assert.equal(lib.labelOf(outline, 'e99'), '');
  assert.match(lib.outlineOf(SNAPSHOT, 40), /not shown/);
});

test('what follows a box stands beside what was in the box, not under it', () => {
  const outline = lib.outlineOf(
    [
      '- article "One" [ref=e1]:',
      '  - generic [ref=e2]:',
      '    - insertion [ref=e3]: new words',
      '  - generic [ref=e4]:',
      '    - generic [ref=e5]:',
      '      - button "Accept" [ref=e6]',
    ].join('\n')
  );
  assert.equal(
    outline,
    '- article "One" [ref=e1]:\n  - insertion [ref=e3]: new words\n  - button "Accept" [ref=e6]'
  );
});

test('a guide says once which area it is about, above the sections asked for', () => {
  const read = (file) =>
    `# ${file}\n\n> About it.\n\n## First\n\n1. Go.\n\n## Second\n\n[Stop](x.md).\n`;
  assert.equal(
    lib.guideOf(['Ideas#second', 'Ideas#first'], read),
    '# Ideas\n\n> About it.\n\n## Second\n\nStop.\n\n## First\n\n1. Go.'
  );
});

test('a click names the card it was in, and a notice is the first news', () => {
  const before =
    '- main:\n  - article "Title tag: Home" [ref=e1]:\n    - button "Accept" [ref=e2]\n  - button "Accept" [ref=e3]';
  assert.equal(lib.placeOf(before, 'e2'), 'article "Title tag: Home"');
  assert.equal(lib.placeOf(before, 'e3'), '');
  assert.equal(lib.placeOf(before, 'gone'), '');
  const after = `${before}\n  - text: Draft\n- alert:\n  - text: Accepted\n- text: more`;
  assert.deepEqual(lib.newOn(before, after), [
    '- alert:',
    '- text: Accepted',
    '- text: Draft',
    '- text: more',
  ]);
});

test('the page behind an open window is not there to be used, what the window opened is', () => {
  const outline = [
    '- generic [active] [ref=e1]:',
    '  - banner [ref=e2]:',
    '    - button "Help" [ref=e3]',
    '  - main [ref=e4]:',
    '    - button "Behind" [ref=e5]',
    '- dialog "Idea" [ref=e6]:',
    '  - banner [ref=e7]:',
    '    - button "Close" [ref=e8]',
    '- listbox "Where" [ref=e9]:',
    '  - option "Posts" [ref=e10]',
  ].join('\n');
  assert.deepEqual(lib.refsOf(lib.inFront(outline)), ['e8', 'e10']);
});

test('only what can be used on this screen can be chosen', () => {
  const outline = [
    '- listbox "Type" [ref=e1]:',
    '  - option "Article page" [ref=e2]',
    '- heading "Undo" [ref=e3]',
    '- generic [ref=e4] [clickable]: A brief',
    '- generic [ref=e5]: words',
    '- \'textbox "Brief: what?" [ref=e6]\'',
    '- button "Save" [disabled] [ref=e7]',
    '- radio "No ref"',
  ].join('\n');
  assert.deepEqual(lib.refsOf(outline), ['e2', 'e4', 'e6', 'e7']);
  const [click] = lib.decisionOf('', ['e2']).properties.do.anyOf;
  assert.deepEqual(click.properties, { action: { const: 'click' }, ref: { enum: ['e2'] } });
  assert.equal(lib.decisionOf('', []).properties.do.anyOf[0].properties.action.const, 'press');
});

test('only a model with a guide is asked which step of it is next', () => {
  assert.ok(lib.decisionOf('1. Go.', []).required.includes('step'));
  assert.ok(!lib.decisionOf('', []).required.includes('step'));
  assert.match(lib.systemOf('1. Go.'), /\n- step: .+\n- do: .+/);
  assert.doesNotMatch(lib.systemOf(''), /guide|\n\n\n/);
});

test('a change of refs is not news, a new line is', () => {
  const before = lib.outlineOf(SNAPSHOT);
  assert.deepEqual(lib.newOn(before, before.replaceAll('ref=e', 'ref=f1e')), []);
  assert.deepEqual(lib.newOn(before, `${before}\n- alert [ref=e9]: Published`), [
    '- alert: Published',
  ]);
});

test('the platform decides whether a goal is reached, and an answer must have been read on screen', async () => {
  const documents = {
    '/pages': { count: 1, results: [{ id: 7, title: 'A', status: 'draft' }] },
    '/pages/7': { body: 'every night' },
  };
  const read = async (address) => documents[address];
  const check = {
    get: '/pages',
    where: { title: 'A' },
    has: { status: 'draft' },
    open: '/pages/{id}',
    contains: 'night',
  };
  assert.equal(await lib.missing([check], { read }), '');
  assert.match(
    await lib.missing([{ ...check, has: { status: 'live' } }], { read }),
    /status is "draft", not "live"/
  );
  assert.equal(
    await lib.missing([{ ...check, has: { id: 7, status: 'live' } }], { read }),
    'status is "draft", not "live"' // what does hold is not listed
  );
  assert.match(await lib.missing([{ ...check, contains: 'day' }], { read }), /does not contain/);
  assert.match(
    await lib.missing([{ ...check, where: { title: 'B' } }], { read }),
    /nothing matches/
  );
  assert.match(await lib.missing([{ get: '/pages', count: 0 }], { read }), /counts 1/);
  const question = [{ answer: 'again', seen: 'closed for good' }];
  assert.equal(await lib.missing(question, { heard: 'Ask again', seen: '… closed for good.' }), '');
  assert.match(await lib.missing(question, { heard: 'Ask again', seen: '' }), /without reading/);
  assert.match(
    await lib.missing(question, { heard: 'Yes', seen: 'closed for good' }),
    /does not say/
  );
});

test('a control a guide names is used, seen or never on screen', () => {
  const steps = [
    { outline: '- button "Save draft"\n- button "Preview"', target: 'button "Save draft"' },
  ];
  const states = lib.coverageOf(
    '## Do it\n\n1. Choose **Save draft**, then **Preview**.\n2. Choose **Publish…**.',
    steps
  );
  assert.deepEqual(
    states.map(({ name, state }) => [name, state]),
    [
      ['Save draft', 'used'],
      ['Preview', 'seen'],
      ['Publish', 'never'],
    ]
  );
});

test('a complaint counts only when it quotes the guide', () => {
  const guide = '## Send\n\n1. Open **Mail**.\n2. Choose **Send** and wait.';
  assert.deepEqual(
    lib.complaintOf(guide, {
      instruction: '2. Choose Send and wait.',
      problem: 'There is no Send.',
    }),
    { instruction: '2. Choose Send and wait.', problem: 'There is no Send.' }
  );
  assert.equal(
    lib.complaintOf(guide, { instruction: 'Press the red button.', problem: 'There is none.' }),
    null
  );
  assert.equal(lib.complaintOf(guide, { instruction: '', problem: '' }), null);
});

const tries = (given, ...outcomes) => outcomes.map((outcome) => ({ task: 't', given, outcome }));

test('a guide gets credit only for a gap that chance does not explain', () => {
  const rates = (...sets) => lib.ratesOf(sets.flat()).t;
  const all = (given, passed, of) =>
    tries(given, ...Array.from({ length: of }, (_, i) => (i < passed ? 'passed' : 'stuck')));
  const helped = (guide, none) =>
    lib.verdictOf(rates(all('guide', ...guide), all('none', ...none)));
  assert.equal(helped([3, 3], [0, 3]), 'yes');
  assert.match(helped([2, 3], [1, 3]), /too few/);
  assert.match(helped([3, 3], [3, 3]), /screen is enough/);
  assert.match(helped([1, 6], [6, 6]), /better without/);
  assert.match(helped([0, 3], [0, 3]), /did not get it there/);
  assert.equal(lib.verdictOf(rates(all('guide', 1, 1))), 'it got there');
  assert.equal(lib.chanceOf({ passed: 3, of: 3 }, { passed: 0, of: 3 }), 1 / 20);

  const noticed = (guide, broken) =>
    lib.noticedOf(rates(all('guide', ...guide), all('broken', ...broken)));
  assert.equal(noticed([3, 3], [0, 3]), 'yes');
  assert.match(noticed([3, 3], [3, 3]), /^no/);
  assert.equal(lib.noticedOf(rates(all('guide', 3, 3))), '–');

  assert.deepEqual(rates(tries('guide', 'passed', 'past', 'error')).guide, { passed: 1, of: 2 }); // a harness failure is nobody's score
});

test('the vision model is believed only where it saw planted flaws and not flaws everywhere', () => {
  const looks = (planted, ...flagged) =>
    flagged.map((flag) => ({ question: 'q', planted, flagged: flag }));
  assert.equal(
    lib.trustOf([...looks(true, true, true), ...looks(false, false, false)], 'q').believed,
    true
  );
  assert.equal(
    lib.trustOf([...looks(true, true, true), ...looks(false, true, true)], 'q').believed,
    false
  ); // it always says yes
  assert.equal(
    lib.trustOf([...looks(true, false, false), ...looks(false, false, false)], 'q').believed,
    false
  ); // it never does
});

test('findings keep facts apart from opinions, and drop what a model cannot be believed on', () => {
  const attempt = {
    title: 'T',
    given: 'guide',
    outcome: 'mistaken',
    why: 'status is "draft"',
    faults: ['500 /api'],
    coverage: [
      { name: 'Send', step: 'Choose Send.', state: 'never' },
      { name: 'Close', step: 'Choose Close.', state: 'used' },
      { name: 'Undo', step: 'Choose Undo.', state: 'never' }, // it never got that far
    ],
    complaint: { instruction: 'Choose Send.', problem: 'no Send' },
    steps: [],
  };
  const look = (question) => ({
    screen: 'home',
    question,
    planted: false,
    flagged: true,
    where: 'the title',
    file: 'x.png',
  });
  const { facts, opinions } = findingsOf({
    attempts: [attempt],
    looks: [look('good'), look('bad')],
    measured: ['home', 'ideas'].map((screen) => ({
      screen,
      rule: 'color-contrast',
      impact: 'serious',
      help: 'Pale',
      count: 2,
      example: 'p',
    })),
    questions: [
      { id: 'good', ask: 'A?', believed: true },
      { id: 'bad', ask: 'B?', believed: false },
    ],
  });
  assert.deepEqual(
    facts.map((f) => f.says),
    [
      'The model said it was done when it was not: status is "draft"',
      'the page logged: 500 /api',
      'the guide names “Send”, which was never on screen: “Choose Send.”',
      'Pale: home 2, ideas 2. For example `p`',
    ]
  );
  assert.deepEqual(
    opinions.map((o) => o.says),
    ['“Choose Send.” — no Send', 'A? the title']
  );
});
