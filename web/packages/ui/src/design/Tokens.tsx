// The token editor: every public token of the design system, grouped by the
// catalogue's categories. A token takes two overrides — one for every mode,
// one for dark only — each a field that is empty until a person types in it
// and shows, while empty, the value the design resolves to there. A colour is
// a colour input (typed, or picked); anything else is text, tried against the
// builder as it is typed, whose reason is shown under the field when it cannot
// be built. A derived token (a hover shade, the focus ring) is read-only: it
// follows the tokens it is made from. A category's rows are rendered when it
// is opened.
import { Accordion, ColorInput, Stack, Table, Text, TextInput } from '@mantine/core';
import { catalog, type CatalogToken, type Mode } from '@zer0/design';
import { useState } from 'react';

import type { Built, Design } from './state';

/** How to write a value of each type, shown with the token. */
const HOW: Record<string, string> = {
  dimension: 'a length in px or rem',
  duration: 'a time, such as 120ms',
  number: 'a number',
  fontWeight: 'a weight, such as 600',
  fontFamily: 'font families, separated by commas',
  cubicBezier: 'four numbers, such as 0.2, 0, 0, 1',
  shadow: 'x y blur spread colour; commas between layers',
};
/** A length the design system writes as a CSS function or a percentage: an override can only fix it. */
const fluid = (token: CatalogToken) => token.type === 'dimension' && !/^(0|-?[\d.]+(px|rem))$/.test(token.light);

type Slot = 'tokens' | 'darkTokens';
const SLOTS: readonly { slot: Slot; mode: Mode; heading: string; says: string }[] = [
  { slot: 'tokens', mode: 'light', heading: 'In every mode', says: 'in every mode' },
  { slot: 'darkTokens', mode: 'dark', heading: 'In dark only', says: 'in dark only' },
];

interface Props {
  design: Design;
  /** Each token's value as the design resolves it, by mode: what an empty field shows. */
  values: Built['values'];
  /** Why a typed value cannot be built, by `<slot>:<path>`. */
  problems: Record<string, string>;
  onChange: (slot: Slot, path: string, text: string) => void;
}

export function Tokens(props: Props) {
  const { design } = props;
  const [open, setOpen] = useState<string[]>(['color']);
  const overridden = (path: string) => Boolean(design.tokens[path]?.trim() || design.darkTokens[path]?.trim());
  return (
    <Stack gap="xs">
      <Text size="sm" c="dimmed">
        An override replaces a token’s value in every mode, or in dark only. An empty field keeps the value shown in it. Derived tokens follow the tokens they are made from.
      </Text>
      <Accordion multiple variant="separated" value={open} onChange={setOpen}>
        {catalog.categories.map((category) => {
          const changed = category.tokens.filter((token) => overridden(token.path)).length;
          return (
            <Accordion.Item key={category.id} value={category.id}>
              <Accordion.Control>
                {category.label}
                <Text span size="sm" c="dimmed">
                  {` · ${category.tokens.length} tokens${changed ? `, ${changed} overridden` : ''}`}
                </Text>
              </Accordion.Control>
              <Accordion.Panel>{open.includes(category.id) ? <Category {...props} label={category.label} tokens={category.tokens} /> : null}</Accordion.Panel>
            </Accordion.Item>
          );
        })}
      </Accordion>
    </Stack>
  );
}

function Category({ design, values, problems, onChange, label, tokens }: Props & { label: string; tokens: CatalogToken[] }) {
  return (
    <Table.ScrollContainer minWidth={560}>
      <Table verticalSpacing="xs" layout="fixed" aria-label={`${label} tokens`}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Token</Table.Th>
            {SLOTS.map((slot) => (
              <Table.Th key={slot.slot}>{slot.heading}</Table.Th>
            ))}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {tokens.map((token) => (
            <Table.Tr key={token.path}>
              <Table.Th scope="row" fw={400}>
                <Text size="sm" ff="monospace">
                  {token.path}
                </Text>
                <Text size="xs" c="dimmed">
                  {[token.description, token.derived ? '' : HOW[token.type], fluid(token) ? 'fluid: an override makes it one fixed length' : ''].filter(Boolean).join(' — ')}
                </Text>
              </Table.Th>
              {token.derived ? (
                <Table.Td colSpan={SLOTS.length}>
                  <TextInput
                    readOnly
                    variant="filled"
                    aria-label={`${token.path}, derived`}
                    description="Derived: it follows the tokens it is made from"
                    value={values.light[token.path] === values.dark[token.path] ? (values.light[token.path] ?? '') : `${values.light[token.path]} in light, ${values.dark[token.path]} in dark`}
                  />
                </Table.Td>
              ) : (
                SLOTS.map(({ slot, mode, says }) => (
                  <Table.Td key={slot}>
                    <Value
                      colour={token.type === 'color'}
                      translucent={token[mode].startsWith('rgba')}
                      label={`${token.path}, ${says}`}
                      text={design[slot][token.path] ?? ''}
                      resolved={values[mode][token.path] ?? ''}
                      problem={problems[`${slot}:${token.path}`]}
                      onChange={(text) => onChange(slot, token.path, text)}
                    />
                  </Table.Td>
                ))
              )}
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Table.ScrollContainer>
  );
}

interface ValueProps {
  colour: boolean;
  /** Whether the design system's own value for the token has an alpha: then the picker offers one. */
  translucent: boolean;
  label: string;
  text: string;
  resolved: string;
  problem?: string;
  onChange: (text: string) => void;
}

/** One override: the text typed, the resolved value while empty, and the builder's reason when it cannot be built. */
function Value({ colour, translucent, label, text, resolved, problem, onChange }: ValueProps) {
  // The platform keeps each value as text of at most 200 characters.
  const shared = { 'aria-label': label, placeholder: resolved, value: text, error: problem, maxLength: 200 };
  if (!colour) return <TextInput {...shared} onChange={(event) => onChange(event.currentTarget.value)} />;
  // Typed as hex or rgb(), or picked. The picker's format is the token's, never the typed value's: the input
  // rewrites its text when its format changes, which must not happen under a person's hands. Nor on leaving the
  // field (`fixOnBlur`): the builder judges the text, and a stored value it accepts is never rewritten by a Tab.
  // The field is the keyboard's way in (the picker that opens under it is the pointer's: Mantine keeps it out of
  // the tab order). No eye-dropper in a table of forty colour fields.
  return <ColorInput {...shared} format={translucent ? 'rgba' : 'hex'} fixOnBlur={false} withEyeDropper={false} onChange={onChange} />;
}
