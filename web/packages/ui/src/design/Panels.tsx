// The smaller panels of the Design workspace: the custom skin's short form,
// the live preview (a specimen in an isolated frame, in light or dark), the
// contrast report for both modes, and the files a site takes away. Each is
// given the design or what was built from it; none keeps state of its own but
// the files' copied flags.
import { Alert, Button, Card, Code, ColorInput, CopyButton, Group, SegmentedControl, SimpleGrid, Stack, Table, Text, Title, useMantineStyleNonce } from '@mantine/core';
import type { ContrastResult, Mode } from '@zer0/design';
import { useMemo } from 'react';

import { LevelBadge } from '../LevelBadge';
import { specimen } from './specimen';
import { contrastSentence, CUSTOM, designJson, jekyll, MODES, problemWith, type Built, type Design, type Recipe } from './state';

const NAMES: Record<Mode, string> = { light: 'Light', dark: 'Dark' };

// ── A custom skin ────────────────────────────────────────────────────────────

const COLOURS: readonly { key: keyof Recipe; label: string; help: string }[] = [
  { key: 'brand', label: 'Brand colour', help: 'Fills, the focus ring and active states' },
  { key: 'accent', label: 'Accent colour', help: 'Highlights, and what hover shades mix toward' },
  { key: 'linkLight', label: 'Link colour in light', help: 'Empty: the brand colour' },
  { key: 'linkDark', label: 'Link colour in dark', help: 'Empty: the accent colour' },
];

export function CustomSkin({ design, onRecipe, onUse }: { design: Design; onRecipe: (recipe: Recipe) => void; onUse: () => void }) {
  const { recipe } = design;
  // Each colour is tried against the builder as a colour token would be.
  const wrong = (key: keyof Recipe) => problemWith('color.primary', recipe[key]) ?? undefined;
  const ready = Boolean(recipe.brand.trim() && recipe.accent.trim()) && COLOURS.every(({ key }) => !wrong(key));
  const inUse = design.skin === CUSTOM;
  return (
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        A skin of your own from a few colours. The design system derives the borders, the tinted surfaces and the focus ring from the brand colour, and picks black or white for text on it.
      </Text>
      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        {COLOURS.map(({ key, label, help }) => (
          <ColorInput
            key={key}
            label={label}
            description={help}
            format="hex"
            fixOnBlur={false}
            eyeDropperButtonProps={{ 'aria-label': `Pick the ${label.toLowerCase()} from the screen` }}
            value={recipe[key]}
            error={wrong(key)}
            onChange={(value) => onRecipe({ ...recipe, [key]: value })}
          />
        ))}
      </SimpleGrid>
      <Group>
        <Button onClick={onUse} disabled={!ready || inUse}>
          Use this skin
        </Button>
        <Text size="sm" c="dimmed">
          {inUse ? 'In use: the preview and the contrast report follow it as you change a colour.' : ready ? 'Not in use yet.' : 'It needs a brand and an accent colour.'}
        </Text>
      </Group>
    </Stack>
  );
}

// ── The live preview ─────────────────────────────────────────────────────────

/** The frame's border and corners, from the studio's own tokens; everything inside it is the design's. */
const FRAME = { width: '100%', height: 760, border: '1px solid var(--mantine-color-default-border)', borderRadius: 'var(--mantine-radius-md)' };

/** `css` is the design's token stylesheet; `background` its page background in `mode`, which the frame shows while it loads a change. */
export function Preview({ css, background, mode, onMode }: { css: string; background?: string; mode: Mode; onMode: (mode: Mode) => void }) {
  // A srcdoc document inherits the page's Content-Security-Policy, which allows an inline <style> only with the page's nonce.
  const nonce = useMantineStyleNonce()?.();
  const page = useMemo(() => specimen(css, mode, nonce), [css, mode, nonce]);
  return (
    <Stack gap="xs">
      <Group justify="space-between">
        <Title order={4}>Preview</Title>
        <SegmentedControl
          aria-label="Preview mode"
          value={mode}
          onChange={(next) => onMode(MODES.find((m) => m === next) ?? 'light')}
          data={MODES.map((m) => ({ value: m, label: NAMES[m] }))}
        />
      </Group>
      {/* No script, no form, no origin: the frame only paints. */}
      <iframe title={`A specimen in this design, ${mode}`} sandbox="" srcDoc={page} style={{ ...FRAME, background }} />
      <Text size="xs" c="dimmed">
        A specimen styled only by the stylesheet generated from this design, in a frame of its own: none of the studio’s styles reach it.
      </Text>
    </Stack>
  );
}

// ── Contrast ─────────────────────────────────────────────────────────────────

