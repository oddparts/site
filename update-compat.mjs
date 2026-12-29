// Adds a ubitofu release's compatibility list to data/unifi-compat.json, or the
// versions its nightly tests last passed on:
//   node update-compat.mjs v0.12.0
//   node update-compat.mjs nightly
import { readFile, writeFile } from 'node:fs/promises';
import { compatibility } from './build.mjs';

const tag = process.argv[2];
const nightly = tag === 'nightly';
if (!nightly && !/^v\d+\.\d+\.\d+$/.test(tag ?? '')) throw new Error('usage: node update-compat.mjs vX.Y.Z|nightly');
const path = nightly ? 'main/compat.json' : `${tag}/internal/compat/compat.json`;
const response = await fetch(`https://raw.githubusercontent.com/oddparts/ubitofu/${path}`);
if (!response.ok) throw new Error(`${response.url}: HTTP ${response.status}`);
const list = await response.json();
const newest = nightly ? list : [{ ubitofu: tag.slice(1), list }];
const file = `${import.meta.dirname}/data/unifi-compat.json`;
// Only releases stay: an unreleased row is replaced by whatever comes next.
const older = JSON.parse(await readFile(file, 'utf8')).filter(({ ubitofu }) => /^\d+\.\d+\.\d+$/.test(ubitofu) && ubitofu !== tag.slice(1));
const releases = [...newest, ...older];
compatibility(releases);
await writeFile(file, `${JSON.stringify(releases, null, 2)}\n`);
