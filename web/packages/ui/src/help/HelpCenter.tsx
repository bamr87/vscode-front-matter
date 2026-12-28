// Reading the guides: the list of them, a search over their sections, and one
// guide rendered with its links working — a link to another guide opens that
// guide here, never a page. The same component is the Help workspace (the
// studio's /help, the extension's Help tab) and the panel beside the work,
// which <HelpProvider> holds: not a modal, so a person follows the steps on
// the screen the guide is about while it stays open.
import {
  Anchor,
  Box,
  Button,
  CloseButton,
  Dialog,
  Group,
  NavLink,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

import { MarkdownView } from '../ai/shared';
import { useGo } from '../context';
import {
  AREA_OF,
  GUIDES,
  guideOf,
  isGuide,
  searchGuides,
  slugOf,
  type Guide,
  type GuideId,
} from './guides';
import { HelpContext, type HelpTarget } from './help';

const REFERENCE: readonly GuideId[] = [
  'account',
  'permissions',
  'setup',
  'troubleshooting',
  'glossary',
];
const LISTS: { title: string; guides: readonly Guide[] }[] = [
  { title: 'Start here', guides: [guideOf('getting-started')] },
  {
    title: 'Areas',
    guides: GUIDES.filter((g) => g.id !== 'getting-started' && !REFERENCE.includes(g.id)),
  },
  { title: 'Reference', guides: REFERENCE.map(guideOf) },
];

interface Props {
  at: HelpTarget;
  onOpen: (to: HelpTarget) => void;
}

export function HelpCenter({ at, onOpen }: Props) {
  const [query, setQuery] = useState('');
  const open = (to: HelpTarget) => {
    setQuery('');
    onOpen(to);
  };
  const hits = searchGuides(query);
  return (
    <Stack maw={760}>
      <TextInput
        aria-label="Search the guides"
        placeholder="Search the guides"
        value={query}
        onChange={(event) => setQuery(event.currentTarget.value)}
        rightSection={
          query ? (
            <CloseButton aria-label="Clear the search" size="sm" onClick={() => setQuery('')} />
          ) : null
        }
      />
      {query.trim() ? (
        <Stack gap={0} role="region" aria-label="Search results">
          {hits.map(({ guide, section }) => (
            <NavLink
              key={`${guide.id}#${section?.slug ?? ''}`}
              component="button"
              type="button"
              label={section?.title ?? guide.title}
              description={section ? guide.title : guide.summary}
              onClick={() => open({ guide: guide.id, section: section?.slug })}
            />
          ))}
          {hits.length === 0 ? (
            <Text c="dimmed">No guide mentions that. Try one word, such as “publish”.</Text>
          ) : null}
        </Stack>
      ) : at.guide ? (
        <GuideView key={at.guide} guide={guideOf(at.guide)} section={at.section} onOpen={open} />
      ) : (
        LISTS.map((list) => (
          <Stack key={list.title} gap={0}>
            <Title order={3} size="h5">
              {list.title}
            </Title>
            {list.guides.map((guide) => (
              <NavLink
                key={guide.id}
                component="button"
                type="button"
                label={guide.title}
                description={guide.summary}
                onClick={() => open({ guide: guide.id })}
              />
            ))}
          </Stack>
        ))
      )}
    </Stack>
  );
}

function GuideView({
  guide,
  section,
  onOpen,
}: {
  guide: Guide;
  section?: string;
  onOpen: (to: HelpTarget) => void;
}) {
  const go = useGo();
  const area = AREA_OF[guide.id];
  const top = useRef<HTMLHeadingElement>(null);
  const text = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heading = [...(text.current?.querySelectorAll('h2') ?? [])].find(
      (h) => slugOf(h.textContent ?? '') === section
    );
    if (heading) heading.scrollIntoView({ block: 'start' });
    else top.current?.scrollIntoView({ block: 'nearest' });
  }, [section, guide]);
  // `write.md#publish-a-page` opens that guide here. Held back in the capture phase, before the
  // editor's own link handling and before the extension's, which would hand it to the host to open.
  const follow = (event: MouseEvent) => {
    const href =
      event.target instanceof Element
        ? event.target.closest('a[href]')?.getAttribute('href')
        : null;
    const [, id, anchor] = /^([a-z-]+)\.md(?:#(.+))?$/.exec(href ?? '') ?? [];
    if (!isGuide(id)) return;
    event.preventDefault();
    event.stopPropagation();
    onOpen({ guide: id, section: anchor });
  };
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Anchor component="button" type="button" size="sm" onClick={() => onOpen({})}>
          All guides
        </Anchor>
        {area ? (
          <Button size="xs" variant="light" onClick={() => go(area)}>
            Open {guide.title}
          </Button>
        ) : null}
      </Group>
      <Title order={3} ref={top} className="zer0-guide-title">
        {guide.title}
      </Title>
      <Text c="dimmed">{guide.summary}</Text>
      <div ref={text} className="zer0-guide" onClickCapture={follow}>
        <MarkdownView markdown={guide.body} label={`${guide.title} guide`} />
      </div>
    </Stack>
  );
}

/** Holds the Help panel for everything inside it: `useHelp()` opens it, Escape in it or its button closes it. */
export function HelpProvider({ children }: { children: ReactNode }) {
  const [opened, setOpened] = useState(false);
  // Closing keeps the guide on screen while the panel fades.
  const [at, setAt] = useState<HelpTarget>({});
  const panel = useRef<HTMLHeadingElement>(null);
  const opener = useRef<Element | null>(null);
  const open = (to: HelpTarget) => {
    if (!opened) opener.current = document.activeElement;
    setAt(to);
    setOpened(true);
  };
  const close = () => {
    setOpened(false);
    if (opener.current instanceof HTMLElement) opener.current.focus();
  };
  // Each guide opened takes the focus to the panel: the link that led there is gone, and Escape must still close it.
  useEffect(() => {
    if (opened) panel.current?.focus();
  }, [opened, at]);
  return (
    <HelpContext value={open}>
      <div className={opened ? 'zer0-beside-help' : undefined}>{children}</div>
      <Dialog
        opened={opened}
        position={{ top: 64, right: 12 }}
        size={440}
        p={0}
        shadow="xl"
        role="complementary"
        aria-label="Help"
        onKeyDown={(event) => {
          if (event.key === 'Escape') close();
        }}
      >
        <Group justify="space-between" p="sm">
          <Title order={2} size="h4" ref={panel} tabIndex={-1}>
            Help
          </Title>
          <CloseButton aria-label="Close help" onClick={close} />
        </Group>
        <Box key={at.guide} px="sm" pb="sm" className="zer0-help">
          <HelpCenter at={at} onOpen={open} />
        </Box>
      </Dialog>
    </HelpContext>
  );
}
