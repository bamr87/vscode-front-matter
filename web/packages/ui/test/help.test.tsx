// The user guides and what shows them. The guides are held to the studio they
// describe: every bold string is on a screen, every link leads somewhere, every
// workspace has a guide and every term a tooltip names is in the glossary — so a
// renamed button fails here rather than misleading a reader. Then the Help
// panel, the tooltips and the message for a missing permission.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AreaIntro,
  Failure,
  guideAt,
  guideOf,
  GUIDES,
  HelpProvider,
  HelpTip,
  HelpWorkspace,
  WORKSPACES,
} from '@zer0/ui';
import { describe, expect, it, vi } from 'vitest';

import { ApiError } from '../src/call';
import { meaningOf, searchGuides, slugOf } from '../src/help/guides';
import { fakePlatform, renderUi } from '../../../test/harness';

const WEB = join(import.meta.dirname, '../../..');
const files = (dir: string): string[] =>
  readdirSync(join(WEB, dir), { recursive: true, encoding: 'utf8' }).flatMap((name) =>
    /\.tsx?$/.test(name) ? [readFileSync(join(WEB, dir, name), 'utf8')] : []
  );
// The studio's words, less this feature's own code; JSX wraps long text and escapes quotes.
const SCREENS = [...files('packages/ui/src'), ...files('studio/src')]
  .join('\n')
  .replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ');

describe('the guides', () => {
  it.each(GUIDES.map((guide) => [guide.id, guide] as const))(
    '%s has a title, a one-line summary and sections',
    (_, guide) => {
      expect(guide.title).not.toBe('');
      expect(guide.summary).not.toBe('');
      expect(guide.summary.length).toBeLessThanOrEqual(110);
      expect(guide.sections.length).toBeGreaterThan(1);
      expect(guide.body).not.toMatch(/^(#|###+) /m);
      expect(new Set(guide.sections.map((s) => s.slug)).size).toBe(guide.sections.length);
    }
  );

  it.each(GUIDES.map((guide) => [guide.id, guide] as const))(
    '%s names only what is on a screen, and links to what exists',
    (_, guide) => {
      const bold = [...guide.body.matchAll(/\*\*(.+?)\*\*/g)].map((m) => m[1] ?? '');
      expect(bold.filter((words) => !SCREENS.includes(words))).toEqual([]);
      const links = [...guide.body.matchAll(/\]\(([^)]+)\)/g)].map((m) => m[1] ?? '');
      const lost = links.filter((href) => {
        const [file = '', anchor] = href.split('#');
        const target = GUIDES.find((g) => `${g.id}.md` === file);
        return !target || (anchor !== undefined && !target.sections.some((s) => s.slug === anchor));
      });
      expect(lost).toEqual([]);
    }
  );

  it('has one for every workspace, and every guide file is bundled and in the index', () => {
    for (const workspace of WORKSPACES) expect(guideOf(guideAt(workspace)).summary).not.toBe('');
    const written = readdirSync(join(WEB, 'packages/ui/guides')).filter(
      (name) => name !== 'README.md'
    );
    expect(GUIDES.map((g) => `${g.id}.md`).sort()).toEqual(written.sort());
    const index = readFileSync(join(WEB, 'packages/ui/guides/README.md'), 'utf8');
    for (const name of written) expect(index).toContain(`(${name})`);
  });

  it('defines every term a "?" explains, short enough for a tooltip', () => {
    const used = [
      ...SCREENS.matchAll(/<(?:HelpTip|Term) term="([^"]+)"/g),
      ...SCREENS.matchAll(/<Term>([^<{]+)<\/Term>/g),
    ].map((m) => (m[1] ?? '').trim());
    expect(used.length).toBeGreaterThan(8);
    expect(used.filter((term) => meaningOf(term) === '')).toEqual([]);
    for (const { title } of guideOf('glossary').sections)
      expect(meaningOf(title).length, title).toBeLessThanOrEqual(160);
  });

  it('is searched by every word, a heading first', () => {
    expect(searchGuides('schedule a page')[0]?.section?.title).toBe('Schedule a page');
    expect(searchGuides('embargo').map((hit) => hit.guide.id)).toContain('newsroom');
    expect(searchGuides('zzz')).toEqual([]);
    expect(slugOf('This page changed while you were editing')).toBe(
      'this-page-changed-while-you-were-editing'
    );
  });
});

describe('help on the screen', () => {
  const { api } = fakePlatform({});

  it('opens an area’s guide beside the work, follows its links, and gives the focus back', async () => {
    renderUi(
      <HelpProvider>
        <AreaIntro guide="write" />
      </HelpProvider>,
      { api }
    );
    expect(screen.getByText(new RegExp(guideOf('write').summary))).toBeInTheDocument();
    const how = screen.getByRole('button', { name: 'How this works' });
    await userEvent.click(how);
    const panel = await screen.findByRole('complementary', { name: 'Help' });
    expect(within(panel).getByRole('heading', { name: 'Help' })).toHaveFocus();
    expect(within(panel).getByRole('heading', { name: 'Publish a page' })).toBeInTheDocument();

    await userEvent.click(within(panel).getByText('Review what an assistant suggested'));
    expect(
      await within(panel).findByRole('heading', { name: 'Decide on a suggestion' })
    ).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole('button', { name: 'All guides' }));
    expect(within(panel).getByRole('button', { name: /^Getting started/ })).toBeInTheDocument();

    await userEvent.type(within(panel).getByLabelText('Search the guides'), 'newsletter');
    await userEvent.click(within(panel).getByRole('button', { name: /^Send a newsletter/ }));
    expect(await within(panel).findByRole('heading', { name: 'Newsroom' })).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('complementary', { name: 'Help' })).toBeNull());
    expect(how).toHaveFocus();
  });

  it('explains a term where it stands, for the keyboard too, and leads to its glossary entry', async () => {
    const go = vi.fn();
    renderUi(<HelpTip term="Embargo" />, { api, go });
    await userEvent.tab();
    expect(await screen.findByRole('tooltip')).toHaveTextContent(meaningOf('Embargo'));
    await userEvent.click(screen.getByRole('button', { name: 'What “Embargo” means' }));
    expect(go).toHaveBeenCalledWith({ to: 'help', guide: 'glossary' }); // no panel here: the Help workspace
  });

  it('goes from a guide to the area it explains', async () => {
    const go = vi.fn();
    renderUi(<HelpWorkspace at={{ to: 'help', guide: 'aieo' }} />, { api, go });
    await userEvent.click(await screen.findByRole('button', { name: 'Open AIEO' }));
    expect(go).toHaveBeenCalledWith({ to: 'aieo' });
  });

  it('says who can grant a missing permission, and keeps red for faults', () => {
    const { unmount } = renderUi(
      <Failure error={new ApiError(403, 'permission.denied', 'this needs the right to publish')} />,
      { api }
    );
    expect(screen.getByText('You do not have access to this')).toBeInTheDocument();
    expect(screen.getByText('this needs the right to publish')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Who can give you access' })).toBeInTheDocument();
    unmount();
    renderUi(<Failure error={new ApiError(500, 'server.error', 'internal error')} />, { api });
    expect(screen.getByText('internal error')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Who can give you access' })).toBeNull();
  });
});
