// Adds a ubitofu release's compatibility list to data/unifi-compat.json, or the
// versions its nightly tests last passed on:
//   node update-compat.mjs v0.12.0
//   node update-compat.mjs nightly
import { readFile, writeFile } from 'node:fs/promises';
import { compatibility } from './build.mjs';

// A release replaces its own row, and every new list replaces the nightly ones.
export function update(rows, tag, fetched) {
  const older = rows.map((row) => ({ ...row, ubitofu: row.ubitofu.replace(/^v/, '') })).filter(({ ubitofu, nightly }) => !nightly && /^\d+\.\d+\.\d+$/.test(ubitofu) && ubitofu !== tag.slice(1));
  // A tagged commit's nightly carries the release's version, so mark where it came from.
  const newest = tag === 'nightly'
    ? fetched.map((row) => ({ ...row, nightly: true }))
    : [{ ubitofu: tag.slice(1), list: fetched }];
  const releases = [...newest, ...older];
  compatibility(releases);
  return releases;
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const tag = process.argv[2];
  const nightly = tag === 'nightly';
  if (!nightly && !/^v\d+\.\d+\.\d+$/.test(tag ?? '')) throw new Error('usage: node update-compat.mjs vX.Y.Z|nightly');
  const path = nightly ? 'main/compat.json' : `${tag}/internal/compat/compat.json`;
  const response = await fetch(`https://raw.githubusercontent.com/oddparts/ubitofu/${path}`);
  if (!response.ok) throw new Error(`${response.url}: HTTP ${response.status}`);
  const file = `${import.meta.dirname}/data/unifi-compat.json`;
  const rows = update(JSON.parse(await readFile(file, 'utf8')), tag, await response.json());
  await writeFile(file, `${JSON.stringify(rows, null, 2)}\n`);
}
