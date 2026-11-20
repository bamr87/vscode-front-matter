// @vitest-environment node
// The tokens and the theme agree: every token the theme reads is declared in
// tokens.css, colours carry both a light and a dark value, and the values are
// the zer0 kit's, so a typo cannot quietly turn a colour into nothing.
//
// tokens.css is generated (ADR 0011): it imports the stamped stylesheet
// @zer0/design vendors, so the test reads it the way a bundler does, through
// its imports. baseline.json is what the file held when it was written by
// hand — every custom property with its light and its dark value — and the
// generated one must hold the same: a design change that reaches the studio
// changes baseline.json in the same commit, on purpose.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { roles, theme } from '../src';
import baseline from './baseline.json';

const require = createRequire(import.meta.url);

/** A stylesheet with its `@import`s inlined: a relative one beside the file, a package's through its exports. */
function bundled(file: string): string {
  return readFileSync(file, 'utf8').replace(/@import\s+'([^']+)';/g, (_, spec: string) =>
    bundled(spec.startsWith('.') ? fileURLToPath(new URL(spec, `file://${file}`)) : require.resolve(spec)),
  );
}

const css = bundled(fileURLToPath(new URL('../src/tokens.css', import.meta.url)));
const declared = new Map([...css.matchAll(/(--zer0-[\w-]+):\s*([^;]+);/g)].map((m) => [m[1] ?? '', m[2] ?? '']));
const used = (text: string) => [...text.matchAll(/var\((--zer0-[\w-]+)\)/g)].map((m) => m[1] ?? '');

/** Split on commas outside parentheses: the two sides of a light-dark() pair. */
function sides(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  [...text].forEach((char, at) => {
    if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === ',' && depth === 0) {
      out.push(text.slice(start, at));
      start = at + 1;
    }
  });
  return [...out, text.slice(start)].map((side) => side.trim());
}

/** A declaration's value in each scheme: the sides of its light-dark() pair, else the one value in both. */
function inEachScheme(value: string): { light: string; dark: string } {
  const pair = /^light-dark\((.*)\)$/s.exec(value);
  const [light = value, dark = value] = pair ? sides(pair[1] ?? '') : [];
  return { light, dark };
}

/** A string is the same string in either quote character; nothing else is normalised. */
const sameQuotes = (value: string) => value.replaceAll("'", '"');

describe('@zer0/tokens', () => {
  it('declares every token the Mantine theme reads', () => {
    const read = [...Object.values(roles), JSON.stringify(theme)].flatMap(used);
    expect(read.length).toBeGreaterThan(10);
    for (const token of read) expect(declared.has(token), token).toBe(true);
  });

  it('gives each surface and text colour a light and a dark value from the zer0 kit', () => {
    expect(declared.get('--zer0-bg')).toBe('light-dark(#f6f8fa, #0d1117)');
    expect(declared.get('--zer0-text')).toBe('light-dark(#1c2128, #e6edf3)');
    expect(declared.get('--zer0-accent')).toBe('light-dark(#0969da, #58a6ff)');
    expect(declared.get('--zer0-accent-strong')).toBe('light-dark(#0969da, #1f6feb)');
    for (const name of ['--zer0-bg-raised', '--zer0-bg-inset', '--zer0-border', '--zer0-text-dim']) {
      expect(declared.get(name)).toMatch(/^light-dark\(#[0-9a-f]{6}, #[0-9a-f]{6}\)$/);
    }
  });

  it('holds every custom property at the light and the dark value the hand-written file had, and declares no other', () => {
    const before: Record<string, { light: string; dark: string }> = baseline;
    const tokens = Object.keys(before).filter((name) => name.startsWith('--'));
    expect(tokens).toHaveLength(23);
    expect([...declared.keys()].sort()).toEqual([...tokens].sort());
    for (const name of tokens) {
      const now = inEachScheme(declared.get(name) ?? '');
      expect({ name, light: sameQuotes(now.light), dark: sameQuotes(now.dark) }).toEqual({
        name,
        light: sameQuotes(before[name]?.light ?? ''),
        dark: sameQuotes(before[name]?.dark ?? ''),
      });
    }
    // The page still declares both schemes, and Mantine's attribute still picks one.
    expect(css).toMatch(/:root \{\s*color-scheme: light dark;/);
    expect(css).toMatch(/:root\[data-mantine-color-scheme='light'\] \{\s*color-scheme: light;/);
    expect(css).toMatch(/:root\[data-mantine-color-scheme='dark'\] \{\s*color-scheme: dark;/);
  });
});
