// verify/walkthrough/run.mjs — a local model uses the studio the way its guides say, on video.
//
// Runs inside the sandbox walkthrough.sh makes: the platform on :8000 and Ollama on :11434 of a pod with no network.
// It signs in once and keeps the database as it then is, so every measured attempt starts from the same place.
// Writes /out: report.json, a video per attempt, the screens the model read, and index.html to review it all.
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { AxeBuilder } from '@axe-core/playwright';
import { chromium } from '@playwright/test';
import YAML from 'yaml';

import * as lib from './lib.mjs';
import { writeReport } from './report.mjs';

const { values: args } = parseArgs({
  options: {
    measure: { type: 'string' }, // attempts per task and per guide, each from a fresh seed; without it, one demo
    given: { type: 'string', default: 'guide,none,broken' },
    tasks: { type: 'string', default: '' },
    think: { type: 'boolean', default: false }, // let the actor reason before each action: slower
    actor: { type: 'string', default: 'qwen3-vl:8b-instruct' },
    eyes: { type: 'string', default: 'qwen3-vl:8b-instruct' }, // '' to skip looking at the screens
    steps: { type: 'string', default: '25' },
  },
});
const {
  BASE = 'http://127.0.0.1:8000',
  OLLAMA = 'http://127.0.0.1:11434',
  OUT = '/out',
  GUIDES = '/guides',
  STATE = '/state',
  COMMIT = '',
} = process.env;
const HERE = import.meta.dirname;
const SIZE = { width: 1280, height: 800 };
const DB = path.join(STATE, 'demo.sqlite3');
const SEED = path.join(STATE, 'seed.sqlite3');

const day = new Date(Date.now() + 30 * 864e5);
const dates = {
  '{date}': day.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
  '{iso}': day.toISOString().slice(0, 10),
};
const dated = (value) =>
  JSON.parse(
    Object.entries(dates).reduce(
      (text, [mark, date]) => text.replaceAll(mark, date),
      JSON.stringify(value)
    )
  );
const plan = dated(YAML.parse(fs.readFileSync(path.join(HERE, 'tasks.yml'), 'utf8')));
const only = args.tasks.split(',').filter(Boolean);
const tasks = plan.tasks.filter((task) => !only.length || only.includes(task.id));

const guideOf = (task) =>
  lib.guideOf(task.guide ?? [], (file) => fs.readFileSync(path.join(GUIDES, `${file}.md`), 'utf8'));

/** The model's answer in the shape asked for, and what it took. */
async function ask(model, messages, format, { think = false, ...options } = {}) {
  const reply = await fetch(`${OLLAMA}/api/chat`, {
    method: 'POST',
    body: JSON.stringify({
      model,
      messages,
      format,
      stream: false,
      think,
      keep_alive: '10m',
      options: { num_ctx: 16384, num_predict: think ? 4000 : 1000, temperature: 0, ...options },
    }),
  });
  const body = await reply.json();
  if (!reply.ok) throw new Error(`the model server said ${reply.status}: ${body.error}`);
  return {
    ...JSON.parse(body.message.content),
    tokens: (body.prompt_eval_count ?? 0) + (body.eval_count ?? 0),
  };
}

/** Put the platform back to how it was right after signing in. A rename, so no request sees half a database. */
function reset() {
  fs.copyFileSync(SEED, `${DB}.new`);
  fs.chmodSync(`${DB}.new`, 0o666); // the platform runs as another user
  fs.renameSync(`${DB}.new`, DB);
}

/** A page that knows when it is quiet, and remembers what went wrong on it. */
async function open(browser, options) {
  const context = await browser.newContext({ viewport: SIZE, ...options });
  const page = await context.newPage();
  const busy = new Set();
  const faults = [];
  page.on('request', (request) => request.resourceType() !== 'eventsource' && busy.add(request));
  for (const over of ['requestfinished', 'requestfailed'])
    page.on(over, (request) => busy.delete(request));
  page.on(
    'response',
    (response) =>
      response.status() >= 400 &&
      faults.push(`${response.status()} ${new URL(response.url()).pathname}`)
  );
  page.on('pageerror', (error) => faults.push(`script error: ${error.message.slice(0, 160)}`));
  page.on('dialog', (dialog) => dialog.accept());
  const tabs = []; // what opened beside this page since it was last asked: a person looks, and closes it again
  page.on('popup', async (tab) => {
    await tab.waitForLoadState('domcontentloaded', { timeout: 4000 }).catch(() => undefined);
    const at = tab.url().replace(BASE, '');
    tabs.push(`a new tab opened with ${at}; you looked at it and closed it`);
    await tab.close();
  });
  const settle = async () => {
    const until = Date.now() + 8000;
    for (let quiet = 0; quiet < 4 && Date.now() < until;) {
      await page.waitForTimeout(100);
      quiet = busy.size ? 0 : quiet + 1;
    }
  };
  const read = async (address) => (await context.request.get(BASE + encodeURI(address))).json();
  return { context, page, faults, tabs, settle, read };
}

