# Set up the platform

> Start the platform, sign in for the first time, then connect a site, an AI service and a channel.

## What it is for

This guide is for the person who runs the platform. You need Docker and a copy of the project. Type every command in the project's top folder. The platform answers only on this computer.

## Start it

1. Copy the settings file: `cp .env.example .env`
2. In `.env`, change `CONTENT_SECRET_KEY` and `POSTGRES_PASSWORD` to long random letters and digits. Do it now: changing the first one later loses every saved credential.
3. Start everything: `docker compose --profile content up -d --wait`
4. Check that every part is running: `docker compose --profile content ps`

The first start takes a while. Whenever you change `.env`, run step 3 again.

## Make the first administrator

1. Create the account, with an email address: `docker compose --profile content exec content python manage.py createsuperuser`
2. Confirm its address, with your username in place of `NAME`: `docker compose --profile content exec content python manage.py shell -c "u = User.objects.get(username='NAME'); EmailAddress.objects.update_or_create(user=u, email=u.email, defaults={'verified': True, 'primary': True})"`
3. Open `http://localhost:8000/studio/` and sign in.
4. Give other people their [access](permissions.md).

Without step 2 the studio asks for a code by email, and this setup cannot send email.

## Add a site

The platform sees only the folder named by `SITES_DIR` in `.env`. Unless you change it, that is the project itself.

1. Put the site's folder inside that folder, one or two levels down. It needs a `_config.yml` file.
2. In [Sites](sites.md), find **Register a site** and pick the folder under **A known checkout**. If you type a path instead, start it with `/sites/`.
3. Choose **Register and sync**. Its pages appear in [Write](write.md) when the job ends.

## Connect an AI service

A new platform spends nothing on AI. Its built-in agents replay recorded answers, and stop with "no recording at" when asked for anything new. Assistants have no recordings, so they need a service first.

1. For the built-in agents, set `LLM_BACKEND=anthropic` and `ANTHROPIC_API_KEY` in `.env`, then run the start command again.
2. For assistants, pipelines and conversations, open AI in the studio, then **Providers**, and choose **Configure** beside Anthropic.
3. Set a **Monthly budget (USD)**, then choose **Save**. The key from `.env` is used unless you enter a **Credential**.
4. Choose **Test**, then **Make default**.

From now on AI work costs money. The monthly budget does not cover the built-in agents: each of their jobs has its own limit.

## Connect a channel

This example is LinkedIn. You need an app of your own from LinkedIn's developer site.

1. In that app, add this redirect address: `http://localhost:8000/api/v2/distribution/oauth/linkedin/`
2. In `.env`, set `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` and `ZER0_LINKEDIN_PUBLISH=1`, then run the start command again.
3. In the studio, [create the channel](distribution.md#set-up-a-channel) and connect it.
4. Switch on **Armed**. Posts still wait for a person's approval.

X works the same way with its own settings. WordPress and GitHub need only their `PUBLISH` setting in `.env` and a password or token pasted into the channel. This setup cannot send email newsletters.

## When something stops you

- A part is not running: read its messages, for example `docker compose --profile content logs worker`
- Jobs stay queued: `worker` is down. Scheduled pages also need `beat`.
- "is outside this repository and SITES_DIR": the path you typed does not start with `/sites/`.
- "has no _config.yml": pick the folder that holds that file.

## Next

- [Who can do what](permissions.md)
- [When something goes wrong](troubleshooting.md)
