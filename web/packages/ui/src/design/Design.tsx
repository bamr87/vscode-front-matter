// The Design workspace (ADR 0011): where a site's design and theme are
// configured from the design system — pick a skin, override tokens for every
// mode or for dark only, make a brand skin from a few colours, and see it at
// once on a specimen in an isolated frame, with the contrast report for both
// modes in words, and the files a site takes away.
//
// It edits one Design (state.ts). For a site, the design is loaded from and
// saved to the site's settings — `skin` and `design_tokens`, through the
// settings endpoint as it is — by someone who may manage the site; anyone may
// try a design, and with no site chosen the workspace is a sketchpad whose
// output is copied or downloaded. Every change is rebuilt in the page by the
// design system's builder; a value it cannot build is said under its field and
// in the status line, the preview and the files stay on the last design that
// built, and saving waits. The status line is a live region, so the skin, the
// number of overrides, the contrast verdict and "Saved" are announced.
import { Alert, Button, Code, Grid, Group, Loader, Stack, Tabs, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SiteDetail } from '@zer0/api';
import type { Mode } from '@zer0/design';
import { useEffect, useMemo, useState } from 'react';

import { fieldError, oneClick } from '../ai/shared';
import { call, errorText } from '../call';
import { useApi, useGo, useSetDirty } from '../context';
import { SitePicker } from '../SitePicker';
import { Contrast, CustomSkin, Output, Preview } from './Panels';
import { customCard, Skins } from './Skins';
import {
  attempt,
  build,
  contrastSentence,
  CUSTOM,
  EMPTY,
  fromSettings,
  MODES,
  problems,
  problemWithRecipe,
  sameStored,
  strangerSkin,
  summary,
  toSettings,
  type Built,
  type Design,
  type StoredDesign,
} from './state';
import { Tokens } from './Tokens';

/** The design of `siteId`, or — with no site — a sketchpad over the design system's defaults. */
export function DesignWorkspace({ siteId }: { siteId?: number }) {
  const go = useGo();
  if (siteId !== undefined) return <SiteDesign key={siteId} siteId={siteId} />;
  return (
    <Stack>
      <Alert color="gray" title="No site chosen">
        <Stack gap="xs" align="flex-start">
          <Text size="sm">Try the design system’s skins and tokens here and take the files from Output. To load and save a site’s design, choose the site.</Text>
          <SitePicker value={undefined} onChange={(id) => (id === undefined ? undefined : go({ to: 'design', site: id }))} />
        </Stack>
      </Alert>
      <Editor />
    </Stack>
  );
}

function SiteDesign({ siteId }: { siteId: number }) {
  const api = useApi();
  const path = { params: { path: { id: siteId } } };
  const site = useQuery({ queryKey: ['site', siteId], queryFn: () => call(api.GET('/api/v2/sites/{id}/', path)) });
  const settings = useQuery({ queryKey: ['site-settings', siteId], queryFn: () => call(api.GET('/api/v2/sites/{id}/settings/', path)) });
  if (site.isError) return <Alert color="red">{errorText(site.error)}</Alert>;
  if (settings.isError) return <Alert color="red">{errorText(settings.error)}</Alert>;
  if (site.isPending || settings.isPending) return <Loader aria-label="Loading the site’s design" />;
  return <Editor site={site.data} stored={settings.data} />;
}

/** A design that built, and what it built to: what the preview and the files show. */
interface Shown {
  design: Design;
  built: Built;
}

