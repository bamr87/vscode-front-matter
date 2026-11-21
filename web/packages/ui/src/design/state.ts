// A site's design as the Design workspace holds it, and everything the
// workspace computes from it — with no React in it, so each rule is a function
// a test calls (test/design-state.test.ts):
//
//   - the stored shape: a site's `skin` and `design_tokens` (the platform's
//     {name: text} map) read into a Design and written back, losing nothing;
//   - the text a person types for a token, as the value the design-system
//     builder takes (it parses text itself; a shadow and CSS-only text for a
//     length are the two forms made here), and the builder's check of it;
//   - the build: the token stylesheet, each token's value and the contrast
//     report in light and dark, or the builder's reason it could not;
//   - what a site takes away: zer0.design.json, and a Jekyll site's
//     `_config.yml` lines and `assets/css/user-overrides.css`.
//
// The builder, the token source and the catalogue are @zer0/design's (the
// vendored design-system token package, ADR 0011); nothing here holds a value.
import {
  catalog,
  checkContrast,
  declarations,
  DEFAULT_PREFIX,
  emitCss,
  flatValues,
  formatCss,
  resolveTheme,
  skinFromRecipe,
  source,
  treeFromFlat,
  validateOverride,
  type CatalogToken,
  type ContrastResult,
  type Mode,
  type Skin,
  type TokenTree,
} from '@zer0/design';

/** Overrides as a person keeps them: a token's path to the text typed for it. */
export type Flat = Record<string, string>;

export const MODES: readonly Mode[] = ['light', 'dark'];

/** The few colours a brand skin is made from (the builder's `skinFromRecipe`). */
export interface Recipe {
  brand: string;
  accent: string;
  linkLight: string;
  linkDark: string;
}

export interface Design {
  /** '' for the base tokens, a built-in skin's id, or `custom` for the recipe's. */
  skin: string;
  recipe: Recipe;
  /** Overrides in every mode. */
  tokens: Flat;
  /** Overrides in dark only. */
  darkTokens: Flat;
  /** Stored entries that are neither: kept on save, shown, and removed only on the person's word. */
  other: Flat;
}

export const CUSTOM = 'custom';
export const EMPTY: Design = { skin: '', recipe: { brand: '', accent: '', linkLight: '', linkDark: '' }, tokens: {}, darkTokens: {}, other: {} };

/** Every public token of the design system, by path. */
export const TOKENS: ReadonlyMap<string, CatalogToken> = new Map(catalog.categories.flatMap((category) => category.tokens).map((token) => [token.path, token]));
const BUILT_IN: readonly string[] = catalog.skins.map((skin) => skin.id);
export const isBuiltIn = (skin: string) => BUILT_IN.includes(skin);
/** The design system's skins the Jekyll theme ships, so `theme_skin: <id>` works on a theme site. */
const THEME_SHIPS: readonly string[] = catalog.skins.filter((skin) => skin.jekyll).map((skin) => skin.id);
export const themeShips = (skin: string) => THEME_SHIPS.includes(skin);
/** A token a person may override: a public one that is not derived from others. */
const editable = (path: string) => TOKENS.get(path)?.derived === false;

// ── The stored shape (ADR 0011 decision 6) ───────────────────────────────────
// `skin` is a built-in id, `custom` or empty. In `design_tokens`, a token's
// path is its override in every mode, `dark:<path>` its override in dark only,
// and `recipe:<name>` a colour of the custom skin; every value is text.
const DARK = 'dark:';
const RECIPE = 'recipe:';
const RECIPE_KEYS: Record<string, keyof Recipe> = { brand: 'brand', accent: 'accent', 'link-light': 'linkLight', 'link-dark': 'linkDark' };

export interface StoredDesign {
  skin?: string;
  design_tokens?: Flat;
}

export function fromSettings(stored: StoredDesign): Design {
  const design: Design = { skin: '', recipe: { ...EMPTY.recipe }, tokens: {}, darkTokens: {}, other: {} };
  for (const [key, value] of Object.entries(stored.design_tokens ?? {})) {
    const colour = key.startsWith(RECIPE) ? RECIPE_KEYS[key.slice(RECIPE.length)] : undefined;
    if (colour) design.recipe[colour] = value;
    else if (key.startsWith(DARK) && editable(key.slice(DARK.length))) design.darkTokens[key.slice(DARK.length)] = value;
    else if (editable(key)) design.tokens[key] = value;
    else design.other[key] = value;
  }
  const skin = stored.skin ?? '';
  design.skin = skin === CUSTOM || isBuiltIn(skin) ? skin : '';
  return design;
}

