// @vitest-environment node
// The Design workspace's rules, each as the function that keeps it
// (src/design/state.ts, src/design/specimen.ts): a site's stored `skin` and
// `design_tokens` read into a design and written back with nothing lost; the
// text typed for a token as the builder takes it and checks it; a
// design built into its stylesheet, values and contrast report, and the
// builder's reason when it cannot be; what a site takes away — zer0.design.json
// and a Jekyll site's lines and overrides — and the specimen, which names only
// what the generated stylesheet declares.
import { catalog, emitCss, source, treeFromFlat } from '@zer0/design';
import { describe, expect, it } from 'vitest';

import { specimen } from '../src/design/specimen';
import {
  attempt,
  build,
  contrastSentence,
  contrastVerdict,
  CUSTOM,
  designJson,
  EMPTY,
  fromSettings,
  jekyll,
  overrideValue,
  problems,
  problemWith,
  sameStored,
  strangerSkin,
  summary,
  TOKENS,
  toSettings,
  type Design,
} from '../src/design/state';

const STORED = {
  skin: 'aqua',
  design_tokens: {
    'color.link': '#123456',
    radius: '8px',
    'dark:color.bg': '#0b0a1e',
    'recipe:brand': '#0e304f',
    accent: '#0af', // not a token path: free text from before the workspace
    'color.primary-hover': '#ff0000', // a derived token: not one a person overrides
    'dark:nothing.here': 'x',
  },
};
const RECIPE = { brand: '#0e304f', accent: '#6fb4d6', linkLight: '', linkDark: '#a9d8ef' };
const custom = (rest: Partial<Design> = {}): Design => ({ ...EMPTY, skin: CUSTOM, recipe: RECIPE, ...rest });

describe('a site’s stored design', () => {
  it('reads the skin, the overrides for every mode and for dark only, the recipe, and keeps what is none of them', () => {
    expect(fromSettings(STORED)).toEqual({
      skin: 'aqua',
      recipe: { brand: '#0e304f', accent: '', linkLight: '', linkDark: '' },
      tokens: { 'color.link': '#123456', radius: '8px' },
      darkTokens: { 'color.bg': '#0b0a1e' },
      other: { accent: '#0af', 'color.primary-hover': '#ff0000', 'dark:nothing.here': 'x' },
    });
    expect(fromSettings({})).toEqual(EMPTY);
  });

  it('writes a design back as the platform’s {name: text} map, the unused entries with it and empty overrides left out', () => {
    const design = fromSettings(STORED);
    expect(toSettings(design)).toEqual({
      skin: 'aqua',
      design_tokens: { 'color.link': '#123456', radius: '8px', 'dark:color.bg': '#0b0a1e', accent: '#0af', 'color.primary-hover': '#ff0000', 'dark:nothing.here': 'x' },
    });
    expect(toSettings({ ...design, tokens: { ...design.tokens, radius: '  ', 'space.3': ' 1.25rem ' } }).design_tokens).toMatchObject({ 'space.3': '1.25rem' });
    expect(toSettings({ ...design, tokens: { radius: '' } }).design_tokens).not.toHaveProperty('radius');
    for (const value of Object.values(toSettings(design).design_tokens)) expect(typeof value).toBe('string');
  });

  it('stores a custom skin as its recipe, and only while it is the skin in use', () => {
    const stored = toSettings(custom({ tokens: { radius: '8px' } }));
    expect(stored).toEqual({ skin: 'custom', design_tokens: { radius: '8px', 'recipe:brand': '#0e304f', 'recipe:accent': '#6fb4d6', 'recipe:link-dark': '#a9d8ef' } });
    expect(fromSettings(stored)).toEqual(custom({ tokens: { radius: '8px' } }));
    expect(toSettings({ ...custom(), skin: 'mint' })).toEqual({ skin: 'mint', design_tokens: {} });
  });

  it('survives the round trip, and knows a change from none', () => {
    const design = fromSettings(STORED);
    // The recipe's colour was stored under a built-in skin, where it is not written back: that alone differs.
    expect(sameStored(fromSettings(toSettings(design)), { ...design, recipe: EMPTY.recipe })).toBe(true);
    expect(sameStored(design, { ...design, recipe: RECIPE })).toBe(true); // a recipe in hand under a built-in skin is not stored
    expect(sameStored(design, { ...design, skin: 'mint' })).toBe(false);
    expect(sameStored(design, { ...design, darkTokens: {} })).toBe(false);
    expect(sameStored(design, { ...design, tokens: { radius: '8px', 'color.link': '#123456', 'space.3': '' } })).toBe(true);
  });

  it('takes a skin the design system does not have as no skin, and says which it was', () => {
    expect(fromSettings({ skin: 'dark' }).skin).toBe('');
    expect(strangerSkin({ skin: 'dark' })).toBe('dark');
    expect(strangerSkin({ skin: 'aqua' })).toBe('');
    expect(strangerSkin({ skin: 'custom' })).toBe('');
    expect(strangerSkin({})).toBe('');
  });
});

