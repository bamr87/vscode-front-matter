# When something goes wrong

> Find the message you see, what it means, and what to do about it.

## What it is for

Look for the words on your screen. A refused action changes nothing. When you ask for help, copy the exact message.

## You do not have access to this

Your account lacks a permission. Find the one to ask for in [Who can do what](permissions.md). If a tool shows "this token may only read", make a new token without **Read only** in [Your account](account.md#connect-another-tool).

## This page is locked

**Locked** says who or what holds the page.

- A person: ask them to unlock it.
- A newsroom step: the desk has to approve it or send it back.
- A planned publication: choose **Cancel schedule**, edit, then schedule it again.

## This page changed while you were editing

Someone saved a newer version. Your edits are not saved, and the studio refuses to save them over it. "has a newer revision" means the same.

1. Copy the text you want to keep into another document.
2. Choose **Discard and load latest**.
3. Add your changes again and save.

## A message names a field

"validation failed" is followed by the field and the reason, such as a missing title. Fix that field and save again.

## A scheduled page did not go live

Pages go live within a minute or so of their time.

1. Open the page and read the time after "Goes live".
2. If it has passed, choose **Cancel schedule**, then **Publish**.
3. Tell whoever runs the platform: the part that does scheduled work is probably not running.

## A run or job never finishes

If "Waiting for the first step…" stays for more than a few minutes, nothing has picked up the work. Tell whoever runs the platform to [check the worker](setup.md#when-something-stops-you). After about an hour a lost run is marked failed, and you can start it again.

## A run failed or was refused

Open it to read the reason.

- "no recording at": no AI service is connected, so the platform only replays old answers. See [Connect an AI service](setup.md#connect-an-ai-service).
- "stopped after max_steps" or "spent" and an amount: the job was too big. Ask for less at once.
- "provider is disabled": an administrator switched that AI service off.

## The AI budget is spent

"budget this month" means the AI service reached its limit. New runs are refused until next month, or until an administrator raises **Monthly budget (USD)**. Writing and publishing by hand still work.

## Too many requests

"Request was throttled" means too many actions in a short time. Wait for the seconds shown.

## Something else is already running

"is already running for this site" or "it is being sent now" means an earlier action is still going. Wait for it to finish.

## A post or a reply did not go out

Open it and read **Before it can go**. Then see [Distribution](distribution.md#when-something-stops-you) or [Reputation](reputation.md#when-something-stops-you).

## Nothing is there

"There is nothing at this address." means the link is old or wrong. If a page is missing from a list, choose **All sites** in the site picker at the top. If it is still missing, you may not have access to it.

## The studio says "internal error"

This is a fault in the platform. Reload and try once more. If it returns, tell whoever runs the platform what you did and when.

## Next

- [Get started](getting-started.md)
- [What the words mean](glossary.md)
