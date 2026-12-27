// One idea, beside its board: edit it, move it, tag it, link the research it
// rests on, say who sees it, and promote it — to a brief an assistant writes,
// an article draft or a book draft. What it became is shown and one step away.
import {
  Anchor,
  Button,
  Divider,
  Drawer,
  Group,
  Loader,
  MultiSelect,
  SegmentedControl,
  Select,
  Stack,
  Switch,
  TagsInput,
  Text,
  Textarea,
  TextInput,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Board, Idea, IdeaStatus } from '@zer0/api';
import { useState } from 'react';

import { ConfirmButton } from '../ai/shared';
import { call } from '../call';
import { useApi, useGo } from '../context';
import { Failure, Needs } from '../help/help';
import { PagePicker } from '../PagePicker';
import { Sharing, sharedOf } from '../Sharing';
import { BriefCard } from './BriefCard';

export const STATUSES: { value: IdeaStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'exploring', label: 'Exploring' },
  { value: 'planned', label: 'Planned' },
  { value: 'promoted', label: 'Promoted' },
  { value: 'archived', label: 'Archived' },
];

/** What an idea can become. The button names it too: an idea is promoted once. */
const INTO = [
  { value: 'brief', label: 'A brief', promote: 'Promote to a brief' },
  { value: 'article', label: 'An article draft', promote: 'Promote to an article draft' },
  { value: 'book', label: 'A book draft', promote: 'Promote to a book draft' },
] as const;

export function IdeaDrawer({
  ideaId,
  boards,
  onClose,
}: {
  ideaId: string | null;
  boards: Board[];
  onClose: () => void;
}) {
  // No scroll lock: it injects a <style> element without the page's CSP nonce, which a host's policy refuses.
  return (
    <Drawer
      opened={ideaId !== null}
      onClose={onClose}
      position="right"
      size="lg"
      title="Idea"
      lockScroll={false}
    >
      {ideaId ? <IdeaDetail key={ideaId} id={ideaId} boards={boards} onGone={onClose} /> : null}
    </Drawer>
  );
}

/** What a person set up to promote the idea to. */
interface Plan {
  into: (typeof INTO)[number]['value'];
  parent: number | null;
  /** For a brief: have it written at once. */
  now: boolean;
}

function IdeaDetail({ id, boards, onGone }: { id: string; boards: Board[]; onGone: () => void }) {
  const api = useApi();
  // Kept here and not in the form: a save starts the form afresh, and promoting comes right after one.
  const [plan, setPlan] = useState<Plan>({ into: 'brief', parent: null, now: true });
  const path = { params: { path: { public_id: id } } };
  const idea = useQuery({
    queryKey: ['idea', id],
    queryFn: () => call(api.GET('/api/v2/ideas/{public_id}/', path)),
  });
  if (idea.isPending) return <Loader />;
  if (idea.isError) return <Failure error={idea.error} />;
  return (
    <IdeaForm
      key={idea.data.updated_at}
      idea={idea.data}
      boards={boards}
      onGone={onGone}
      plan={plan}
      setPlan={(next) => setPlan({ ...plan, ...next })}
    />
  );
}

