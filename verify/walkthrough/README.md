# The walkthrough: a local model follows the guides

> A model on this machine reads the user guides, uses the studio in a real browser to do what they describe, and is filmed doing it. The result shows where a guide or a screen lets a newcomer down.

The browser scenarios in `verify/scenarios/` prove that a known path works. They cannot tell whether a person who only has the guide would find that path. This harness asks a small local model to try. It gets a goal in plain words, the guide's section and what is on screen, and nothing else. At each step it says what is left to do and which step of the guide comes next, then uses one of the controls on the screen.

## Run it

You need Podman and an Ollama model folder with `qwen3-vl:8b-instruct` in it. A GPU with 16 GB is enough, and nothing is billed.

```bash
verify/walkthrough/walkthrough.sh                      # the demo: every task in order, on one video
verify/walkthrough/walkthrough.sh --measure 3          # each task 3 times with its guide, with none and with a wrong one
verify/walkthrough/walkthrough.sh --tasks review --eyes ''   # one task, without looking at the screens
node --test verify/walkthrough/                        # the harness's own tests: no model, no browser
```

Set `MODELS` if Ollama keeps its models somewhere other than `~/.ollama/models`. Each run writes a folder under `verify/walkthrough/out/`, which git ignores:

| File | What it is |
| --- | --- |
| `index.html` | the page to review: the video with captions, and beside it every step the model took. Choose a step to go to that moment. |
| `summary.md` | the result in a page of text, for a pull request |
| `report.json` | everything, for a program |
| `*.webm`, `*.png`, `*.screens.txt` | the videos, the last screen of each attempt, and the exact text the model read |

## What it checks

- **The guides.** Did the model reach the goal with the guide? Which controls does the guide name that were never on screen?
- **The studio's own Help.** One task can only be done by finding the answer in Help, and the answer counts only if the text was on screen.
- **The screens.** Did it reach the goal and carry on without saying so? Then look at whether the screen made it plain, or the guide had more to do. On eight screens, [axe](https://github.com/dequelabs/axe-core) measures contrast, names and labels, and a vision model answers a few fixed questions.
- **The platform.** Failed requests and script errors during the run are listed.

The platform's API decides whether a goal was reached. The model's word is never enough: an attempt where it says "done" and is wrong is reported as exactly that.

## Can the result be trusted?

A small model fails for reasons of its own, and it can also succeed without reading. So the harness tests itself in four ways.

- **No guide.** `--measure` repeats each task without the guide. The guide gets credit only when the gap is wider than chance would give one time in twenty. Three tries of each show that only when all succeed with it and none without.
- **A wrong guide.** It also repeats each task with one instruction made wrong, to learn whether a run would notice a mistake in the guide. Where the task goes as well anyway, it would not: the right button was in plain sight, and the model took it.
- **Planted flaws.** The vision model also sees screens with a flaw added, such as overlapping text or a missing title. A question counts only when it caught the planted flaws and did not see them on every screen.
- **Facts and opinions are kept apart.** What the platform, the page and axe recorded comes first. What a model thinks is listed separately, and a complaint about a guide is dropped unless it quotes the guide.

A failure is a reason to watch the video, not a verdict. Read the steps before changing a guide. One demo is one try: a change of a few words in the prompt has moved the same model from three goals in four to three in seven. To compare before and after, use `--measure`.

## What it found

Measured on 2026-12-27 with `qwen3-vl:8b-instruct`, each try from a fresh start:

| Task | With the guide | No guide | Did the guide help? | One wrong instruction |
| --- | --- | --- | --- | --- |
| Sign in | 3/3 | – | it got there | – |
| Publish a first page | 3/3 | 0/3 | yes | 3/3 |
| Review what an assistant suggests | 3/3 | 3/3 | not needed: the screen is enough | 3/3 |
| Let an assistant write the first draft | 4/5 | 0/5 | yes | 5/5 |
| Turn an idea into a draft | 5/5 | 0/5 | yes | 5/5 |
| Schedule a page | 3/3 | 3/3 | not needed: the screen is enough | 3/3 |
| Find an answer in Help | 3/3 | – | it got there | – |

- **It would miss a wrong line.** One wrong instruction never lowered a score here. A run finds where a reader gets lost, not every mistake in the text. The guides' own tests catch a guide that names a control which no longer exists.
- **The brief and idea guides were rewritten because of what this model did**, and then measured with the same model. Before, they scored 1/3 and 2/3. The first rewrite of the idea guide scored 0/5: it said "choose the idea's title", and the window that opens has a field called Title. So the scores show that these guides now work for this model, and less about other readers.

## The sandbox

`walkthrough.sh` starts one Podman pod with no network. It holds the platform, the model server and the browser, which can reach each other and nothing else. No credential, home folder or variable of yours goes in, and your model files are mounted read-only. Your own Ollama service is not used or changed. Every container runs without capabilities and is removed at the end. Only building the two images needs a network.

The platform runs as the browser scenarios run it: SQLite, the demo site from `manage.py seed_demo`, and AI answers replayed from `verify/recordings/`. The model under test is only the person at the keyboard.

This is an evaluation, not a test. It calls a live model, so it never runs in CI; only its own tests do.

## Which model

`qwen3-vl:8b-instruct` uses the studio and also looks at the screens, so nothing is loaded twice. Three models tried the same four tasks once each on 2026-12-26, before the faults they found in the studio and in this harness were fixed:

| Model | First page | Review | Idea | Schedule | Time |
| --- | --- | --- | --- | --- | --- |
| `qwen3-vl:8b-instruct` | reached | reached | in circles | reached | 117 s |
| `qwen2.5:14b` | wrong place, then in circles | accepted both | gave up | reached | 175 s |
| `qwen3:8b` | wrong place, out of steps | took one for the other | in circles | reached | 209 s |

One try each is enough to choose a default and too few to rank the models. `--actor` takes any other, and `--think` lets a reasoning model think before each step, which was not compared. The weaker ones are worth a run now and then, because they trip over more. When two models get lost at the same place, suspect the guide or the screen: two of these did at one line of the ideas guide, and two put the first page in the wrong section.

## Add a task

Add an entry to [`tasks.yml`](tasks.yml); its header explains each field. Say the goal as a person would, without naming buttons. Give it a `check` that reads the platform, and a `broken` instruction that would make a careful reader fail.

## Limits

- It covers the studio. The set-up guide needs Docker inside the sandbox, so nobody has followed that one yet.
- The model that acts reads the page's accessibility outline, not its pixels. That makes it a fair stand-in for a person with a screen reader, and blind to how a page looks.
- axe measures the screens as they open. A window or a list that opens later is not measured.
- An 8-billion-parameter model is a clumsier reader than most people. Compare its results with each other over time, and not with a person's.
