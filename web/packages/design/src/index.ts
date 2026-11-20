// @zer0/design — the design-system token package (ADR 0011) as the rest of
// web/ imports it: the builder (every function of the vendored module, with
// its types), the token source it builds from, and the catalogue a design UI
// lists tokens and skins from. Everything under ../vendor/ is a stamped file
// written by `zer0-design vendor` and never edited here (README.md says how to
// update it; test/vendor.test.ts fails on an edited copy). The builder is
// reached through this package's own `./builder` export because its
// declaration file is not named for its module: the export pairs the two.
import type { Catalog, Source } from '@zer0/design/builder';

import catalogJson from '../vendor/catalog.json';
import sourceJson from '../vendor/source.json';

export * from '@zer0/design/builder';

/** The whole token source: the base tokens, the dark mode, the shared sets and every built-in skin. */
export const source: Source = sourceJson;

/** Every public token by category with its light and dark value, and every built-in skin with its swatches and contrast report. */
export const catalog: Catalog = catalogJson;