function IdeaForm({
  idea,
  boards,
  onGone,
  plan: { into, parent, now },
  setPlan,
}: {
  idea: Idea;
  boards: Board[];
  onGone: () => void;
  plan: Plan;
  setPlan: (next: Partial<Plan>) => void;
}) {
  const api = useApi();
  const go = useGo();
  const qc = useQueryClient();
  const path = { params: { path: { public_id: idea.id } } };
  const [title, setTitle] = useState(idea.title);
  const [notes, setNotes] = useState(idea.notes ?? '');
  const [tags, setTags] = useState(idea.tags ?? []);
  const [status, setStatus] = useState<IdeaStatus>(idea.status ?? 'new');
  const [board, setBoard] = useState(idea.board ?? '');
  const [linked, setLinked] = useState(idea.sources.map((s) => s.id));
  const [shared, setShared] = useState(sharedOf(idea));
  const sources = useQuery({
    queryKey: ['sources', { page_size: 200 }],
    queryFn: () =>
      call(api.GET('/api/v2/research/sources/', { params: { query: { page_size: 200 } } })),
  });
  const done = (message: string) => {
    notifications.show({ message });
    void qc.invalidateQueries({ queryKey: ['ideas'] });
    void qc.invalidateQueries({ queryKey: ['idea', idea.id] });
  };
  const save = useMutation({
    mutationFn: () =>
      call(
        api.PATCH('/api/v2/ideas/{public_id}/', {
          ...path,
          body: { title, notes, tags, status, board: board || null, source_ids: linked, ...shared },
        })
      ),
    onSuccess: () => done('Idea saved'),
  });
  const remove = useMutation({
    mutationFn: () => call(api.DELETE('/api/v2/ideas/{public_id}/', path)),
    onSuccess: () => {
      done('Idea deleted');
      onGone();
    },
  });
  const promote = useMutation({
    mutationFn: () =>
      call(
        api.POST('/api/v2/ideas/{public_id}/promote/', {
          ...path,
          body: { into, generate: into === 'brief' && now, ...(parent ? { parent } : {}) },
        })
      ),
    onSuccess: (promoted) => {
      done(into === 'brief' ? 'Promoted to a brief' : 'Promoted to a draft');
      if (promoted.page_id) go({ to: 'page', id: promoted.page_id });
    },
  });
  const failure = save.error ?? remove.error ?? promote.error;
  const page = idea.page;
  // Promoting works from the saved idea, so edits not saved yet would be left out of what it becomes.
  const kept = [
    idea.title,
    idea.notes ?? '',
    idea.tags ?? [],
    idea.status ?? 'new',
    idea.board ?? '',
    idea.sources.map((s) => s.id),
  ];
  const edited =
    JSON.stringify([title, notes, tags, status, board, linked]) !== JSON.stringify(kept);
  const known = new Map([
    ...(sources.data?.results ?? []).map((s) => [s.id, s.title || s.url] as const),
    ...idea.sources.map((s) => [s.id, s.title || s.url] as const),
  ]);

  return (
    <Stack>
      {failure ? <Failure error={failure} /> : null}
      <TextInput label="Title" value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
      <Textarea
        label="Notes"
        autosize
        minRows={4}
        value={notes}
        onChange={(e) => setNotes(e.currentTarget.value)}
      />
      <TagsInput label="Tags" value={tags} onChange={setTags} />
      <Group grow>
        <Select
          label="Status"
          data={STATUSES}
          value={status}
          allowDeselect={false}
          onChange={(value) => setStatus((value ?? 'new') as IdeaStatus)}
        />
        <Select
          label="Board"
          data={[
            { value: '', label: 'Inbox' },
            ...boards.map((b) => ({ value: b.id, label: b.name })),
          ]}
          value={board}
          allowDeselect={false}
          onChange={(value) => setBoard(value ?? '')}
        />
      </Group>
      <MultiSelect
        label="Research it rests on"
        searchable
        data={[...known].map(([value, label]) => ({ value, label }))}
        value={linked}
        onChange={setLinked}
      />
      <Sharing value={shared} onChange={setShared} />
      <Text size="xs" c="dimmed">
        {idea.origin} · {idea.votes} vote{idea.votes === 1 ? '' : 's'}
        {idea.url ? (
          <>
            {' · '}
            <Anchor href={idea.url} target="_blank" rel="noreferrer" size="xs">
              where it came from
            </Anchor>
          </>
        ) : null}
      </Text>
      <Group>
        <Button disabled={!title.trim()} loading={save.isPending} onClick={() => save.mutate()}>
          Save
        </Button>
        <ConfirmButton
          label="Delete"
          question="Delete this idea? It cannot be brought back."
          busy={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      </Group>
      <Divider label={idea.brief || page ? 'What it became' : 'Turn it into'} />
      {idea.brief ? <BriefCard briefId={idea.brief.id} /> : null}
      {page ? (
        <Button variant="light" onClick={() => go({ to: 'page', id: page.id })}>
          Open “{page.title}”
        </Button>
      ) : null}
      {!idea.brief && !page ? (
        <Stack gap="xs" aria-label="Promote">
          <SegmentedControl
            value={into}
            onChange={(value) => setPlan({ into: value as typeof into })}
            aria-label="Turn it into"
            data={INTO.map(({ value, label }) => ({ value, label }))}
          />
          {into === 'brief' ? (
            <Switch
              label="Have the Article writer write it now"
              checked={now}
              onChange={(e) => setPlan({ now: e.currentTarget.checked })}
            />
          ) : null}
          <PagePicker
            label={into === 'brief' ? 'Where its draft will go (optional)' : 'Where the draft goes'}
            parents
            value={parent}
            onChange={(id) => setPlan({ parent: id })}
          />
          <Button
            loading={promote.isPending}
            disabled={edited || (into !== 'brief' && !parent)}
            onClick={() => promote.mutate()}
          >
            {INTO.find((kind) => kind.value === into)?.promote}
          </Button>
          {edited ? (
            <Text size="sm" c="dimmed">
              Save your changes first: promoting uses the saved idea.
            </Text>
          ) : (
            <Needs all={[into !== 'brief' && !parent && 'where the draft goes']} />
          )}
        </Stack>
      ) : null}
    </Stack>
  );
}
