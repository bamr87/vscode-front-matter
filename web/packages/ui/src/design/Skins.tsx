// The skins of the design system as a gallery: the base tokens, every
// built-in skin from the catalogue, and the custom skin once its recipe
// builds. Each is a radio card — one choice, moved through with the arrow
// keys — showing the skin's swatches in light and in dark and, in words,
// whether its text and surface pairs pass WCAG AA in each mode. The swatches
// are for the eye; the card's name carries the skin, what it is and the
// contrast verdict.
import { ColorSwatch, Group, Radio, SimpleGrid, Stack, Text } from '@mantine/core';
import { catalog, type ContrastResult, type Mode } from '@zer0/design';

import { LevelBadge } from '../LevelBadge';
import { contrastVerdict, CUSTOM, skinLabel, type Built } from './state';

interface SkinCard {
  id: string;
  label: string;
  description: string;
  light: Record<string, string>;
  dark: Record<string, string>;
  contrast: Record<Mode, ContrastResult[]>;
}

const BASE: SkinCard = { id: '', label: skinLabel(''), description: 'No skin: the design system’s own defaults.', ...catalog.base };
/** The colour roles every card shows, in the catalogue's order. */
const ROLES = Object.keys(catalog.base.light);

function Swatches({ label, colours }: { label: string; colours: Record<string, string> }) {
  return (
    <Group gap={6} wrap="nowrap" aria-hidden>
      <Text size="xs" c="dimmed" w={32}>
        {label}
      </Text>
      <Group gap={2} wrap="nowrap">
        {ROLES.map((role) => (
          <ColorSwatch key={role} color={colours[role] ?? ''} size={16} radius="sm" title={`${role} ${colours[role] ?? ''}`} />
        ))}
      </Group>
    </Group>
  );
}

/** The custom skin as a card, from the design built with it. */
export function customCard(built: Built): SkinCard {
  const colours = (mode: Mode) => Object.fromEntries(ROLES.map((role) => [role, built.values[mode][`color.${role}`] ?? '']));
  return { id: CUSTOM, label: skinLabel(CUSTOM), description: 'Made from your brand, accent and link colours.', light: colours('light'), dark: colours('dark'), contrast: built.contrast };
}

export function Skins({ value, onChange, custom }: { value: string; onChange: (skin: string) => void; custom: SkinCard | null }) {
  const cards = [BASE, ...catalog.skins, ...(custom ? [custom] : [])];
  return (
    <Radio.Group
      label="Skin"
      description="A skin sets the colour roles; the tokens you override sit on top of it. Each shows its swatches in light and dark."
      value={value}
      onChange={onChange}
    >
      <SimpleGrid cols={{ base: 1, sm: 2 }} mt="xs" spacing="sm">
        {cards.map((card) => {
          const verdict = contrastVerdict(card.contrast);
          return (
            <Radio.Card key={card.id} value={card.id} p="sm" radius="md" aria-label={`${card.label}: ${card.description} ${verdict.text}.`}>
              <Group wrap="nowrap" align="flex-start" gap="sm">
                <Radio.Indicator mt={2} />
                <Stack gap={6}>
                  <div>
                    <Text fw={600}>{card.label}</Text>
                    <Text size="sm" c="dimmed">
                      {card.description}
                    </Text>
                  </div>
                  <Swatches label="Light" colours={card.light} />
                  <Swatches label="Dark" colours={card.dark} />
                  <Group>
                    <LevelBadge size="sm" level={verdict.passes ? 'info' : 'error'}>
                      {verdict.text}
                    </LevelBadge>
                  </Group>
                </Stack>
              </Group>
            </Radio.Card>
          );
        })}
      </SimpleGrid>
    </Radio.Group>
  );
}
