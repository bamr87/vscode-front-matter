// @vitest-environment node
// The vendored design-system files are the package's, byte for byte (ADR
// 0011): every file under vendor/ is named in the lock file with the checksum
// it was vendored at, a stamped stylesheet or module still verifies against
// its own stamp, and the lock, the source and the catalogue are one version.
// An edited copy — or a file dropped in beside them — fails here; the way to
// change one is `zer0-design vendor` (README.md).
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { catalog, COMPAT, emitCss, source } from '../src';

const VENDOR = fileURLToPath(new URL('../vendor/', import.meta.url));
const LOCK = 'zer0-design.lock.json';
const STAMP = /^\/\*! (zer0-[a-z-]+) v(\d+\.\d+\.\d+) \| ([^|]+) \| sha256:([0-9a-f]{64}) \| [^*]*\*\/\n/;

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');
const read = (dir: string, file: string) => readFileSync(join(dir, file), 'utf8');

function filesUnder(dir: string, root = dir): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesUnder(join(dir, entry.name), root) : [relative(root, join(dir, entry.name))],
  );
}

interface Lock {
  kit: string;
  version: string;
  files: Record<string, string>;
}

/** What is wrong with a vendored directory, as sentences; none when it is the package's own. */
function problems(dir: string): string[] {
  const lock = JSON.parse(read(dir, LOCK)) as Lock;
  const found = filesUnder(dir).filter((file) => file !== LOCK);
  const out: string[] = [];
  for (const file of found) if (!(file in lock.files)) out.push(`${file} is not in ${LOCK}`);
  for (const [file, sum] of Object.entries(lock.files)) {
    if (!found.includes(file)) out.push(`${file} is in ${LOCK} but missing`);
    else if (sha256(read(dir, file)) !== sum) out.push(`${file} no longer matches ${LOCK}`);
  }
  for (const file of found.filter((name) => /\.(css|mjs)$/.test(name))) {
    const text = read(dir, file);
    const stamp = STAMP.exec(text);
    if (!stamp) out.push(`${file} has no stamp`);
    else if (stamp[2] !== lock.version || stamp[3]?.trim() !== file) out.push(`${file} is stamped as ${stamp[3]?.trim()} v${stamp[2]}`);
    else if (sha256(text.slice(stamp[0].length)) !== stamp[4]) out.push(`${file} was edited after it was generated`);
  }
  return out;
}

describe('@zer0/design', () => {
  it('holds the vendored files exactly as the lock file names them', () => {
    expect(problems(VENDOR)).toEqual([]);
  });

  it('fails an edited copy, an edited lock and a file nobody vendored', () => {
    const copy = mkdtempSync(join(tmpdir(), 'zer0-design-'));
    const lock = JSON.parse(read(VENDOR, LOCK)) as Lock;
    writeFileSync(join(copy, LOCK), JSON.stringify(lock));
    for (const file of Object.keys(lock.files).filter((name) => !name.includes('/'))) writeFileSync(join(copy, file), read(VENDOR, file));
    expect(problems(copy)).toEqual(['compat/zer0-cms-tokens.css is in zer0-design.lock.json but missing']);

    // A value changed by hand: the lock no longer matches. Changing the lock to match still leaves the stamp.
    const edited = read(VENDOR, 'zer0-tokens.mjs').replace('export function emitCss', 'export function  emitCss');
    writeFileSync(join(copy, 'zer0-tokens.mjs'), edited);
    expect(problems(copy)).toContain('zer0-tokens.mjs no longer matches zer0-design.lock.json');
    writeFileSync(join(copy, LOCK), JSON.stringify({ ...lock, files: { ...lock.files, 'zer0-tokens.mjs': sha256(edited) } }));
    expect(problems(copy)).toContain('zer0-tokens.mjs was edited after it was generated');

    writeFileSync(join(copy, 'extra.json'), '{}');
    expect(problems(copy)).toContain('extra.json is not in zer0-design.lock.json');
  });

  it('is one version: the lock, the token source and the catalogue', () => {
    const lock = JSON.parse(read(VENDOR, LOCK)) as Lock;
    expect(lock.kit).toBe('zer0-tokens');
    expect(source.version).toBe(lock.version);
    expect(catalog.version).toBe(lock.version);
    expect(catalog.skins.map((skin) => skin.id)).toEqual(Object.keys(source.skins));
  });

  it('rebuilds the stamped token file @zer0/tokens imports, from the vendored source with the vendored builder', () => {
    const css = read(VENDOR, 'compat/zer0-cms-tokens.css');
    expect(css.slice(css.indexOf('\n') + 1)).toBe(emitCss(source, COMPAT['zer0-cms']?.options));
  });
});
