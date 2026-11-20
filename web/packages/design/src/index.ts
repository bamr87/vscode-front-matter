// @zer0/design — the design-system token package (ADR 0011) as the rest of
// web/ imports it: the builder (every function of the vendored module, with
// its types), the token source it builds from, and the catalogue a design UI
// lists tokens and skins from. Everything under ../vendor/ is a stamped file
// written by `zer0-design vendor` and never edited here (README.md says how to
// update it; test/vendor.test.ts fails on an edited copy). This is the only
// file that imports from it.
import catalogJson from '../vendor/catalog.json';
import sourceJson from '../vendor/source.json';
import type { Catalog, Source } from '../vendor/zer0-tokens.mjs';

export * from '../vendor/zer0-tokens.mjs';

/** The whole token source: the base tokens, the dark mode, the shared sets and every built-in skin. */
export const source: Source = sourceJson;

/** Every public token by category with its light and dark value, and every built-in skin with its swatches, its contrast report and whether the Jekyll theme ships it. */
export const catalog: Catalog = catalogJson;
