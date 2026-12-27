# The user guides

What the studio does and how to do it, written for the people who use it. This folder is the one source: GitHub shows these files, and the studio and the VS Code extension bundle them (`../src/help/guides.ts`) as the **Help** panel, the line under each area's title and the tooltips.

- Start here: [Getting started](getting-started.md)
- Plan: [Ideas](ideas.md), [Research](research.md), [Newsroom](newsroom.md)
- Make: [Create](create.md), [Write](write.md), [Books](books.md)
- Publish: [Review](review.md), [Distribution](distribution.md), [Reputation](reputation.md)
- Run: [Sites](sites.md), [AIEO](aieo.md), [Content switches](switches.md), [AI](ai.md), [Outbox](outbox.md)
- Reference: [Your account](account.md), [Who can do what](permissions.md), [Set up the platform](setup.md), [When something goes wrong](troubleshooting.md), [Glossary](glossary.md)

## Changing a guide

`../test/help.test.tsx` holds a guide to the screen it describes, so change both in one pull request.

- The first line is the title, then one `>` line of at most 110 characters: it is shown under the area's title.
- **Bold** means "these exact words are on the screen". The test looks each one up in the studio's source.
- Use headings of the second level only, numbered steps for a task, and links to other guides as `write.md#publish-a-page`.
- Write for a person doing content work: no code names, milestones or issue numbers.
- A glossary entry's first paragraph is a tooltip: at most 160 characters.
- A new guide is added to `SOURCES` in `../src/help/guides.ts` and to the list above.