export function Contrast({ contrast }: { contrast: Record<Mode, ContrastResult[]> }) {
  return (
    <Stack>
      <Text size="sm" c="dimmed">
        WCAG AA for the text and surface pairs every theme has to keep readable, as this design resolves them: each pair’s ratio, what it needs, and whether it passes.
      </Text>
      {MODES.map((mode) => (
        <Stack key={mode} gap="xs">
          <Title order={5}>{NAMES[mode]}</Title>
          <Text size="sm">{contrastSentence(mode, contrast[mode])}</Text>
          <Table verticalSpacing={4} aria-label={`Contrast in ${mode}`}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Pair</Table.Th>
                <Table.Th>Ratio</Table.Th>
                <Table.Th>Needs</Table.Th>
                <Table.Th>Result</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {contrast[mode].map((pair) => (
                <Table.Tr key={pair.id}>
                  <Table.Th scope="row" fw={400}>
                    {pair.id}
                  </Table.Th>
                  <Table.Td>{pair.ratio}:1</Table.Td>
                  <Table.Td>{pair.min}:1</Table.Td>
                  <Table.Td>
                    <LevelBadge size="sm" level={pair.pass ? 'info' : 'error'}>
                      {pair.pass ? 'Passes' : 'Fails'}
                    </LevelBadge>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Stack>
      ))}
    </Stack>
  );
}

// ── Output ───────────────────────────────────────────────────────────────────

interface OutputFile {
  title: string;
  /** The name it is saved under. */
  name: string;
  type: string;
  help: string;
  text: string;
  /** What to say when there is nothing to put in it. */
  empty: string;
}

function filesOf(design: Design, built: Built): OutputFile[] {
  const site = jekyll(design);
  return [
    {
      title: 'zer0.design.json',
      name: 'zer0.design.json',
      type: 'application/json',
      help: 'The design as the design system’s own tool reads it: in a site’s repository, zer0-design build writes its token stylesheet from this file.',
      text: designJson(design),
      empty: '',
    },
    {
      title: 'Token stylesheet',
      name: 'site-tokens.css',
      type: 'text/css',
      help: 'Every token as a custom property with the skin and the overrides built in, for light and dark. Any page can link it.',
      text: built.css,
      empty: '',
    },
    {
      title: 'For a Jekyll site: _config.yml',
      name: '_config.design.yml',
      type: 'text/yaml',
      help: 'Lines for the site’s _config.yml. theme_skin names a skin the site’s theme has to ship; user_overrides makes the theme load the stylesheet below.',
      text: site.config,
      empty: 'Nothing to add: with no skin chosen and no override, the site keeps its own.',
    },
    {
      title: 'For a Jekyll site: assets/css/user-overrides.css',
      name: 'user-overrides.css',
      type: 'text/css',
      help: 'The stylesheet the theme loads last. It holds only what this design changes from the skin the theme applies; a custom skin’s colours are in it too, since the theme has no such skin.',
      text: site.css,
      empty: 'No file needed: the design overrides nothing, so the theme_skin line is all the site takes.',
    },
  ];
}

/** `design` is the last one that built, and `built` what it built to. */
export function Output({ design, built, stale }: { design: Design; built: Built; stale: boolean }) {
  const files = useMemo(() => filesOf(design, built), [design, built]);
  return (
    <Stack>
      <Text size="sm" c="dimmed">
        What a site takes from this design. The studio does not write a site’s files: copy or download each, and commit it in the site’s repository.
      </Text>
      {stale ? <Alert color="yellow">These are the files of the last design that could be built; a value above is not applied yet.</Alert> : null}
      {files.map((file) => (
        <Card key={file.title} withBorder padding="sm">
          <Stack gap="xs">
            <Title order={5}>{file.title}</Title>
            <Text size="sm" c="dimmed">
              {file.help}
            </Text>
            {file.text ? (
              <>
                <Code block role="region" tabIndex={0} aria-label={file.title} mah={280} style={{ overflow: 'auto' }}>
                  {file.text}
                </Code>
                <Group>
                  <CopyButton value={file.text}>
                    {({ copied, copy }) => (
                      <Button size="xs" onClick={copy} aria-label={`${copied ? 'Copied' : 'Copy'} ${file.title}`}>
                        {copied ? 'Copied' : 'Copy'}
                      </Button>
                    )}
                  </CopyButton>
                  <Button component="a" size="xs" variant="light" href={`data:${file.type};charset=utf-8,${encodeURIComponent(file.text)}`} download={file.name}>
                    Download {file.name}
                  </Button>
                </Group>
              </>
            ) : (
              <Text size="sm">{file.empty}</Text>
            )}
          </Stack>
        </Card>
      ))}
    </Stack>
  );
}