/** A stored skin that is not one of the design system's (free text from before the workspace): saving replaces it. */
export const strangerSkin = (stored: StoredDesign): string => (fromSettings(stored).skin === (stored.skin ?? '') ? '' : (stored.skin ?? ''));

export function toSettings(design: Design): { skin: string; design_tokens: Flat } {
  const kept = (flat: Flat, prefix = '') =>
    Object.entries(flat)
      .filter(([, text]) => text.trim())
      .map(([path, text]) => [prefix + path, text.trim()] as const);
  // The recipe is the custom skin's: stored with it, and dropped when a built-in skin is chosen.
  const recipe = design.skin === CUSTOM ? kept(Object.fromEntries(Object.entries(RECIPE_KEYS).map(([name, key]) => [name, design.recipe[key]])), RECIPE) : [];
  return { skin: design.skin, design_tokens: Object.fromEntries([...Object.entries(design.other), ...kept(design.tokens), ...kept(design.darkTokens, DARK), ...recipe]) };
}

/** Whether two designs are stored alike (so nothing is unsaved). */
export const sameStored = (a: Design, b: Design) => JSON.stringify(sorted(toSettings(a))) === JSON.stringify(sorted(toSettings(b)));
const sorted = (stored: { skin: string; design_tokens: Flat }) => [stored.skin, Object.entries(stored.design_tokens).sort(([a], [b]) => a.localeCompare(b))];

// ── The text a person types, as the value the builder takes ──────────────────
// The builder reads text itself wherever it is unambiguous — a colour, a
// length, a time, a number, a weight, a font stack, an easing curve — so text
// goes to it as typed. Two things it takes in another form are made here: a
// shadow, which it takes as layers, and CSS-only text for a length (clamp(),
// a percentage), which it takes beside a portable value.

/** Split on a separator outside parentheses and quotes, so the commas inside a colour function do not split a shadow's layers. */
function split(text: string, separator: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let quote = '';
  let start = 0;
  [...text].forEach((char, at) => {
    if (quote) quote = char === quote ? '' : quote;
    else if (char === '"' || char === "'") quote = char;
    else if (char === '(') depth++;
    else if (char === ')') depth--;
    else if (char === separator && depth === 0) {
      out.push(text.slice(start, at));
      start = at + 1;
    }
  });
  return [...out, text.slice(start)].map((part) => part.trim()).filter(Boolean);
}

/** `[inset] x y [blur [spread]] colour`, the colour last, as the catalogue prints a shadow. */
function shadowLayer(text: string) {
  const parts = split(text, ' ');
  const inset = parts[0] === 'inset';
  if (inset) parts.shift();
  const color = parts.pop();
  const [offsetX, offsetY, blur = '0', spread = '0'] = parts;
  if (!color || !offsetX || !offsetY || parts.length > 4) throw new Error('a shadow is "x y blur spread colour" (blur and spread optional, the colour last); commas separate layers');
  return { color, offsetX, offsetY, blur, spread, ...(inset ? { inset } : {}) };
}

/** Text a length cannot hold as a plain value: a CSS function, or a percentage. */
const cssOnly = (text: string) => /^[a-z-]+\(.*\)$/is.test(text) || /^-?[\d.]+%$/.test(text);

/** The design system's own tokens, resolved once: where a token's portable value is read from. */
const BASE = resolveTheme(source);

/**
 * The value the builder takes for the text typed for a token. A shadow is its
 * layers. CSS-only text for a length goes beside a portable value, which a
 * person typing CSS does not give: the token's own, as the design system holds
 * it for a platform without CSS. Everything else is the text.
 */
export function overrideValue(path: string, text: string): unknown {
  const value = text.trim();
  const type = TOKENS.get(path)?.type;
  if (type === 'shadow') return split(value, ',').map(shadowLayer);
  if (type === 'dimension' && cssOnly(value)) return { value: formatCss(type, BASE.get(path)?.value), css: value };
  return value;
}

const valueMap = (flat: Flat): Record<string, unknown> =>
  Object.fromEntries(
    Object.entries(flat)
      .filter(([, text]) => text.trim())
      .map(([path, text]) => [path, overrideValue(path, text)]),
  );
const tree = (flat: Flat): TokenTree => treeFromFlat(valueMap(flat));

// ── The build ────────────────────────────────────────────────────────────────

