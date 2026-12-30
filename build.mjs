import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { parse } from 'smol-toml';

const domain = 'oddparts.dev';
const brandAssets = [
  'web/theme.css',
  'web/favicon.ico',
  'web/favicon.svg',
  'web/apple-touch-icon.png',
  'web/social-oddparts-dev.png',
  'logos/odd-parts-lockup-light.svg',
  'logos/odd-parts-lockup-dark.svg',
];
const links = { src: 'Source', releases: 'Releases', docs: 'Docs', issues: 'Issues' };
const fields = new Set(['repo', 'description', 'about', 'start', 'suite', 'go', 'command', 'releases', 'docs', 'issues']);
const reserved = new Set(['index', '404', 'branding', 'unifi', 'unifi-comparison', ...Object.keys(links)]);
const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const commandPattern = /^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*$/;

function escape(value) {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function publicURL(value, field) {
  const url = typeof value === 'string' && !/[\s*\\]/u.test(value) ? URL.parse(value) : null;
  if (!url || !value.startsWith('https://') || url.username || url.password) {
    throw new Error(`${field} must be an absolute HTTPS URL without credentials`);
  }
  return url;
}

function page(title, body, metadata = '') {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
${metadata}<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)}</title>
<meta property="og:title" content="${escape(title)}">
<meta property="og:image" content="https://${domain}/branding/web/social-oddparts-dev.png">
<meta property="og:image:alt" content="Odd Parts wordmark and a bin of electronics">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/branding/web/favicon.ico" sizes="any">
<link rel="icon" href="/branding/web/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/branding/web/apple-touch-icon.png">
<link rel="stylesheet" href="/branding/web/theme.css">
<link rel="stylesheet" href="/site.css">
</head>
<body>
<div class="site-shell">
<header class="site-header">
  <a class="site-brand" href="/"><img src="/branding/web/favicon.svg" width="32" height="32" alt="">Odd Parts</a>
  <a href="https://github.com/oddparts">GitHub</a>
</header>
<main>${body}</main>
</div>
</body>
</html>
`;
}

// Turns ubitofu's compatibility lists into table rows, newest first.
export function compatibility(releases) {
  const rows = releases.map(({ ubitofu, list, nightly }) => {
    if (list?.schema !== 1) throw new Error(`Unknown compatibility list schema for ubitofu ${ubitofu}`);
    const networks = Object.values(list.controllers).map((image) => {
      const version = /:(\d+\.\d+\.\d+)-/.exec(image)?.[1];
      if (!version) throw new Error(`No UniFi Network version in ${image}`);
      return version;
    });
    if (!networks.length) throw new Error(`No controllers in the list for ubitofu ${ubitofu}`);
    const cells = [networks.join(', '), list.provider, list.go_unifi].map((value) => `<td>${escape(value)}</td>`).join('');
    return `<tr><th scope="row">${escape(ubitofu)}${nightly ? ' (nightly tests)' : ''}</th>${cells}</tr>`;
  });
  return `<table><thead><tr><th scope="col">ubitofu</th><th scope="col">UniFi Network</th><th scope="col">oddparts/unifi provider</th><th scope="col">go-unifi</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

// The page describes released tools, so a publish needs a released row to show.
export function publishable(rows) {
  const version = /^v?\d+\.\d+\.\d+$/;
  const releases = rows.filter(({ nightly }) => !nightly);
  // 0.12.0 is the first ubitofu these pages describe. The updater writes it without a v.
  const described = ({ ubitofu, list }) => /^\d/.test(ubitofu)
    && [ubitofu, list.provider, list.go_unifi].every((value) => version.test(value))
    && ubitofu.localeCompare('0.12.0', undefined, { numeric: true }) >= 0;
  if (!releases.length || !releases.every(described)) {
    throw new Error('data/unifi-compat.json must list released versions before publishing: node update-compat.mjs vX.Y.Z');
  }
}

// The trial's files change with the program, so link the newest release's copy.
export function trialRef(rows) {
  const releases = rows.filter(({ nightly, ubitofu }) => !nightly && /^\d+\.\d+\.\d+$/.test(ubitofu));
  const newest = releases.map(({ ubitofu }) => ubitofu).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
  return newest ? `v${newest}` : 'main';
}

