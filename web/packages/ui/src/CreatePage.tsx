// Create: a new page of a type its parent allows, as a draft — optionally
// with a brief (topic, audience, notes), and optionally handed to the drafter
// agent, whose first draft comes back as suggestions to review rather than
// as an edit (the agent only proposes).
import { Button, Checkbox, Group, Loader, Select, Stack, Textarea, TextInput } from '@mantine/core';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { call } from './call';
import { useApi, useGo, type Destination } from './context';
import { Failure, Needs } from './help/help';

export function CreatePage({ siteId }: { siteId?: number }) {
  const api = useApi();
  const go = useGo();
  const [parent, setParent] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState({ topic: '', audience: '', notes: '' });
  const [draft, setDraft] = useState(false);
  const parentQuery = { site: siteId, can_have_children: true, ordering: 'path', page_size: 100 };
  const parents = useQuery({
    queryKey: ['pages', parentQuery],
    queryFn: () => call(api.GET('/api/v2/content/pages/', { params: { query: parentQuery } })),
  });
  // The only place there is, is the place; among several the person chooses, because a page is not easily moved later.
  const places = parents.data?.results ?? [];
  const parentId = Number(parent ?? (places.length === 1 ? places[0]?.id : 0)) || null;
  const types = useQuery({
    queryKey: ['types', parentId],
    enabled: parentId !== null,
    queryFn: () =>
      call(
        api.GET('/api/v2/content/pages/{id}/types/', { params: { path: { id: parentId ?? 0 } } })
      ),
  });
  const chosenType = type ?? (types.data?.length === 1 ? (types.data[0]?.type ?? null) : null);
  // The drafter writes from the brief: no topic, no run — whatever the box said before the topic was cleared.
  const drafting = draft && brief.topic.trim() !== '';
  const create = useMutation({
    mutationFn: async (): Promise<Destination> => {
      const body = brief.topic ? [{ type: 'brief', value: brief }] : [];
      const page = await call(
        api.POST('/api/v2/content/pages/', {
          body: { parent: parentId ?? 0, type: chosenType ?? '', fields: { title }, body },
        })
      );
      if (!drafting) return { to: 'page', id: page.id };
      const run = await call(
        api.POST('/api/v2/agent-runs/', { body: { agent: 'drafter', page_id: page.id } })
      );
      return { to: 'run', id: run.id };
    },
    onSuccess: (to) => go(to),
  });

  if (parents.isPending) return <Loader />;
  if (parents.isError) return <Failure error={parents.error} />;

  return (
    <Stack maw={640}>
      <Select
        label="Where"
        description="The section or page the new page goes under"
        placeholder="Choose a section or a page"
        data={places.map((p) => ({
          value: String(p.id),
          label: `${p.title} (${p.type_label})`,
        }))}
        value={parentId ? String(parentId) : null}
        allowDeselect={false}
        onChange={(value) => {
          setParent(value);
          setType(null);
        }}
      />
      <Select
        label="Type"
        data={(types.data ?? []).map((t) => ({ value: t.type, label: t.label }))}
        value={chosenType}
        allowDeselect={false}
        disabled={!types.data?.length}
        placeholder={
          types.data && !types.data.length ? 'Nothing can be created here' : 'Choose a type'
        }
        onChange={setType}
      />
      <TextInput
        label="Title"
        required
        value={title}
        onChange={(e) => setTitle(e.currentTarget.value)}
      />
      <TextInput
        label="Brief: what is it about?"
        description="Optional. The drafter writes from the brief."
        value={brief.topic}
        onChange={(e) => setBrief({ ...brief, topic: e.currentTarget.value })}
      />
      {brief.topic ? (
        <>
          <TextInput
            label="Who is it for?"
            value={brief.audience}
            onChange={(e) => setBrief({ ...brief, audience: e.currentTarget.value })}
          />
          <Textarea
            label="Notes"
            autosize
            value={brief.notes}
            onChange={(e) => setBrief({ ...brief, notes: e.currentTarget.value })}
          />
          <Checkbox
            label="Draft with the drafter agent (its draft arrives as suggestions to review)"
            checked={draft}
            onChange={(e) => setDraft(e.currentTarget.checked)}
          />
        </>
      ) : null}
      {create.isError ? <Failure error={create.error} /> : null}
      <Group>
        <Button
          disabled={!title.trim() || !chosenType || !parentId}
          loading={create.isPending}
          onClick={() => create.mutate()}
        >
          {drafting ? 'Create and draft' : 'Create draft'}
        </Button>
        <Needs
          all={[!parentId && 'where it goes', !chosenType && 'a type', !title.trim() && 'a title']}
        />
      </Group>
    </Stack>
  );
}