/** The screen as the model reads it: all of it, or only the window in front, as a screen reader would have it. */
async function screenOf(page) {
  const outline = lib.outlineOf(await page.ariaSnapshot({ mode: 'ai' }));
  const windows = page.locator('[role=dialog][aria-modal=true]:visible');
  return (await windows.count()) ? lib.inFront(outline) : outline;
}

/** Do what the model chose. Returns what a person would have noticed go wrong, or ''. */
async function act(page, { action, ref, text }) {
  const target = page.locator(`aria-ref=${ref}`);
  try {
    if (action === 'click') await target.click({ timeout: 4000 });
    else if (action === 'fill') await target.fill(text, { timeout: 4000 });
    else if (action === 'press') await page.keyboard.press(text);
    else if (action === 'back') await page.goBack({ timeout: 4000 });
    return '';
  } catch (error) {
    const said = String(error.message);
    if (/not an <input>|not editable/.test(said))
      return 'you cannot type into that; click it instead';
    if (/not enabled/.test(said)) return 'that control is disabled';
    if (/intercepts pointer events/.test(said))
      return 'an open list or window is in front of it: use that, or press Escape';
    if (/Unknown key/.test(said)) return `there is no key called ${text}`;
    return 'that ref is not on the screen any more';
  }
}

/** One go at one task: the model reads the screen, chooses, and the harness checks the platform after every step. */
async function attempt({ page, settle, read, faults, tabs }, task, { given, run, clock }) {
  const right = guideOf(task);
  const guide =
    given === 'none' ? '' : given === 'broken' ? lib.breakGuide(right, task.broken) : right;
  const record = {
    task: task.id,
    title: task.title,
    goal: task.goal,
    given,
    run,
    guide,
    from: clock(),
    steps: [],
    outcome: 'slow',
    why: '',
  };
  const done = [];
  const fault = faults.length;
  const checks = (more = {}) =>
    lib.missing(task.check, { read, seen: record.steps.map((s) => s.outline).join('\n'), ...more });
  const asks = task.check.some((check) => check.answer);
  let reached = 0;
  let same = 0;
  try {
    let outline = await screenOf(page);
    for (let n = 1; n <= Number(args.steps); n += 1) {
      const address = new URL(page.url()).pathname;
      const messages = [
        { role: 'system', content: lib.systemOf(guide) },
        { role: 'user', content: lib.promptOf({ goal: task.goal, guide, done, address, outline }) },
      ];
      // The first run is the model's best guess; a repeat may choose otherwise, or repeating would measure nothing.
      const shape = lib.decisionOf(guide, lib.refsOf(outline));
      const { do: did, ...said } = await ask(args.actor, messages, shape, {
        think: args.think,
        ...(run > 1 && { temperature: 0.4, seed: run }),
      });
      const chose = { ref: '', text: '', ...did };
      const step = {
        n,
        at: clock(),
        address,
        ...said,
        ...chose,
        target: lib.labelOf(outline, chose.ref),
        place: lib.placeOf(outline, chose.ref),
        outline,
      };
      record.steps.push(step);
      if (chose.action === 'done' || chose.action === 'answer') {
        record.answer = chose.action === 'answer' ? chose.text : undefined;
        record.why = await checks({ heard: chose.text });
        record.outcome = !record.why ? 'passed' : reached ? 'past' : 'mistaken';
        break;
      }
      if (chose.action === 'stuck') {
        Object.assign(record, { outcome: 'stuck', why: chose.text });
        break;
      }
      const wrong = await act(page, step);
      await settle();
      const next = await screenOf(page);
      const fresh = lib.newOn(outline, next);
      const now = new URL(page.url()).pathname;
      step.result = wrong
        ? `It did not work: ${wrong}.`
        : [
            now !== address ? `now on ${now}` : '',
            ...tabs.splice(0),
            fresh.length ? `new on screen: ${fresh.join(' ')}` : '',
          ]
            .filter(Boolean)
            .join('; ') || 'nothing changed';
      done.push(
        `${chose.action} ${step.target}${step.place && ` in ${step.place}`}${chose.text && chose.action !== 'click' ? ` "${chose.text}"` : ''} → ${step.result}`.slice(
          0,
          420
        )
      );
      const before = record.steps.at(-2);
      const again =
        before && ['action', 'target', 'place', 'text'].every((key) => before[key] === step[key]);
      same = again && (wrong || !fresh.length) ? same + 1 : 0;
      if (!asks && !reached && !(await checks())) reached = n;
      if (reached && n - reached >= 3) {
        Object.assign(record, {
          outcome: 'unnoticed',
          why: `the goal was reached at step ${reached}`,
        });
        break;
      }
      if (same >= 2) {
        Object.assign(record, { outcome: reached ? 'unnoticed' : 'circles', why: done.at(-1) });
        break;
      }
      outline = next;
    }
    if (record.outcome === 'slow') record.why = reached ? '' : await checks({ heard: '' });
    if (record.outcome === 'slow' && reached) record.outcome = 'unnoticed';
  } catch (error) {
    Object.assign(record, { outcome: 'error', why: String(error.message).split('\n')[0] });
  }
  record.reached = reached || (record.outcome === 'passed' ? record.steps.length : 0);
  record.coverage = lib.coverageOf(right, record.steps);
  record.faults = [...new Set(faults.slice(fault))];
  record.until = clock();
  record.complaint =
    guide && record.outcome !== 'error' ? await complaint(task, guide, done) : null;
  const name = [task.id, given, run].join('-');
  record.screen = `${name}.png`;
  await page.screenshot({ path: path.join(OUT, record.screen) });
  fs.writeFileSync(
    path.join(OUT, `${name}.screens.txt`),
    record.steps
      .map(
        (s) =>
          `=== ${s.n}  ${s.address}\n${s.outline}\n>>> ${s.action} ${s.target}${s.place && ` in ${s.place}`} ${s.text}\n    left: ${s.left}${s.step ? `\n    guide: ${s.step}` : ''}\n    → ${s.result ?? ''}`
      )
      .join('\n\n')
  );
  console.log(
    `${lib.OUTCOMES[record.outcome].counts && ['passed', 'unnoticed'].includes(record.outcome) ? 'ok  ' : 'FAIL'} ${name}: ${lib.OUTCOMES[record.outcome].says} (${record.steps.length} steps, ${Math.round(record.until - record.from)} s)${record.why ? ` — ${record.why}` : ''}`
  );
  return record;
}