describe('the text typed for a token', () => {
  it('goes to the builder as typed, which reads a number, a weight, a font stack and an easing curve itself', () => {
    expect(overrideValue('color.primary', ' #0E304F ')).toBe('#0E304F');
    expect(overrideValue('space.3', '0.5rem')).toBe('0.5rem');
    expect(overrideValue('layer.modal', '1055')).toBe('1055');
    expect(overrideValue('font.weight.bold', 'bold')).toBe('bold');
    expect(overrideValue('font.sans', 'Inter, "Segoe UI", sans-serif')).toBe('Inter, "Segoe UI", sans-serif');
    expect(overrideValue('motion.ease.standard', 'cubic-bezier(0.3, 0, -.5, 1)')).toBe('cubic-bezier(0.3, 0, -.5, 1)');
    const built = build({ ...EMPTY, tokens: { 'layer.modal': '1055', 'font.weight.bold': '800', 'font.sans': 'Inter, "Segoe UI", sans-serif', 'motion.ease.standard': 'cubic-bezier(0.3, 0, -.5, 1)' } });
    expect(built.values.light).toMatchObject({ 'layer.modal': '1055', 'font.weight.bold': '800', 'font.sans': 'Inter, "Segoe UI", sans-serif', 'motion.ease.standard': 'cubic-bezier(0.3, 0, -0.5, 1)' });
  });

  it('is made into the two forms the builder does not read as text: a shadow’s layers, and CSS-only text for a length', () => {
    expect(overrideValue('shadow.md', '0 0.5rem 1rem rgba(0, 0, 0, 0.3), inset 0 1px 0 0 #fff')).toEqual([
      { color: 'rgba(0, 0, 0, 0.3)', offsetX: '0', offsetY: '0.5rem', blur: '1rem', spread: '0' },
      { color: '#fff', offsetX: '0', offsetY: '1px', blur: '0', spread: '0', inset: true },
    ]);
    expect(() => overrideValue('shadow.md', 'soft')).toThrow(/a shadow is/);
    // clamp() or a percentage is CSS a length cannot hold: it goes beside the token's own portable value.
    expect(overrideValue('text.h1', 'clamp(2.5rem, 5vw + 1rem, 4rem)')).toEqual({ value: '3rem', css: 'clamp(2.5rem, 5vw + 1rem, 4rem)' });
    expect(overrideValue('radius.circle', '40%')).toEqual({ value: '9999px', css: '40%' });
    expect(overrideValue('radius', 'calc(1rem - 2px)')).toEqual({ value: '0.375rem', css: 'calc(1rem - 2px)' });
    expect(build({ ...EMPTY, tokens: { 'text.h1': 'clamp(2.5rem, 5vw + 1rem, 4rem)' } }).css).toContain('--zer0-text-h1: clamp(2.5rem, 5vw + 1rem, 4rem);');
    // Anything else stays text for the builder to judge: a bare number is not a length, and is not passed off as CSS.
    expect(overrideValue('radius', '8')).toBe('8');
    expect(overrideValue('color.primary', 'rgb(1 2 3)')).toBe('rgb(1 2 3)'); // a function, but not a length's
  });

  it('is built by the design system for every type the catalogue has, as the catalogue itself prints it', () => {
    // Each editable token's own value, typed back in, builds to that value again — the fluid lengths included.
    const types = new Set<string>();
    for (const token of TOKENS.values()) {
      if (token.derived) continue;
      types.add(token.type);
      expect(problemWith(token.path, token.light), token.path).toBeNull();
      expect(build({ ...EMPTY, tokens: { [token.path]: token.light } }).values.light[token.path], token.path).toBe(token.light);
    }
    expect([...types].sort()).toEqual(['color', 'cubicBezier', 'dimension', 'duration', 'fontFamily', 'fontWeight', 'number', 'shadow']);
  });

  it('is refused in the builder’s own words, by where it was typed', () => {
    expect(problemWith('radius', '8')).toMatch(/^not a dimension: "8"\. Use px or rem/);
    expect(problemWith('color.primary', '#12')).toBe('not a colour: #12');
    expect(problemWith('layer.modal', 'top')).toBe('number expected, got "top"');
    expect(problemWith('motion.ease.standard', '0.2, 0, 1')).toBe('cubicBezier needs four numbers');
    expect(problemWith('shadow.md', 'soft')).toMatch(/^a shadow is "x y blur spread colour"/);
    expect(problemWith('radius', '   ')).toBeNull(); // empty is no override
    expect(problems({ ...EMPTY, tokens: { radius: '8', 'space.3': '1rem' }, darkTokens: { 'color.bg': 'navy' } })).toEqual({
      'tokens:radius': expect.stringContaining('not a dimension') as string,
      'darkTokens:color.bg': 'not a colour: navy',
    });
    expect(problems(custom({ recipe: { ...RECIPE, accent: '' } }))).toEqual({ recipe: 'a skin recipe needs a brand and an accent colour' });
    expect(problems({ ...EMPTY, recipe: { ...RECIPE, accent: '' } })).toEqual({}); // the recipe matters only while it is the skin in use
  });
});

