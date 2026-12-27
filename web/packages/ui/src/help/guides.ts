// The user guides (web/packages/ui/guides/*.md) as data: one source, read on
// GitHub as Markdown and in the studio and the extension as the Help panel,
// the line under each area's title and the tooltips. A guide's title is its
// `# ` heading, its summary the `> ` line under it, and the glossary's terms
// are its `## ` sections, whose first paragraph is what a tooltip says. The
// imports are explicit because two bundlers read them: Vite (the studio, the
// tests) and esbuild (the extension), which has no import.meta.glob.
import account from '../../guides/account.md?raw';
import ai from '../../guides/ai.md?raw';
import aieo from '../../guides/aieo.md?raw';
import books from '../../guides/books.md?raw';
import create from '../../guides/create.md?raw';
import distribution from '../../guides/distribution.md?raw';
import gettingStarted from '../../guides/getting-started.md?raw';
import glossary from '../../guides/glossary.md?raw';
import ideas from '../../guides/ideas.md?raw';
import newsroom from '../../guides/newsroom.md?raw';
import outbox from '../../guides/outbox.md?raw';
import permissions from '../../guides/permissions.md?raw';
import reputation from '../../guides/reputation.md?raw';
import research from '../../guides/research.md?raw';
import review from '../../guides/review.md?raw';
import setup from '../../guides/setup.md?raw';
import sites from '../../guides/sites.md?raw';
import switches from '../../guides/switches.md?raw';
import troubleshooting from '../../guides/troubleshooting.md?raw';
import write from '../../guides/write.md?raw';
import type { Destination } from '../context';

const SOURCES = {
  'getting-started': gettingStarted,
  ideas,
  research,
  newsroom,
  create,
  write,
  books,
  review,
  distribution,
  reputation,
  sites,
  aieo,
  switches,
  ai,
  outbox,
  account,
  permissions,
  setup,
  troubleshooting,
  glossary,
};

export type GuideId = keyof typeof SOURCES;

export interface Section {
  /** The heading's anchor, as GitHub makes it: `write.md#publish-a-page`. */
  slug: string;
  title: string;
  text: string;
}

export interface Guide {
  id: GuideId;
  title: string;
  summary: string;
  /** The Markdown under the title and the summary. */
  body: string;
  sections: Section[];
}

export const slugOf = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .trim()
    .replace(/\s/g, '-');

function parse(id: GuideId, source: string): Guide {
  const lines = source.split('\n');
  const title =
    lines
      .find((line) => line.startsWith('# '))
      ?.slice(2)
      .trim() ?? id;
  const quoted = lines.findIndex((line) => line.startsWith('> '));
  const body = lines
    .slice(quoted + 1)
    .join('\n')
    .trim();
  const sections = body
    .split(/^## /m)
    .slice(1)
    .map((part) => {
      const [heading = '', ...rest] = part.split('\n');
      return { slug: slugOf(heading), title: heading.trim(), text: rest.join('\n').trim() };
    });
  return { id, title, summary: lines[quoted]?.slice(2).trim() ?? '', body, sections };
}

/** Every guide, in the order the Help panel lists them. */
export const GUIDES: readonly Guide[] = (Object.entries(SOURCES) as [GuideId, string][]).map(
  ([id, source]) => parse(id, source)
);

const BY_ID = new Map(GUIDES.map((guide) => [guide.id, guide]));

export const isGuide = (id: string | undefined): id is GuideId =>
  id !== undefined && Object.hasOwn(SOURCES, id);

export function guideOf(id: GuideId): Guide {
  const guide = BY_ID.get(id);
  if (!guide) throw new Error(`no guide ${id}`);
  return guide;
}

/** What a glossary term means, in the sentence its tooltip shows; empty for a term the glossary lacks. */
export function meaningOf(term: string): string {
  const section = guideOf('glossary').sections.find((s) => s.slug === slugOf(term));
  return section?.text.split('\n\n')[0] ?? '';
}

/** Where the area a guide explains is, for the guides that explain one. */
export const AREA_OF: Partial<Record<GuideId, Destination>> = {
  ideas: { to: 'ideas' },
  research: { to: 'research' },
  newsroom: { to: 'newsroom' },
  create: { to: 'create' },
  write: { to: 'pages' },
  books: { to: 'books' },
  review: { to: 'review' },
  distribution: { to: 'distribution' },
  reputation: { to: 'reputation' },
  sites: { to: 'sites' },
  aieo: { to: 'aieo' },
  switches: { to: 'switches' },
  ai: { to: 'ai' },
  outbox: { to: 'outbox' },
  account: { to: 'account' },
};

export interface Hit {
  guide: Guide;
  section?: Section;
}

/** The guides and sections whose text holds every word of `query`; a match in a heading comes first. */
export function searchGuides(query: string): Hit[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const has = (text: string) => words.every((word) => text.toLowerCase().includes(word));
  const named: Hit[] = [];
  const mentioned: Hit[] = [];
  for (const guide of GUIDES) {
    if (has(`${guide.title} ${guide.summary}`)) named.push({ guide });
    for (const section of guide.sections) {
      if (has(section.title)) named.push({ guide, section });
      else if (has(`${section.title} ${section.text}`)) mentioned.push({ guide, section });
    }
  }
  return [...named, ...mentioned].slice(0, 12);
}
