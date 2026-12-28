# Outbox

> For teams who run a chain of AI agents: follow their messages and test their fact-checking.

## What it is for

Most people never need this area: writing, review and publishing all work without it. It is for teams whose AI agents pass work to each other. It shows the messages between them and tests how they decide what is true. Nothing here edits, approves or publishes a page, and your social posts are in [Distribution](distribution.md).

## What each tab does

- **Belt**: a permanent record of messages between agents. Each agent has a place on the belt, called a station, such as planner, drafter or editor. A message is called a handoff.
- **Trials**: practice races. Two built-in checkers answer a question while the facts change, and you see which one ends up right. No AI model is asked, and no page is involved.
- **Claim desk**: checks the claims in one draft against what its sources said over time. It gives advice only.

## Follow a piece of work

1. Open **Belt**.
2. Narrow the list with **Kind** or **Station**.
3. Choose a message to see what it says.
4. Read **Its piece of work** for every message about the same job, in order.

## Send a message to a station

1. On **Belt**, choose **Send a handoff**. To reply to a message, open it and choose **Answer it** instead.
2. Choose **Idea** or **Signal**. **Approval** is only for replies.
3. Under **To**, pick the stations.
4. Enter a **Subject**, and a **Payload** in the format shown.
5. Choose **Send**. You cannot edit or take back a message.

An approval here is only a message. To approve a real change, use [Review](review.md).

Messages are delivered about once a minute. **Deliver now** does it at once.

## Check a draft's claims

For everyday fact-checking, use [Research](research.md): it reads the sources for you. Here you enter the claims and what each source said by hand, as structured data.

1. Open **Claim desk**. The form is filled with an example. Replace all of it.
2. Enter a **Title** and the **Author**.
3. Fill in **Claims** and **Source timeline**, keeping the format of the example.
4. Choose **Check claims**.
5. Compare **The draft says** with **The sources support**, and read the **Verdict** for each claim.
6. When you learn the real answers, open the check again, enter them and choose **Resolve**.

Resolved checks feed **Calibration**, which shows how well each checker's and author's confidence matched the truth. 0 is perfect, and 0.25 is no better than a coin flip.

## What the statuses mean

- **Waiting**: messages not delivered yet.
- **Delivered**: messages on the permanent record.
- **Dead letters**: messages refused at delivery, with the reason under **Why**.
- `pass`: the sources support the claim.
- `block`: they do not, or they are out of date or unsure. Check the claim yourself.

## When something stops you

- "this needs a permission of the outbox desk you do not hold": an administrator can [give you access](permissions.md). If you do not run agents, you do not need it.
- A greyed-out button: you may look but not act. Sending, delivering, trials and claim checks each need their own permission.
- "a check is resolved after it has run": wait for the check to finish.
- "the truth names every claim of the check, and only those": enter an answer for every claim.

## Next

- [Check a draft against its sources](research.md)
- [Set up assistants and automations](ai.md)
