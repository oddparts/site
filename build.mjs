import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { parse } from 'smol-toml';

const domain = 'oddparts.dev';
const links = { src: 'Source', releases: 'Releases', docs: 'Docs', issues: 'Issues' };
const fields = new Set(['repo', 'description', 'go', 'command', 'releases', 'docs', 'issues']);
const reserved = new Set(['index', '404', ...Object.keys(links)]);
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
<link rel="stylesheet" href="/site.css">
</head>
<body><main>${body}</main></body>
</html>
`;
}

export function render(catalog) {
  const pages = new Map();
  const redirects = [];
  const index = [];
  for (const [slug, entry] of Object.entries(parse(catalog)).sort()) {
    if (!slugPattern.test(slug) || reserved.has(slug)) throw new Error(`Invalid or reserved project slug: ${slug}`);
    if (!entry || typeof entry !== 'object' || Array.isArray(entry) || Object.keys(entry).some((field) => !fields.has(field))) {
      throw new Error(`Invalid project fields: ${slug}`);
    }
    const repo = publicURL(entry.repo, `${slug}.repo`);
    if (repo.search || repo.hash) throw new Error(`${slug}.repo cannot contain a query or fragment`);
    if (typeof entry.description !== 'string' || !entry.description.trim()) throw new Error(`${slug}.description is required`);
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
    pages.set(`${slug}.html`, page(`${slug} · Odd Parts`, `<p><a href="/">Odd Parts</a></p><h1>${slug}</h1><p>${escape(entry.description)}</p>${install}<ul>${navigation}</ul>`, metadata));
    index.push(`<li><a href="/${slug}">${slug}</a> — ${escape(entry.description)}</li>`);
  }
  pages.set('index.html', page('Odd Parts', `<h1>Odd Parts</h1><p>Open-source tools and projects.</p><ul>${index.join('')}</ul>`));
  pages.set('404.html', page('Not found · Odd Parts', '<h1>Not found</h1><p><a href="/">Back to Odd Parts</a></p>'));
  pages.set('_redirects', `${redirects.join('\n')}\n`);
  return pages;
}

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const root = import.meta.dirname;
  const output = `${root}/dist`;
  const assets = `${root}/public`;
  const pages = render(await readFile(`${root}/projects.toml`, 'utf8'));
  for (const asset of await readdir(assets)) {
    const path = asset.replace(/\.html$/, '');
    if (pages.has(asset) || pages.has(`${path}.html`) || reserved.has(path)) {
      throw new Error(`Static asset conflicts with a site route: ${asset}`);
    }
  }
  await rm(output, { recursive: true, force: true });
  await mkdir(output);
  await cp(assets, output, { recursive: true });
  await Promise.all([...pages].map(([name, html]) => writeFile(`${output}/${name}`, html)));
}