function Editor({ site, stored = {} }: { site?: SiteDetail; stored?: StoredDesign }) {
  const api = useApi();
  const queries = useQueryClient();
  const setDirty = useSetDirty();
  // `saved` is the design as the platform holds it; `design` is what the person is making of it.
  const [saved, setSaved] = useState(() => fromSettings(stored));
  const [design, setDesign] = useState(saved);
  const [mode, setMode] = useState<Mode>('light');
  const [section, setSection] = useState('skins');

  const result = useMemo(() => attempt(design), [design]);
  const wrong = useMemo(() => problems(design), [design]);
  // The preview and the files keep the last design that built while a value is being typed.
  const [shown, setShown] = useState<Shown>(() => (result.built ? { design, built: result.built } : { design: EMPTY, built: build(EMPTY) }));
  if (result.built && result.built !== shown.built) setShown({ design, built: result.built });
  // The custom skin has a card in the gallery once its recipe builds, whether or not it is the one in use.
  const custom = useMemo(() => {
    if (problemWithRecipe(design.recipe)) return null;
    return customCard(build({ ...EMPTY, skin: CUSTOM, recipe: design.recipe }));
  }, [design.recipe]);

  const dirty = !sameStored(design, saved);
  useEffect(() => {
    setDirty?.(dirty);
    return () => setDirty?.(false);
  }, [dirty, setDirty]);

  const siteId = site?.id;
  const save = useMutation({
    mutationFn: (next: Design) =>
      siteId === undefined
        ? Promise.reject(new Error('A design is saved to a site: choose one'))
        : call(api.PATCH('/api/v2/sites/{id}/settings/', { params: { path: { id: siteId } }, body: toSettings(next) })),
    onSuccess: (kept) => {
      queries.setQueryData(['site-settings', siteId], kept);
      // What the platform kept is the new baseline; the recipe stays in hand while a built-in skin is in use.
      setSaved(fromSettings(kept));
    },
  });

  const change = (next: Design) => {
    save.reset();
    setDesign(next);
  };
  const stranger = strangerSkin(stored);
  const unused = Object.entries(design.other);
  const invalid = Object.keys(wrong).length;
  const stale = !result.built;

  return (
    <Stack>
      <Group justify="space-between" align="flex-start">
        <Stack gap={2}>
          <Title order={3}>{site ? `The design of ${site.name}` : 'A design'}</Title>
          <Text size="sm" c="dimmed">
            A skin of the design system, the tokens you override, and what they look like. {site ? 'Saving keeps it with the site’s settings; a site’s files take it from Output.' : ''}
          </Text>
        </Stack>
        {site?.can_manage ? (
          <Group>
            <Button variant="default" disabled={!dirty} onClick={() => change(saved)}>
              Discard changes
            </Button>
            <Button loading={save.isPending} disabled={!dirty || invalid > 0} onClick={oneClick(() => save.mutate(design))}>
              Save design
            </Button>
          </Group>
        ) : null}
      </Group>
      {site && !site.can_manage ? <Alert color="gray">You can try a design here; saving it for this site needs the right to manage the site.</Alert> : null}
      {site?.managed?.render === 'jekyll-theme' ? (
        <Text size="sm" c="dimmed">
          This site renders with the Jekyll-theme option: its files take the two Jekyll outputs.
        </Text>
      ) : null}
      {stranger ? (
        <Alert color="yellow" title="A skin the design system does not have">
          This site’s settings name the skin “{stranger}”, which is not one of the design system’s. Saving replaces it with the skin chosen here.
        </Alert>
      ) : null}
      {unused.length ? (
        <Alert color="gray" title="Kept, but not used">
          <Stack gap="xs">
            <Text size="sm">These stored entries are not tokens a person can override, so the design does not use them. They are kept when you save, until you remove them.</Text>
            {unused.map(([name, value]) => (
              <Group key={name} gap="xs">
                <Code>
                  {name}: {value}
                </Code>
                <Button size="compact-xs" variant="subtle" color="red" aria-label={`Remove ${name}`} onClick={() => change({ ...design, other: Object.fromEntries(unused.filter(([key]) => key !== name)) })}>
                  Remove
                </Button>
              </Group>
            ))}
          </Stack>
        </Alert>
      ) : null}
      {save.isError ? <Alert color="red">{fieldError(save.error, 'design_tokens') ?? fieldError(save.error, 'skin') ?? errorText(save.error)}</Alert> : null}

      <Stack gap={2} role="status" aria-label="This design">
        <Text size="sm" fw={600}>
          {summary(design)}
          {site ? (save.isSuccess && !dirty ? ' · Saved.' : dirty ? ' · Not saved yet.' : '') : ''}
        </Text>
        {stale ? <Text size="sm">Not applied: {result.error}. The preview shows the last design that could be built.</Text> : null}
        {invalid > 0 && site?.can_manage ? <Text size="sm">Saving waits until {invalid === 1 ? 'the value marked below is' : `the ${invalid} values marked below are`} fixed.</Text> : null}
        {MODES.map((m) => (
          <Text key={m} size="sm" c="dimmed">
            Contrast — {contrastSentence(m, shown.built.contrast[m])}
          </Text>
        ))}
      </Stack>

      <Grid gap="lg">
        <Grid.Col span={{ base: 12, lg: 7 }}>
          <Tabs value={section} onChange={(next) => next && setSection(next)} keepMounted={false}>
            <Tabs.List aria-label="Design sections">
              <Tabs.Tab value="skins">Skins</Tabs.Tab>
              <Tabs.Tab value="tokens">Tokens</Tabs.Tab>
              <Tabs.Tab value="custom">Custom skin</Tabs.Tab>
              <Tabs.Tab value="contrast">Contrast</Tabs.Tab>
              <Tabs.Tab value="output">Output</Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="skins" pt="md">
              <Skins value={design.skin} custom={custom} onChange={(skin) => change({ ...design, skin })} />
            </Tabs.Panel>
            <Tabs.Panel value="tokens" pt="md">
              <Tokens design={design} values={shown.built.values} problems={wrong} onChange={(slot, path, text) => change({ ...design, [slot]: { ...design[slot], [path]: text } })} />
            </Tabs.Panel>
            <Tabs.Panel value="custom" pt="md">
              <CustomSkin design={design} onRecipe={(recipe) => change({ ...design, recipe })} onUse={() => change({ ...design, skin: CUSTOM })} />
            </Tabs.Panel>
            <Tabs.Panel value="contrast" pt="md">
              <Contrast contrast={shown.built.contrast} />
            </Tabs.Panel>
            <Tabs.Panel value="output" pt="md">
              <Output design={shown.design} built={shown.built} stale={stale} />
            </Tabs.Panel>
          </Tabs>
        </Grid.Col>
        <Grid.Col span={{ base: 12, lg: 5 }}>
          <div style={{ position: 'sticky', top: 'calc(var(--app-shell-header-offset, 0px) + var(--mantine-spacing-md))' }}>
            <Preview css={shown.built.css} background={shown.built.values[mode]['color.bg']} mode={mode} onMode={setMode} />
          </div>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