/** The skin the builder takes: none, a built-in id, or the recipe's (which throws while the recipe has no brand or accent). */
export function skinOf(design: Design): string | (Skin & { id: string }) | null {
  if (design.skin !== CUSTOM) return design.skin || null;
  const { brand, accent, linkLight, linkDark } = design.recipe;
  const link = { ...(linkLight.trim() ? { light: linkLight.trim() } : {}), ...(linkDark.trim() ? { dark: linkDark.trim() } : {}) };
  return { id: CUSTOM, ...skinFromRecipe({ brand: brand.trim(), accent: accent.trim(), link }) };
}

const optionsOf = (design: Design) => ({ skin: skinOf(design), tokens: tree(design.tokens), darkTokens: tree(design.darkTokens) });

export interface Built {
  /** The token stylesheet: every token as a custom property, the skin and the overrides built in, light and dark. */
  css: string;
  /** Each token's value as CSS text, by path, in each mode. */
  values: Record<Mode, Record<string, string>>;
  /** WCAG AA for the text and surface pairs every theme keeps readable, in each mode. */
  contrast: Record<Mode, ContrastResult[]>;
}

/** Build a design; throws the builder's reason when a value cannot be built. */
export function build(design: Design): Built {
  const options = optionsOf(design);
  const theme = (mode: Mode) => resolveTheme(source, { ...options, mode });
  const themes = { light: theme('light'), dark: theme('dark') };
  const texts = (mode: Mode) => Object.fromEntries(Object.entries(flatValues(themes[mode])).map(([path, token]) => [path, token.value]));
  return {
    css: emitCss(source, options),
    values: { light: texts('light'), dark: texts('dark') },
    contrast: { light: checkContrast(themes.light), dark: checkContrast(themes.dark) },
  };
}

const reason = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** `build`, as a result: what was built, or why not. */
export function attempt(design: Design): { built: Built; error?: undefined } | { built?: undefined; error: string } {
  try {
    return { built: build(design) };
  } catch (error) {
    return { error: reason(error) };
  }
}

/** Why the text typed for one token cannot be built, or null: the builder's own check of that one override. */
export function problemWith(path: string, text: string): string | null {
  if (!text.trim()) return null;
  try {
    const checked = validateOverride(source, path, overrideValue(path, text));
    return checked.ok ? null : checked.error;
  } catch (error) {
    return reason(error); // a shadow that is not layers: said here, before the builder sees it
  }
}

/** Why the custom skin's recipe cannot be built, or null. */
export function problemWithRecipe(recipe: Recipe): string | null {
  try {
    resolveTheme(source, { skin: skinOf({ ...EMPTY, skin: CUSTOM, recipe }) });
    return null;
  } catch (error) {
    return reason(error);
  }
}

/** Every value of a design that cannot be built, by where it is: `tokens:<path>`, `darkTokens:<path>` or `recipe`. */
export function problems(design: Design): Record<string, string> {
  const found: [string, string | null][] = [
    ...Object.entries(design.tokens).map(([path, text]) => [`tokens:${path}`, problemWith(path, text)] as [string, string | null]),
    ...Object.entries(design.darkTokens).map(([path, text]) => [`darkTokens:${path}`, problemWith(path, text)] as [string, string | null]),
    ['recipe', design.skin === CUSTOM ? problemWithRecipe(design.recipe) : null],
  ];
  return Object.fromEntries(found.filter((entry): entry is [string, string] => entry[1] !== null));
}

// ── In words ─────────────────────────────────────────────────────────────────

export const skinLabel = (skin: string) => (skin === CUSTOM ? 'Custom skin' : (catalog.skins.find((s) => s.id === skin)?.label ?? 'Base tokens'));

const count = (n: number, one: string, many: string) => `${n === 0 ? 'no' : n} ${n === 1 ? one : many}`;
const overridden = (flat: Flat) => Object.values(flat).filter((text) => text.trim()).length;

/** A design in a line: its skin and how many tokens it overrides. */
export function summary(design: Design): string {
  const dark = overridden(design.darkTokens);
  const every = overridden(design.tokens);
  const skin = design.skin ? `${skinLabel(design.skin)}${design.skin === CUSTOM ? '' : ' skin'}` : 'No skin (the base tokens)';
  return `${skin} · ${count(every + dark, 'token override', 'token overrides')}${dark ? `, ${dark} in dark only` : ''}`;
}

