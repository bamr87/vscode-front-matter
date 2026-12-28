// Home: where work is waiting, in the order content moves — ideas, briefs,
// suggestions, drafts, what is scheduled, posts to approve — each count a step
// away from the list it counts; then the latest agent runs, the pages edited
// most recently and the AI providers' status. A count the person may not read
// is left out rather than shown as an error.
import { Anchor, Button, Card, Group, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import type { PageStatus } from '@zer0/api';

import { ProviderStatus } from './ai/Providers';
import { call } from './call';
import { useApi, useGo, type Destination } from './context';
import { RunStatus, shortId } from './RunTimeline';
import { StatusBadge } from './StatusBadge';

/** One page of ideas is counted: the list has no total, so more than this reads "50+". */
const IDEAS = 50;

export function Overview({ siteId }: { siteId?: number }) {
  const api = useApi();
  const go = useGo();
  const recentQuery = { site: siteId, ordering: '-latest_revision_created_at', page_size: 6 };
  const runs = useQuery({
    queryKey: ['runs'],
    queryFn: () => call(api.GET('/api/v2/agent-runs/')),
  });
  const recent = useQuery({
    queryKey: ['pages', recentQuery],
    queryFn: () => call(api.GET('/api/v2/content/pages/', { params: { query: recentQuery } })),
  });

  return (
    <Stack>
      <Title order={3}>Where work is waiting</Title>
      <Waiting siteId={siteId} />
      <SimpleGrid type="container" cols={{ base: 1, '700px': 3 }}>
        <Card withBorder>
          <Title order={4} mb="sm">
            Recently edited
          </Title>
          <Stack gap={6}>
            {(recent.data?.results ?? []).map((p) => (
              <Group key={p.id} justify="space-between" wrap="nowrap">
                <Anchor
                  component="button"
                  type="button"
                  onClick={() => go({ to: 'page', id: p.id })}
                  truncate
                >
                  {p.title}
                </Anchor>
                <StatusBadge status={p.status} />
              </Group>
            ))}
            {recent.data?.results.length === 0 ? (
              <>
                <Text c="dimmed">No pages yet.</Text>
                <Button variant="light" onClick={() => go({ to: 'create' })}>
                  Create the first page
                </Button>
              </>
            ) : null}
          </Stack>
        </Card>
        <Card withBorder>
          <Title order={4} mb="sm">
            Recent AI runs
          </Title>
          <Stack gap={6}>
            {(runs.data?.results ?? []).slice(0, 6).map((r) => (
              <Group key={r.id} justify="space-between">
                <Anchor
                  component="button"
                  type="button"
                  title={r.id}
                  onClick={() => go({ to: 'run', id: r.id })}
                >
                  {r.agent} · {shortId(r.id)}
                </Anchor>
                <RunStatus status={r.status} />
              </Group>
            ))}
            {runs.data?.results.length === 0 ? (
              <Text c="dimmed">No runs yet. A run appears each time you ask AI for something.</Text>
            ) : null}
          </Stack>
        </Card>
        <ProviderStatus />
      </SimpleGrid>
    </Stack>
  );
}

function Waiting({ siteId: site }: { siteId?: number }) {
  const api = useApi();
  const one = { site, page_size: 1 };
  const ideas = useQuery({
    queryKey: ['ideas', 'waiting', site],
    queryFn: () =>
      call(
        api.GET('/api/v2/ideas/', { params: { query: { site, status: 'new', page_size: IDEAS } } })
      ),
  });
  const briefs = useQuery({
    queryKey: ['ai', 'briefs', 'waiting', site],
    queryFn: () =>
      call(api.GET('/api/v2/ai/briefs/', { params: { query: { ...one, status: 'ready' } } })),
  });
  const inbox = useQuery({
    queryKey: ['inbox', one],
    queryFn: () => call(api.GET('/api/v2/review/suggestions/', { params: { query: one } })),
  });
  const drafts = usePages(site, 'draft');
  const changed = usePages(site, 'changed');
  const scheduled = usePages(site, 'scheduled');
  const posts = useQuery({
    queryKey: ['distribution', 'waiting', site],
    queryFn: () =>
      call(
        api.GET('/api/v2/distribution/posts/', { params: { query: { ...one, status: ['draft'] } } })
      ),
  });
  const found = ideas.data?.results.length ?? 0;
  const steps: { label: string; hint: string; count: Count; failed: boolean; to: Destination }[] = [
    {
      label: 'New ideas',
      hint: 'to explore or promote',
      count: ideas.data && (ideas.data.next ? `${found}+` : found),
      failed: ideas.isError,
      to: { to: 'ideas' },
    },
    {
      label: 'Briefs written',
      hint: 'to read and apply as a draft',
      count: briefs.data?.count,
      failed: briefs.isError,
      to: { to: 'briefs' },
    },
    {
      label: 'Suggestions to review',
      hint: 'to accept or reject',
      count: inbox.data?.count,
      failed: inbox.isError,
      to: { to: 'review' },
    },
    {
      label: 'Drafts',
      hint: 'not on the site yet',
      count: drafts.data?.count,
      failed: drafts.isError,
      to: { to: 'pages', status: 'draft' },
    },
    {
      label: 'Live with a draft',
      hint: 'edits not published yet',
      count: changed.data?.count,
      failed: changed.isError,
      to: { to: 'pages', status: 'changed' },
    },
    {
      label: 'Scheduled',
      hint: 'to go live by themselves',
      count: scheduled.data?.count,
      failed: scheduled.isError,
      to: { to: 'pages', status: 'scheduled' },
    },
    {
      label: 'Posts to approve',
      hint: 'before they are shared',
      count: posts.data?.count,
      failed: posts.isError,
      to: { to: 'distribution' },
    },
  ];
  const go = useGo();
  return (
    <SimpleGrid type="container" cols={{ base: 2, '560px': 4, '960px': 7 }} spacing="sm">
      {steps
        .filter((step) => !step.failed)
        .map((step) => (
          <Card
            key={step.label}
            withBorder
            padding="sm"
            component="section"
            aria-label={step.label}
          >
            <Text size="xl" fw={700} c={step.count === 0 ? 'dimmed' : undefined}>
              {step.count ?? '…'}
            </Text>
            <Anchor component="button" type="button" ta="left" onClick={() => go(step.to)}>
              {step.label}
            </Anchor>
            <Text size="xs" c="dimmed">
              {step.hint}
            </Text>
          </Card>
        ))}
    </SimpleGrid>
  );
}

type Count = number | string | undefined;

function usePages(site: number | undefined, status: PageStatus) {
  const api = useApi();
  const query = { site, status, page_size: 1 };
  return useQuery({
    queryKey: ['pages', query],
    queryFn: () => call(api.GET('/api/v2/content/pages/', { params: { query } })),
  });
}