/** Its one complaint about the guide, if it has one that quotes the guide. */
async function complaint(task, guide, done) {
  const words = `You just followed this guide.\n\n${lib.promptOf({ goal: task.goal, guide, done, address: 'closed', outline: '' })}\n\n${lib.REVIEW_WORDS}`;
  return lib.complaintOf(
    guide,
    await ask(args.actor, [{ role: 'user', content: words }], lib.REVIEW)
  );
}

/** Start recording a page: a pointer and a box around what is used, with the seconds since the start as the clock. */
async function film(page, file) {
  await page.screencast.start({ path: path.join(OUT, file), size: SIZE });
  const start = Date.now();
  await page.screencast.showActions({
    duration: 700,
    style: { highlight: 'outline: 3px solid #e8590c; outline-offset: 2px', title: 'display: none' },
  });
  return () => (Date.now() - start) / 1000;
}

/** Every task in order, in one sitting, on one video: the demo. */
async function demo(browser) {
  const seat = await open(browser, {
    storageState: tasks[0]?.signed_out ? undefined : `${STATE}/signed-in.json`,
  });
  await seat.page.goto(`${BASE}/studio/`);
  await seat.settle();
  const clock = await film(seat.page, 'demo.webm');
  const attempts = [];
  for (const task of tasks) {
    if (attempts.length) await seat.page.goto(`${BASE}/studio/`);
    await seat.settle();
    await seat.page.screencast.showChapter(task.title, { description: task.goal, duration: 3500 });
    attempts.push({
      ...(await attempt(seat, task, { given: 'guide', run: 1, clock })),
      video: 'demo.webm',
    });
    await seat.page.waitForTimeout(1200);
  }
  await seat.page.screencast.stop();
  await seat.context.close();
  return attempts;
}

