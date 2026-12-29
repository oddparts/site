// Adds a ubitofu release's compatibility list to data/unifi-compat.json:
//   node update-compat.mjs v0.12.0
import { readFile, writeFile } from 'node:fs/promises';
import { compatibility } from './build.mjs';

const tag = process.argv[2];
if (!/^v\d+\.\d+\.\d+$/.test(tag ?? '')) throw new Error('usage: node update-compat.mjs vX.Y.Z');
const response = await fetch(`https://raw.githubusercontent.com/oddparts/ubitofu/${tag}/internal/compat/compat.json`);
if (!response.ok) throw new Error(`${response.url}: HTTP ${response.status}`);
const file = `${import.meta.dirname}/data/unifi-compat.json`;
const version = tag.slice(1);
const older = JSON.parse(await readFile(file, 'utf8')).filter(({ ubitofu }) => ubitofu !== version && ubitofu !== 'next release');
const releases = [{ ubitofu: version, list: await response.json() }, ...older];
compatibility(releases);
await writeFile(file, `${JSON.stringify(releases, null, 2)}\n`);
