# `@zer0/design` — the design-system token package, vendored

> The fleet's design tokens as this repository consumes them: the stamped files of zer0-mistakes' framework-neutral token package under `vendor/`, the lock file that holds each to its checksum, and one module that re-exports the builder, the token source and the catalogue with types.

The decision is [ADR 0011](../../../docs/adr/0011-design-system-tokens.md) (proposed): the token package is the one part of zer0-mistakes this repository depends on, and only as files it never edits. The Jekyll theme itself — layouts, includes, Sass — stays out ([`AGENTS.md`](../../../AGENTS.md) § What an agent must not do).

## What is here

| Path | What it is |
|---|---|
| `vendor/zer0-tokens.mjs` | The whole builder as one ES module with no dependency and no Node API, so it runs in the studio and in the extension's webviews: `emitCss` (every token, or with `emit: "changes"` only what differs from a skin a page already has), `resolveTheme`, `validateOverride` (one value, as a person types it), `checkContrast`, `skinFromRecipe`, `treeFromFlat` and the rest. Stamped. |
| `vendor/zer0-tokens.d.mts` | Its types, named for the module, so `src/index.ts` imports the pair directly. |
| `vendor/source.json` | The token source: the base tokens, the dark mode, the shared sets and the nine built-in skins, in the W3C Design Tokens format. |
| `vendor/catalog.json` | What a design UI lists without resolving anything: every public token by category with its light and dark value and whether it is derived, and every skin with swatches, its contrast report and whether the Jekyll theme ships it (`jekyll`). |
| `vendor/compat/zer0-cms-tokens.css` | The `primer` skin under this repository's names (`--zer0-bg`, `--zer0-text`, …), one `light-dark()` pair per colour. `@zer0/tokens` imports it. Stamped. |
| `vendor/zer0-design.lock.json` | The package's version and the SHA-256 of each file above as it was vendored. |
| `src/index.ts` | `@zer0/design`: everything the builder exports, plus `source` and `catalog`, typed. The only file that imports from `vendor/`. |
| `test/vendor.test.ts` | Every vendored file is in the lock at its checksum, every stamped file still verifies against its stamp, nothing unlisted sits beside them, and the vendored builder rebuilds the compatibility stylesheet byte for byte from the vendored source. |

Other packages import `@zer0/design` (the builder and the data) or `@zer0/design/cms-tokens.css` (the stylesheet), never a path under `vendor/`.

## Where it came from

`packages/tokens/dist/` of [bamr87/zer0-mistakes](https://github.com/bamr87/zer0-mistakes), package `@bamr87/zer0-tokens` 0.2.0, written by that repository's `zer0-design vendor`. It was read from the theme's local branch `feat/universal-design-system` at commit `30dcec14` on 2026-11-20 — the fourth vendoring that day: 0.1.0 at `02a80f42a095` and at `b672d297644f`, then 0.2.0 at `5165604bb267`, which named the declaration file for its module, parses overrides given as text, validates one override, marks the skins the Jekyll theme ships and writes a site's dark values at the weight of the theme's skin rule, and 0.2.0 again at `30dcec14`, where a dark-only override is written in the dark block only. The branch is not merged there yet and the package is not in a registry (ADR 0011, open decision DS1). The contract is the package's own `README.md`.

## Updating it

Never edit a file under `vendor/`: a stamped file that changed after it was generated is a fork, and three checks say so — `test/vendor.test.ts`, the repository's gate (`python3 tools/check_absorption.py`, which lets the two files that name the theme through only at their locked checksums) and the package's own `zer0-design check`. A value changes in the package's source, by a pull request on the theme's repository; then, with a checkout of it beside this one:

```bash
cd web/packages/design
rm -r vendor      # the lock file keeps an entry it once had, so start from nothing
node <zer0-mistakes>/packages/cli/zer0-design.mjs vendor vendor zer0-tokens.mjs zer0-tokens.d.mts source.json catalog.json compat/zer0-cms-tokens.css
node <zer0-mistakes>/packages/cli/zer0-design.mjs check --no-contrast vendor      # stamps and the lock agree
cd ../.. && npm run typecheck && npx vitest run packages/design packages/tokens packages/ui/test/design.test.tsx packages/ui/test/design-state.test.ts
```

Read the diff of `vendor/`: it is the design change. A changed value in `compat/zer0-cms-tokens.css` changes how the studio looks, and `packages/tokens/test/tokens.test.ts` fails until its recorded values (`packages/tokens/test/baseline.json`) are changed on purpose in the same commit.