/** Every task, with its guide, with none and with a wrong one, each time from the same seed and on its own video. */
async function measure(browser) {
  const attempts = [];
  for (const task of tasks) {
    const ways = task.guide ? args.given.split(',') : ['guide'];
    for (const given of ways.filter((way) => way !== 'broken' || task.broken)) {
      for (let run = 1; run <= Number(args.measure); run += 1) {
        reset();
        const seat = await open(browser, {
          storageState: task.signed_out ? undefined : `${STATE}/signed-in.json`,
        });
        await seat.page.goto(`${BASE}/studio/`);
        await seat.settle();
        const video = `${task.id}-${given}-${run}.webm`;
        const clock = await film(seat.page, video);
        attempts.push({ ...(await attempt(seat, task, { given, run, clock })), video });
        await seat.page.screencast.stop();
        await seat.context.close();
      }
    }
  }
  return attempts;
}

/**
 * Each screen, twice over. axe-core measures what can be measured: contrast, names, labels, structure. The vision model
 * answers what cannot, and answers it again with a flaw planted, which says whether to believe it.
 */
async function look(browser) {
  reset();
  const { context, page, settle } = await open(browser, {
    storageState: `${STATE}/signed-in.json`,
    bypassCSP: true,
  });
  const looks = [];
  const measured = [];
  for (const [at, screen] of plan.screens.entries()) {
    for (const planted of [null, ...(at % 2 || !args.eyes ? [] : plan.questions)]) {
      await page.goto(BASE + screen.path);
      await settle();
      if (!planted) {
        const { violations } = await new AxeBuilder({ page }).analyze();
        for (const { id, impact, help, nodes } of violations)
          measured.push({
            screen: screen.id,
            rule: id,
            impact,
            help,
            count: nodes.length,
            example: nodes[0].target.join(' '),
          });
      }
      if (planted) await page.addStyleTag({ content: planted.plant });
      const file = `look-${screen.id}${planted ? `-${planted.id}` : ''}.png`;
      const image = await page.screenshot({ path: path.join(OUT, file) });
      if (!args.eyes) continue;
      // One question at a time: asked all of them at once, the same model missed flaws it sees when asked for one.
      for (const q of planted ? [planted] : plan.questions) {
        const words = `This is a screenshot of a web application.\n${q.ask}\nIn "where", name what you see that decides it, in a few words; then answer yes or no.`;
        const said = await ask(
          args.eyes,
          [{ role: 'user', content: words, images: [image.toString('base64')] }],
          lib.LOOK
        );
        looks.push({
          screen: screen.id,
          question: q.id,
          planted: Boolean(planted),
          flagged: said.yes !== q.good,
          where: said.where,
          file,
        });
      }
    }
  }
  await context.close();
  return { looks, measured };
}

/** Sign in as the harness, once, and keep the cookie and the database as they are then. */
async function prepare(browser) {
  const { context, page, settle } = await open(browser);
  await page.goto(`${BASE}/studio/`);
  await page.fill('input[name=username]', 'editor');
  await page.fill('input[name=password]', 'zer0-demo');
  await page.click('button[type=submit]');
  await page.getByRole('heading', { name: 'Home', exact: true }).waitFor();
  await settle();
  await context.storageState({ path: `${STATE}/signed-in.json` });
  await context.close();
  fs.copyFileSync(DB, SEED);
}

for (const task of tasks) if (task.broken) lib.breakGuide(guideOf(task), task.broken); // a stale canary stops the run here
const browser = await chromium.launch();
const started = new Date();
await prepare(browser);
const attempts = args.measure ? await measure(browser) : await demo(browser);
const { looks, measured } = await look(browser);
await browser.close();
const report = {
  schema: 'walkthrough-report/v1',
  mode: args.measure ? 'measure' : 'demo',
  commit: COMMIT,
  started: started.toISOString(),
  seconds: Math.round((Date.now() - started) / 1000),
  actor: args.actor + (args.think ? ' (thinking)' : ''),
  eyes: args.eyes,
  attempts: attempts.map((one) => ({
    ...one,
    steps: one.steps.map(({ outline, ...step }) => step),
  })),
  measured,
  looks,
  questions: (args.eyes ? plan.questions : []).map(({ id, ask: asked }) => ({
    id,
    ask: asked,
    ...lib.trustOf(looks, id),
  })),
};
writeReport(report, OUT);
console.log(`review: ${OUT}/index.html`);