export function render(catalog) {
  const pages = new Map();
  const redirects = [];
  const index = [];
  for (const [slug, entry] of Object.entries(parse(catalog)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    if (!slugPattern.test(slug) || reserved.has(slug)) throw new Error(`Invalid or reserved project slug: ${slug}`);
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) || Object.keys(entry).some((field) => !fields.has(field))) {
      throw new Error(`Invalid project fields: ${slug}`);
    }
    const repo = publicURL(entry.repo, `${slug}.repo`);
    if (repo.search || repo.hash) throw new Error(`${slug}.repo cannot contain a query or fragment`);
    if (typeof entry.description !== 'string' || !entry.description.trim()) throw new Error(`${slug}.description is required`);
    if (entry.about !== undefined && (!Array.isArray(entry.about) || entry.about.some((text) => typeof text !== 'string'))) {
      throw new Error(`${slug}.about must be a list of paragraphs`);
    }
    if (entry.start !== undefined && typeof entry.start !== 'string') throw new Error(`${slug}.start must be a string`);
    if (entry.suite !== undefined && entry.suite !== 'unifi') throw new Error(`${slug}.suite must be "unifi"`);
    if (entry.go !== undefined && typeof entry.go !== 'boolean') throw new Error(`${slug}.go must be a boolean`);
    if (entry.command !== undefined && (!entry.go || typeof entry.command !== 'string' || !commandPattern.test(entry.command))) {
      throw new Error(`${slug}.command must be a Go package path relative to the module`);
    }

    const source = repo.href.replace(/\.git$/, '');
    const destinations = { src: source };
    for (const field of ['releases', 'docs', 'issues']) {
      if (entry[field] !== undefined) destinations[field] = publicURL(entry[field], `${slug}.${field}`).href;
    }
    const navigation = Object.keys(destinations).map((field) => {
      redirects.push(`/${field}/${slug} ${destinations[field]} 302`);
      return `<li><a href="/${field}/${slug}">${links[field]}</a></li>`;
    }).join('');

    const module = `${domain}/${slug}`;
    let metadata = '';
    if (entry.go) {
      metadata = `<meta name="go-import" content="${module} git ${escape(repo.href)}">\n`;
      redirects.push(`/${slug}/* /${slug} 200`);
    }
    const install = entry.command ? `<p><code>go install ${module}/${entry.command}@latest</code></p>` : '';
    const about = (entry.about ?? []).map((text) => `<p>${escape(text)}</p>`).join('');
    const start = entry.start ? `<pre><code>${escape(entry.start.trim())}</code></pre>` : '';
    const suite = entry.suite ? '<p><a href="/unifi">How the UniFi tools fit together</a></p>' : '';
    pages.set(`${slug}.html`, page(`${slug} · Odd Parts`, `<article class="panel"><h1>${slug}</h1><p>${escape(entry.description)}</p>${about}${start}${install}${suite}<ul class="project-links">${navigation}</ul></article>`, metadata));
    index.push(`<li class="project-card"><h3><a href="/${slug}">${slug}</a></h3><p>${escape(entry.description)}</p></li>`);
  }
  pages.set('index.html', page('Odd Parts', `<div class="panel intro">
<h1><picture>
  <source media="(prefers-color-scheme: dark)" srcset="/branding/logos/odd-parts-lockup-dark.svg">
  <img src="/branding/logos/odd-parts-lockup-light.svg" width="740" height="200" alt="Odd Parts">
</picture></h1>
<p>Open-source tools and Go modules.</p>
<p>Running or testing against a UniFi network? <a href="/unifi">Start here</a>.</p>
</div>
<section aria-labelledby="projects"><h2 id="projects">Projects</h2><ul class="project-grid">${index.join('')}</ul></section>`));
  pages.set('404.html', page('Not found · Odd Parts', '<div class="panel"><h1>Not found</h1><p><a href="/">Back to Odd Parts</a></p></div>'));
  pages.set('_redirects', `${redirects.join('\n')}\n`);
  return pages;
}

// Every page. Without PREVIEW this is what gets published.
export function site({ catalog, rows, unifi, draft }, env) {
  const preview = env.PREVIEW === '1';
  if (!preview) publishable(rows);
  const pages = render(catalog);
  const table = compatibility(rows);
  pages.set('unifi.html', page('UniFi tools · Odd Parts', unifi.replace('{{compatibility}}', () => table).replace('{{trial}}', () => trialRef(rows))));
  if (preview && env.DRAFTS === '1') {
    pages.set('unifi-comparison.html', page('UniFi providers compared · Odd Parts', draft, '<meta name="robots" content="noindex">\n'));
  }
  return pages;
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const root = import.meta.dirname;
  const output = `${root}/dist`;
  const assets = `${root}/public`;
  const read = (file) => readFile(`${root}/${file}`, 'utf8');
  const pages = site({
    catalog: await read('projects.toml'),
    rows: JSON.parse(await read('data/unifi-compat.json')),
    unifi: await read('pages/unifi.html'),
    draft: await read('drafts/unifi-comparison.html'),
  }, process.env);
  for (const asset of await readdir(assets)) {
    const path = asset.replace(/\.html$/, '');
    if (pages.has(asset) || pages.has(`${path}.html`) || reserved.has(path)) {
      throw new Error(`Static asset conflicts with a site route: ${asset}`);
    }
  }
  await rm(output, { recursive: true, force: true });
  await mkdir(output);
  await cp(assets, output, { recursive: true });
  for (const asset of brandAssets) {
    await cp(`${root}/branding/${asset}`, `${output}/branding/${asset}`);
  }
  await Promise.all([...pages].map(([name, html]) => writeFile(`${output}/${name}`, html)));
}