describe('a design, built', () => {
  it('is the builder’s stylesheet for its skin and overrides', () => {
    const design: Design = { ...EMPTY, skin: 'aqua', tokens: { radius: '8px', 'layer.modal': '2000' }, darkTokens: { 'color.bg': '#0b0a1e' } };
    const built = build(design);
    expect(built.css).toBe(emitCss(source, { skin: 'aqua', tokens: treeFromFlat({ radius: '8px', 'layer.modal': 2000 }), darkTokens: treeFromFlat({ 'color.bg': '#0b0a1e' }) }));
    expect(built.css).toContain('--zer0-radius: 8px;');
    expect(built.values.light['color.bg']).toBe('#ffffff');
    expect(built.values.dark['color.bg']).toBe('#0b0a1e'); // dark only
    expect(built.values.dark.radius).toBe('8px'); // every mode
    expect(built.values.light['color.primary']).toBe('#00b4d8'); // the skin's
  });

  it('builds a custom skin from its recipe: the brand, the accent, and the links for each mode', () => {
    const built = build(custom());
    expect(built.values.light['color.primary']).toBe('#0e304f');
    expect(built.values.light['color.link']).toBe('#0e304f'); // empty: the brand colour
    expect(built.values.dark['color.link']).toBe('#a9d8ef');
    expect(built.values.light['color.on-primary']).toBe('#fff'); // picked for contrast
    expect(contrastVerdict(built.contrast)).toEqual({ passes: true, text: 'Contrast passes in light and dark' });
  });

  it('reports contrast for both modes in words, naming each failing pair', () => {
    const base = build(EMPTY);
    expect(contrastSentence('dark', build({ ...EMPTY, skin: 'aqua' }).contrast.dark)).toBe('Dark: all 10 pairs pass.');
    expect(contrastSentence('light', base.contrast.light)).toBe(
      'Light: 3 of 10 pairs fail — on-primary on primary is 3.98:1, needs 4.5:1; on-primary on primary-hover is 3.5:1, needs 4.5:1; on-primary on primary-active is 3.19:1, needs 4.5:1.',
    );
    expect(contrastVerdict(base.contrast)).toEqual({ passes: false, text: 'Contrast fails: 3 pairs in light, 5 pairs in dark' });
    expect(base.contrast).toEqual(catalog.base.contrast); // what the page builds is what the catalogue recorded
    // An override can break a pair: a dark link on a dark page.
    const broken = build({ ...EMPTY, skin: 'aqua', tokens: { 'color.link': '#123456' } });
    expect(contrastSentence('dark', broken.contrast.dark)).toBe('Dark: 2 of 10 pairs fail — link on bg is 1.21:1, needs 4.5:1; link on bg-elevated is 1.04:1, needs 4.5:1.');
  });

  it('says why when it cannot be built, instead of throwing at the screen', () => {
    expect(attempt({ ...EMPTY, tokens: { radius: '8' } })).toEqual({ error: expect.stringContaining('not a dimension') as string });
    expect(attempt(custom({ recipe: EMPTY.recipe })).error).toBe('a skin recipe needs a brand and an accent colour');
    expect(attempt(EMPTY).built?.css).toContain('--zer0-color-primary:');
  });

  it('is said in a line', () => {
    expect(summary(EMPTY)).toBe('No skin (the base tokens) · no token overrides');
    expect(summary(fromSettings(STORED))).toBe('Aqua skin · 3 token overrides, 1 in dark only');
    expect(summary(custom({ tokens: { radius: '8px' } }))).toBe('Custom skin · 1 token override');
  });
});