/** Whether a design is readable in both modes, and the verdict in words: which mode fails, and by how many pairs. */
export function contrastVerdict(contrast: Record<Mode, ContrastResult[]>): { passes: boolean; text: string } {
  const failing = MODES.map((mode) => [mode, contrast[mode].filter((result) => !result.pass).length] as const).filter(([, n]) => n > 0);
  if (failing.length === 0) return { passes: true, text: 'Contrast passes in light and dark' };
  return { passes: false, text: `Contrast fails: ${failing.map(([mode, n]) => `${n} ${n === 1 ? 'pair' : 'pairs'} in ${mode}`).join(', ')}` };
}

/** A mode's contrast report as a sentence that names each failing pair and its ratio. */
export function contrastSentence(mode: Mode, results: ContrastResult[]): string {
  const failing = results.filter((result) => !result.pass);
  const name = mode === 'light' ? 'Light' : 'Dark';
  if (failing.length === 0) return `${name}: all ${results.length} pairs pass.`;
  return `${name}: ${failing.length} of ${results.length} pairs fail — ${failing.map((f) => `${f.id} is ${f.ratio}:1, needs ${f.min}:1`).join('; ')}.`;
}

// ── What a site takes away ───────────────────────────────────────────────────

/** `zer0.design.json`: the design as the design system's own tool builds it (`zer0-design build`). */
export function designJson(design: Design): string {
  const skin = skinOf(design);
  const dark = valueMap(design.darkTokens);
  const config = {
    ...(skin ? { skin } : {}),
    modes: MODES,
    defaultMode: 'auto',
    prefix: DEFAULT_PREFIX,
    tokens: valueMap(design.tokens),
    ...(Object.keys(dark).length ? { darkTokens: dark } : {}),
    // Not `zer0-tokens.css`: a site file at a path the theme might ship one day would shadow the theme's.
    outputs: { css: 'assets/css/site-tokens.css' },
  };
  return `${JSON.stringify(config, null, 2)}\n`;
}

/**
 * What a Jekyll site on the theme takes: the `_config.yml` lines and the body
 * of `assets/css/user-overrides.css`, which the theme loads last when
 * `user_overrides` is on. The theme's own stylesheet declares every token
 * already, so the file is the design system's build of only what this design
 * changes (`emit: "changes"`): against the skin `theme_skin` names when the
 * theme ships it, and against the bare base for any other skin (a custom one,
 * or a design-system skin such as primer the theme does not have) — its
 * colours are then in the file too, and the site keeps its `theme_skin`.
 * Unlayered and with every value in full, as the package asks of a file that
 * sits over the theme's.
 *
 * One thing the build does not do: the theme sets a skin's dark values under
 * the skin and the mode together, which outranks a plain dark rule, so the
 * dark values this design changes are said once more at that weight.
 */
export function jekyll(design: Design): { config: string; css: string } {
  const options = optionsOf(design);
  const ships = themeShips(design.skin);
  const against = ships ? design.skin : null;
  let css = emitCss(source, { ...options, emit: 'changes', against, literal: true, layer: false, colorScheme: false });
  if (css) {
    const inDark = (opts: { skin: string | Skin | null; tokens?: TokenTree; darkTokens?: TokenTree }) =>
      new Map(declarations(resolveTheme(source, { ...opts, mode: 'dark' }), { literal: true }).map(([name, value]) => [name, value] as const));
    const theirs = inDark({ skin: against });
    const changed = [...inDark(options)].filter(([name, value]) => theirs.get(name) !== value).map(([name, value]) => `  ${name}: ${value};`);
    if (changed.length) {
      css +=
        '/* The theme sets a skin’s dark values under the skin and the mode together: say these at that weight. */\n' +
        `[data-theme-skin][data-theme="dark"], [data-theme-skin][data-bs-theme="dark"] {\n${changed.join('\n')}\n}\n`;
    }
  }
  const lines = [
    ships ? `theme_skin: "${design.skin}"` : '',
    design.skin === CUSTOM ? '# A custom skin is not one of the theme’s: keep the site’s theme_skin; user-overrides.css sets its colours over it.' : '',
    design.skin && design.skin !== CUSTOM && !ships
      ? `# The theme does not ship the ${skinLabel(design.skin)} skin: keep the site’s theme_skin; user-overrides.css sets its colours over it.`
      : '',
    css ? 'user_overrides: true' : '',
  ].filter(Boolean);
  return { config: lines.length ? `${lines.join('\n')}\n` : '', css };
}
