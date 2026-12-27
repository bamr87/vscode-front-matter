# Content switches

> Turn the scheduled robots that write and publish on your sites on or off.

## What it is for

Some sites have robots that write, check or publish content on a schedule, without anyone opening the studio. They run on GitHub, where the site's files are kept. This page shows which robots may run, and lets you stop or start them. It opens only for people with the "manage sites" permission, which an [administrator grants](permissions.md).

## Stop or start a robot

1. Find the site's card, then the robot's row. **Workflow** names the robot.
2. Read **Effective**. It says whether the robot may run now: on, off or unknown. Point at it to see why.
3. Turn the switch. A window opens, and nothing has changed yet.
4. Check **Now**, **Will be** and **What happens**.
5. Enter a **Reason**. It is recorded with your name.
6. Choose the button that starts with "Apply". This changes the real setting on GitHub at once.
7. Wait for the log to finish, then choose **Done**.

**Cancel** closes the window and changes nothing.

A robot you turn on can write and publish on the public site at its next scheduled time. Turning it off does not undo what it already made.

To stop everything on one site, choose **All off** on its card. It opens the same window first.

## What the columns mean

- **Variable**: the name of the setting on GitHub.
- **Semantics**: what happens when nobody has set it. An opt-in robot stays off, and an opt-out robot runs.
- **Live**: what the setting says on GitHub now.
- **Map**: what the central list says it should be. The list is kept outside the studio, and this page only reads it.
- **Drift**: the setting and the central list disagree.
- **Hold**: the robot is locked in its own code. It stays idle whatever the switch says.

## Connect GitHub

Do this once. Until then the page is read-only, and what is live shows as unreadable.

1. Ask whoever manages your GitHub repositories for a fine-grained access token that can read and write "Variables" on each site's repository.
2. Under **Outlets and credential**, check that **Outlets** lists those repositories.
3. Paste the token under **Credential** and choose **Save**. It is stored encrypted and never shown again.

## When something stops you

- "Read-only: no GitHub credential": nobody has connected GitHub yet. See the steps above.
- "It decides what merges without a person: switch it on in the hub": you can turn this robot off here, but not on. Ask whoever keeps the central list.
- "The switches changed since this preview": someone else changed one. Choose **Preview again** and check it before you apply.
- **drift: record it in the hub map**: ask whoever keeps the central list to record your change. The robot already follows the new setting.
- "Nothing to write.": every switch you chose is already set that way, or cannot be changed here.

## Next

- [Manage a site's files and settings](sites.md)
- [See who can do what](permissions.md)