describe('what a site takes away', () => {
  it('zer0.design.json: the skin, the typed overrides, and the stylesheet to write', () => {
    const design: Design = { ...EMPTY, skin: 'aqua', tokens: { radius: '8px', 'layer.modal': '2000', 'font.sans': 'Inter, sans-serif' }, darkTokens: { 'color.bg': '#0b0a1e' } };
    expect(JSON.parse(designJson(design))).toEqual({
      skin: 'aqua',
      modes: ['light', 'dark'],
      defaultMode: 'auto',
      prefix: 'zer0',
      tokens: { radius: '8px', 'layer.modal': '2000', 'font.sans': 'Inter, sans-serif' }, // text: the tool reads it as the builder does
      darkTokens: { 'color.bg': '#0b0a1e' },
      outputs: { css: 'assets/css/site-tokens.css' }, // never a path the theme might ship
    });
    const plain = JSON.parse(designJson(EMPTY)) as Record<string, unknown>;
    expect(plain).not.toHaveProperty('skin');
    expect(plain).not.toHaveProperty('darkTokens');
    // The two forms made here go in as the builder takes them: a shadow's layers, and CSS-only text beside its portable value.
    expect((JSON.parse(designJson({ ...EMPTY, tokens: { 'text.h1': 'clamp(2rem, 5vw, 4rem)', 'shadow.md': '0 1px 2px #000' } })) as { tokens: unknown }).tokens).toEqual({
      'text.h1': { value: '3rem', css: 'clamp(2rem, 5vw, 4rem)' },
      'shadow.md': [{ color: '#000', offsetX: '0', offsetY: '1px', blur: '2px', spread: '0' }],
    });
    // A custom skin goes in whole, as the builder made it from the recipe.
    expect(JSON.parse(designJson(custom())) as { skin: unknown }).toMatchObject({ skin: { id: 'custom', extends: ['tint'], light: { color: { primary: { $value: { hex: '#0e304f' } } } } } });
  });

  it('a Jekyll site with a built-in skin: its theme_skin line, and only what the overrides change', () => {
    expect(jekyll({ ...EMPTY, skin: 'mint' })).toEqual({ config: 'theme_skin: "mint"\n', css: '' });
    expect(jekyll(EMPTY)).toEqual({ config: '', css: '' });
    const tokens = { 'color.link': '#123456', radius: '8px' };
    const darkTokens = { 'color.bg': '#0b0a1e' };
    const { config, css } = jekyll({ ...EMPTY, skin: 'aqua', tokens, darkTokens });
    expect(config).toBe('theme_skin: "aqua"\nuser_overrides: true\n');
    // It is the design system's own build of what the site changes from the skin its theme applies: unlayered, so it
    // outranks the theme's stylesheet; every value in full; no color-scheme of its own.
    const theirs = emitCss(source, { skin: 'aqua', against: 'aqua', emit: 'changes', literal: true, layer: false, colorScheme: false, tokens: treeFromFlat(tokens), darkTokens: treeFromFlat(darkTokens) });
    expect(css.startsWith(theirs)).toBe(true);
    // A dark-only override stays out of the light block: there the page colour is the theme's.
    expect(css).toMatch(/^:root, \[data-theme="light"\], \[data-bs-theme="light"\] \{\n {2}--zer0-color-link: #123456;\n {2}--zer0-radius: 8px;\n\}/);
    expect(css).not.toContain('@layer');
    expect(css).not.toContain('var(');
    expect(css).not.toMatch(/^\s*color-scheme:/m);
    // Only what the overrides change — the dark page colour takes the tint derived from it along — never the skin's own colours.
    const properties = [...new Set([...css.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]))];
    expect(properties.sort()).toEqual(['--zer0-color-bg', '--zer0-color-bg-elevated', '--zer0-color-link', '--zer0-radius']);
    // And, beyond the package's build, the dark values once more at the weight of the theme's skin-and-mode rules.
    expect(css.slice(theirs.length)).toBe(
      '/* The theme sets a skin’s dark values under the skin and the mode together: say these at that weight. */\n' +
        '[data-theme-skin][data-theme="dark"], [data-theme-skin][data-bs-theme="dark"] {\n' +
        '  --zer0-color-bg: #0b0a1e;\n  --zer0-color-bg-elevated: color-mix(in srgb, #00b4d8 10%, #0b0a1e);\n  --zer0-color-link: #123456;\n  --zer0-radius: 8px;\n}\n',
    );
  });

  it('a Jekyll site on a design-system skin the theme does not ship: no theme_skin line, and the skin’s colours in the file', () => {
    for (const skin of ['primer', 'bashos']) {
      const { config, css } = jekyll({ ...EMPTY, skin });
      expect(config, skin).not.toMatch(/^theme_skin:/m);
      expect(config, skin).toMatch(/^# The theme does not ship the .+ skin/m);
      expect(config, skin).toMatch(/^user_overrides: true$/m);
      expect(css, skin).toContain('--zer0-color-primary:');
    }
    expect(jekyll({ ...EMPTY, skin: 'aqua' }).config).toBe('theme_skin: "aqua"\n');
  });

  it('a Jekyll site with a custom skin: no theme_skin line, and the skin’s colours in the file', () => {
    const { config, css } = jekyll(custom());
    expect(config).not.toMatch(/^theme_skin:/m);
    expect(config).toMatch(/^# A custom skin is not one of the theme’s/);
    expect(config).toMatch(/^user_overrides: true$/m);
    expect(css).toContain('--zer0-color-primary: #0e304f;');
    expect(css).toContain('--zer0-color-primary-rgb: 14, 48, 79;'); // the companion the theme's focus ring reads
    expect(css).toContain('--zer0-color-link: #a9d8ef;'); // dark
    expect(css).toContain('--zer0-color-bg-elevated: color-mix(in srgb, #0e304f 10%, #ffffff);'); // the tint the skin derives, in full
    expect(css).not.toContain('--zer0-radius'); // nothing the skin does not change
  });
});

describe('the specimen', () => {
  const page = specimen(build({ ...EMPTY, skin: 'aqua' }).css, 'dark', 'n0nce');

  it('is a document in the mode asked for, styled by the generated stylesheet under the page’s nonce', () => {
    expect(page).toMatch(/^<!doctype html>\n<html lang="en" data-theme="dark">/);
    expect(page.match(/<style nonce="n0nce">/g)).toHaveLength(2);
    expect(page).toContain('--zer0-color-primary: #00b4d8;');
    expect(specimen('', 'light')).toContain('<html lang="en" data-theme="light">');
    expect(specimen('', 'light')).not.toContain('nonce');
    for (const part of ['<h1>', '<a href=', '<button', 'class="card"', '<pre><code>', '<code>', '<input', 'class="focus"', 'class="callout"']) expect(page, part).toContain(part);
    expect(page).not.toContain('<script');
    // Its controls are drawn in each state, not operated: none is a stop on the studio's keyboard path.
    const controls = page.match(/<(a|button|input)\b[^>]*>/g) ?? [];
    expect(controls).toHaveLength(9);
    for (const control of controls) expect(control).toContain('tabindex="-1"');
  });

  it('names only custom properties the stylesheet declares, and holds no colour of its own', () => {
    const [tokens = '', rules = ''] = [...page.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1] ?? '');
    const declared = new Set([...tokens.matchAll(/(--zer0-[\w-]+):/g)].map((m) => m[1]));
    const used = [...rules.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]);
    expect(used.length).toBeGreaterThan(40);
    for (const name of used) expect(declared.has(name), name).toBe(true);
    expect(rules).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\b(white|black|red|blue|gray|grey|transparent)\b/i);
  });

  it('cannot be closed early by a value: a < in the stylesheet is written as its escape', () => {
    const hostile = build({ ...EMPTY, tokens: { 'font.sans': '</style><img src=x>' } }).css;
    expect(hostile).toContain('</style>');
    const framed = specimen(hostile, 'light');
    expect(framed.match(/<\/style>/g)).toHaveLength(2);
    expect(framed).not.toContain('<img');
    expect(framed).toContain('\\3c /style>');
  });
});
