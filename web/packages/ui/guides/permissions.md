# Who can do what

> See what access each kind of work needs, and how an administrator gives it to you.

## What it is for

If a button is missing, or you read **You do not have access to this**, your account lacks a permission. This guide names the one to ask for, then shows an administrator how to grant it.

Access comes from groups. Two are ready made: Editors write and change pages, and Moderators also publish them. Everything else is an extra permission. An administrator can do everything.

## What each area needs

- [Write](write.md), [Create](create.md) and [Books](books.md): Editors to write, Moderators to publish, schedule or unpublish.
- [Review](review.md): the right to edit the page a suggestion is about.
- [Ideas](ideas.md) and [Research](research.md): nothing extra. You see your own work and what others share with you.
- [Newsroom](newsroom.md): your role on a desk decides which steps you can take. There is no screen for setting up desks yet, so ask whoever runs the platform.
- [AI](ai.md): you change the assistants you made. Connecting an AI service needs `Can change provider config`.
- [Sites](sites.md) and [Content switches](switches.md): `Can sync, write back and check a site, and change its settings`.
- [AIEO](aieo.md): audits need nothing extra. Data sources need `Can change connector`, and patterns `Can change pattern`.
- [Distribution](distribution.md): anyone who can edit a page can draft a post. Approving and sending needs the right to publish that page. Channels need `Can change channel`.
- [Reputation](reputation.md): anyone who edits the site can draft a reply. Approving and posting needs `Approve and post replies to reviews`. Managing a business profile needs `Can change profile`.
- [Outbox](outbox.md): reading needs `Can read the outbox belt`. Sending, trials and claim checks each have their own.

## Let someone write or publish

For administrators.

1. Open `/admin/` at the studio's address, for example `http://localhost:8000/admin/`.
2. In the menu, open Settings, then Users.
3. Choose the person, or add them.
4. On the Roles tab, tick Editors, Moderators or both.
5. Save. They see the change when they reload the studio.

Both groups cover every site. For one site only, make a group under Settings, then Groups, and pick that site's home page under Page permissions.

## Give someone an extra permission

The extra permissions above are not listed at `/admin/`. They are in a second admin screen.

1. Open `/django-admin/` at the studio's address.
2. Open Groups and add one named after the job, such as Social team.
3. Find each permission by the name above, add it to the group and save.
4. Go back, open Users and choose the person.
5. Under Groups, add the new group and save.

Only an administrator should have Superuser status: it skips every check. Staff status opens this second admin screen and lets the person see everyone's private ideas, research and assistants.

## See a working example

The demo's `editor` account is in Editors and Moderators and also holds the Sites permission. It can write, publish, schedule, sync a site and change its settings. It cannot connect a social account, post a reply to a review or change the AI service.

## When something stops you

- You have the permission but the site is missing: you also need access to its pages. The studio hides what you may not open.
- You have the permission and a post still does not go out: see [Distribution](distribution.md#when-something-stops-you).

## Next

- [When something goes wrong](troubleshooting.md)
- [Set up the platform](setup.md)
