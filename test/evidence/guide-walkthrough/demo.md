# A local model follows the guides

`qwen3-vl:8b-instruct` reached the goal in 6 of 7 attempts that had the guide, in 4 minutes, at commit `051efcb9` (2026-12-27).

| Task | How it ended | Steps | Seconds |
| --- | --- | --- | --- |
| Sign in | reached the goal and said so | 4 | 11 |
| Publish a first page | reached the goal and said so | 11 | 31 |
| Review what an assistant suggests | reached the goal and said so | 6 | 17 |
| Let an assistant write the first draft | reached the goal and said so | 12 | 35 |
| Turn an idea into a draft | reached the goal, then went on and undid it: status is "live", not "draft" | 13 | 35 |
| Schedule a page | reached the goal and said so | 5 | 15 |
| Find an answer in Help | reached the goal and said so | 4 | 11 |

## What to look into

- **Turn an idea into a draft:** The model reached the goal, then went on and undid it: status is "live", not "draft"
- **axe rule page-has-heading-one (moderate):** Page should contain a level-one heading: home 1, create 1, brief 1, write 1, editor 1, review 1, ideas 1, sites 1. For example `html`

## The models' opinions

Not facts. Look at the picture or the video before acting on one.

- **the sites screen:** Is there a large page title at the top of the main area, to the right of the menu, with a sentence under it? Site registration form

## Can the vision model be believed?

A flaw was planted on half of the screens. A question counts only if the model saw the planted flaws and did not see them everywhere.

| Question | Planted flaws caught | Real screens flagged | Counted |
| --- | --- | --- | --- |
| Is any text cut off, or covered by other text or controls? | 75% | 63% | no |
| Is there a large page title at the top of the main area, to the right of the menu, with a sentence under it? | 100% | 13% | yes |
| Is there a visible way to get help? | 75% | 0% | yes |
