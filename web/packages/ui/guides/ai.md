# AI

> Set up the assistants that draft and check for you, and see what each AI job did and cost.

## What it is for

This is the workshop behind the AI help in [Write](write.md) and [Create](create.md). You set up assistants here, chain them, and look up what an AI job did. Their answers are suggestions or drafts that a person reviews. For help with one page, stay in the page editor.

## Which one you need

- Assistant: saved instructions for one kind of work, such as copy editing. Use one to get the same help every time.
- Pipeline: several assistants in a row, each reading earlier answers. Use one for work with stages: draft, edit, headline.
- Conversation: a chat with an assistant, to think out loud.
- Automation: "when this happens, do that". Use one for a task you start by hand.
- Agent: a worker built into the platform. Other screens, such as Create, start it for you.
- Run: one job done by any of these, with its steps, cost and result.
- Output schema: the parts an answer must have, such as headline, summary and body. Pick a ready-made one if you can.
- Provider: the service that supplies the AI models.

## Write and try an assistant

1. Open **Assistants** and choose **New assistant**.
2. Enter a **Name** and write the **Instructions** as you would brief a colleague: role, tone, what to avoid.
3. Choose **Who sees it**: only you, everyone who edits one site, or everyone signed in.
4. Leave the other settings as they are and choose **Create**.
5. Under **Try it**, enter a **Prompt** and choose **Run**. No page changes, but each try can cost money.

## Chain assistants

1. Open **Pipelines**, choose **New pipeline** and enter a **Name**.
2. Choose **Add a step** and pick an **Assistant**.
3. Under **Reads**, keep **The previous step's answer** unless the step needs something else.
4. Add the other steps, then choose **Create**.
5. Under **Run it**, enter a prompt and choose **Run**.

## Talk to an assistant

1. Open **Conversations**. Name **A new conversation**, pick an assistant under **With**, and choose **Start**.
2. Enter **Your message** and choose **Send**.
3. To keep an answer, open the menu beside it and choose **Promote to a brief** or **Promote to a draft**. Both become briefs you check in [Create](create.md).

## Automate a routine task

1. Open **Automations** and choose **New automation**.
2. Under **When**, choose **What fires it**, such as **A schedule**. Times are in UTC.
3. Under **Then**, add at least one action. Leave **Condition** empty to act every time.
4. Choose **Create (paused)**.
5. Choose **Dry run** to read what it would do. Nothing happens.
6. Choose **Enable**. It acts in your name and cannot publish a page.

**Fire it now** is not a test: it really sends emails, even while paused.

## Check what a job did

1. Open **Runs** and choose a job.
2. Read its steps and any error.
3. Choose **Review its suggestions** to accept or reject what it proposed.

## When something stops you

- "the … provider is disabled" or "has spent its … budget this month": someone with [permission to change providers](permissions.md) can enable it or raise **Monthly budget (USD)** under **Providers**.
- "… is in use": before you delete an assistant, remove it from the pipelines the message names.
- "Over its … runs per hour: nothing ran": raise **Runs per hour, at most**, or wait.

## Next

- [Review what AI suggested](review.md)
- [Turn a brief into a page](create.md)
