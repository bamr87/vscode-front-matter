# Sites

> Connect your sites, move pages between the studio and each site's files, and check for problems.

## What it is for

Each site's pages are files in a folder on the server. The studio keeps its own copy, so you can edit and review them. This area moves changes between the two, which is the step between live in the studio and live on the public site. Changing anything here needs the "manage sites" permission, which an [administrator grants](permissions.md).

## What each action changes

- **Sync** reads the files into the studio. It changes pages and never files. When someone edited a file by hand, its page is updated and goes live in the studio at once, unless the file is a draft or has a future date. If a file is gone, its page stays.
- **Write back** writes live pages into the files. It changes files and never pages. It never overwrites a file changed by hand since the last sync. An unpublished page's file is marked so the site leaves it out. A deleted page's file is removed.
- **Run the doctor** reads the files and lists problems. It changes nothing.

None of these updates the public site by itself. That happens when whoever runs the site publishes the changed files.

## Bring your changes to a site's files

1. Open the site and choose **Sync**, so the studio has any change made by hand.
2. Wait for the job to finish and check its log for conflicts.
3. Leave **Write back drafts too** off.
4. Choose **Write back**.
5. Ask whoever runs the site to publish the files.

Take care with **Write back drafts too**. The site leaves new drafts out. But for a page that is already live, it writes your unpublished edits, and they become public the next time the site is built.

## Check a site for problems

1. Open the site and choose **Run the doctor**.
2. Open **Findings**.
3. Start with **Errors**, then **Warnings**. **What it found** says what is wrong.

## Add a site

1. Under **Register a site**, pick **A known checkout**. A checkout is the site's folder on the server.
2. Keep or change the **Key**, a short name for the site.
3. Choose **Register and sync**. Its pages are read in at once, and its files stay as they are.

## Set a site's voice

1. Open **Settings** and describe under **Brand voice** how the site writes.
2. Add the phrases it must never use. Suggestions and posts for this site that contain them are refused.
3. Choose **Save settings**.
4. Open **Voice** to see who reads what, and use **Test a text** to try a paragraph. No AI model is asked.

The search, analytics, budget, design and menu settings are only stored for now. The AI budget here does not limit spending.

## When something stops you

- "a sync job is already running for this site": wait for it, or choose **Cancel** in its log.
- "changed on disk since the platform last read or wrote it; sync the site first": someone edited the file. Choose **Sync**, then **Write back**.
- "changed in Wagtail since the last import": the page and its file both changed, so neither was touched. Ask whoever looks after the files to help you combine the two.
- "The platform does not manage this site": register its folder first, or ask someone who can.

## Next

- [Edit and publish pages](write.md)
- [Turn scheduled robots on or off](switches.md)
