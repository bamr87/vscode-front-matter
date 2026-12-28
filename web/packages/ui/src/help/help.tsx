// Asking for help, from anywhere in a workspace. `useHelp()` opens a guide:
// in the panel beside the work where the host has one (<HelpProvider>, the
// studio and the extension's dashboard), else by going to the Help workspace
// (the extension's narrow page view). What uses it lives here too — the line
// under an area's title, the "?" beside a term, the reason on a button, what
// a form still needs and the message a person without a permission reads.
import {
  ActionIcon,
  Alert,
  Anchor,
  Box,
  Group,
  Text,
  Tooltip,
  type AlertProps,
} from '@mantine/core';
import { createContext, use, type ReactNode } from 'react';

import { ApiError, errorText } from '../call';
import { useGo } from '../context';
import { guideOf, meaningOf, slugOf, type GuideId } from './guides';

export interface HelpTarget {
  /** The guide; none is the list of guides. */
  guide?: GuideId;
  /** A section of it, by its anchor. */
  section?: string;
}

export const HelpContext = createContext<((to: HelpTarget) => void) | null>(null);

/** Opens a guide, at a section of it if one is named. */
export function useHelp(): (to: HelpTarget) => void {
  const open = use(HelpContext);
  const go = useGo();
  return open ?? (({ guide }) => go({ to: 'help', guide }));
}

/** A link that opens a guide. */
export function GuideLink({
  guide,
  section,
  children = 'How this works',
}: HelpTarget & { children?: ReactNode }) {
  const help = useHelp();
  return (
    <Anchor component="button" type="button" size="sm" onClick={() => help({ guide, section })}>
      {children}
    </Anchor>
  );
}

/** Under an area's title: what it is for, in its guide's own sentence, and the way to the guide. */
export function AreaIntro({ guide }: { guide: GuideId }) {
  return (
    <Text size="sm" c="dimmed">
      {guideOf(guide).summary} <GuideLink guide={guide} />
    </Text>
  );
}

const TIP = {
  multiline: true,
  w: 280,
  withArrow: true,
  events: { hover: true, focus: true, touch: true },
} as const;

/** A "?" beside a term: what it means on hover, focus or touch, its glossary entry on click. */
export function HelpTip({ term }: { term: string }) {
  const help = useHelp();
  return (
    <Tooltip label={meaningOf(term)} {...TIP}>
      <ActionIcon
        variant="default"
        radius="xl"
        size="xs"
        aria-label={`What “${term}” means`}
        onClick={() => help({ guide: 'glossary', section: slugOf(term) })}
      >
        ?
      </ActionIcon>
    </Tooltip>
  );
}

/** A heading or a column title with the "?" for it; `term` is needed when the words on screen are not the glossary's. */
export function Term({
  children,
  term = String(children),
}: {
  children: ReactNode;
  term?: string;
}) {
  return (
    <Group gap={6} wrap="nowrap" display="inline-flex">
      {children}
      <HelpTip term={term} />
    </Group>
  );
}

/** What a control does, or why it is held back, on hover or focus; the wrapper answers for a disabled control, which cannot. */
export function Explain({ what, children }: { what: string; children: ReactNode }) {
  return (
    <Tooltip label={what} {...TIP} events={{ ...TIP.events, touch: false }}>
      <Box component="span" display="inline-flex">
        {children}
      </Box>
    </Tooltip>
  );
}

/** Beside a form's button: what is missing before it can be used, in words; nothing once all of it is there. */
export function Needs({ all }: { all: (string | false)[] }) {
  const missing = all.filter(Boolean);
  return missing.length ? (
    <Text size="sm" c="dimmed">
      Still needed: {missing.join(', ')}.
    </Text>
  ) : null;
}

/** Why a request failed. A missing permission is not a fault: it says who can grant one instead of alarming. */
export function Failure({
  error,
  ...props
}: { error: unknown } & Pick<AlertProps, 'mt' | 'mb' | 'title'>) {
  if (!(error instanceof ApiError && error.status === 403)) {
    return (
      <Alert color="red" {...props}>
        {errorText(error)}
      </Alert>
    );
  }
  return (
    <Alert color="gray" title="You do not have access to this" {...props}>
      <Text size="sm">{errorText(error)}</Text>
      <GuideLink guide="permissions">Who can give you access</GuideLink>
    </Alert>
  );
}
