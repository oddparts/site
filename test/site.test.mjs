import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { unstable_startWorker } from 'wrangler';
import { compatibility, publishable, render, site, trialRef } from '../build.mjs';
import { update } from '../update-compat.mjs';

test('catalog supports non-Go projects and escapes copy', () => {
  const pages = render(`
[widget]
repo = "https://github.com/oddparts/widget.git"
description = "Tools & widgets"
`);
  const page = pages.get('widget.html');
  assert.match(page, /Tools &amp; widgets/);
  assert.doesNotMatch(page, /go-import/);
  assert.equal(pages.get('_redirects'), '/src/widget https://github.com/oddparts/widget 302\n');
});

test('catalog lists more than one project in slug order', () => {
  const pages = render(`
[widget]
repo = "https://github.com/oddparts/widget.git"
description = "Widgets"

[gadget]
repo = "https://github.com/oddparts/gadget.git"
description = "Gadgets"
`);
  const index = pages.get('index.html');
  assert.ok(index.indexOf('/gadget') < index.indexOf('/widget'));
  assert.ok(pages.has('gadget.html') && pages.has('widget.html'));
});

test('catalog rejects reserved routes and non-HTTPS destinations', () => {
  assert.throws(() => render('[src]'), /reserved project slug/);
  assert.throws(() => render('[branding]'), /reserved project slug/);
  assert.throws(() => render('[widget]\nrepo = "http://example.com/repo"'), /absolute HTTPS URL/);
});

test('compatibility list shows the Network version in each image tag', () => {
  const list = {
    schema: 1,
    controllers: { 10: 'ghcr.io/oddparts/a:10.6.1-sim@sha256:ab', 11: 'ghcr.io/oddparts/b:11.1.2-uos6.0.1-seeded@sha256:cd' },
    provider: '0.1.2',
    go_unifi: 'v1.2.3',
  };
  const table = compatibility([{ ubitofu: '0.9.0', list }]);
  assert.match(table, /<th scope="row">0\.9\.0<\/th><td>10\.6\.1, 11\.1\.2<\/td><td>0\.1\.2<\/td><td>v1\.2\.3<\/td>/);
  assert.throws(() => compatibility([{ ubitofu: '0.9.0', list: { ...list, schema: 2 } }]), /Unknown compatibility list/);
});

test('a nightly on a tagged commit is marked and replaced by the next one', () => {
  const list = (provider) => ({
    schema: 1,
    controllers: { 10: 'ghcr.io/oddparts/a:10.6.1-sim@sha256:ab' },
    provider,
    go_unifi: 'v1.2.3',
  });
  const released = update([], 'v0.12.0', list('1.0.0'));
  const first = update(released, 'nightly', [{ ubitofu: '0.12.0', list: list('1.0.0-1-gaaaaaaa') }]);
  const second = update(first, 'nightly', [{ ubitofu: '0.12.0', list: list('1.0.0-2-gbbbbbbb') }]);
  assert.deepEqual(second.map(({ list }) => list.provider), ['1.0.0-2-gbbbbbbb', '1.0.0']);
  assert.match(compatibility(second), /<th scope="row">0\.12\.0 \(nightly tests\)<\/th>/);
  assert.deepEqual(update(second, 'v0.12.0', list('1.0.0')), released);
});

test('only released versions can be published', () => {
  const list = { provider: '1.0.0', go_unifi: 'v1.2.3' };
  const release = { ubitofu: '0.12.0', list };
  publishable([{ ubitofu: '0.12.0-4-gabc1234', nightly: true, list }, release]);
  for (const rows of [
    [{ ubitofu: 'next release', list }],
    [{ ubitofu: '0.12.0', nightly: true, list }],
    [{ ubitofu: '0.12.0', list: { ...list, go_unifi: 'v1.2.4-0.20261228195902-f42d296c5a6e' } }],
    [{ ubitofu: '0.12.0', list: { ...list, provider: '1.0.0-3-gabc1234' } }],
  ]) {
    assert.throws(() => publishable(rows), /released versions/, JSON.stringify(rows));
  }
});

test('publishing needs ubitofu 0.12.0 or later and a controller, and links its trial', () => {
  const list = { schema: 1, controllers: { 10: 'ghcr.io/oddparts/a:10.6.1-sim@sha256:ab' }, provider: '1.0.0', go_unifi: 'v1.2.3' };
  assert.throws(() => publishable([{ ubitofu: '0.11.5', list }]), /released versions/);
  assert.throws(() => compatibility([{ ubitofu: '0.12.0', list: { ...list, controllers: {} } }]), /No controllers/);
  const rows = [{ ubitofu: '0.13.0', nightly: true, list }, { ubitofu: '0.12.0', list }, { ubitofu: '0.100.0', list }];
  assert.equal(trialRef(rows), 'v0.100.0');
  assert.equal(trialRef([rows[0]]), 'main');
});

test('a release written with a v survives a nightly', () => {
  const list = { schema: 1, controllers: { 10: 'ghcr.io/oddparts/a:10.6.1-sim@sha256:ab' }, provider: '1.0.0', go_unifi: 'v1.2.3' };
  const rows = update([{ ubitofu: 'v0.12.0', list }], 'nightly', [{ ubitofu: '0.12.0-1-gaaaaaaa', list }]);
  assert.deepEqual(rows.map(({ ubitofu }) => ubitofu), ['0.12.0-1-gaaaaaaa', '0.12.0']);
});

test('a publishing build leaves the draft out and needs a release', () => {
  const list = { schema: 1, controllers: { 10: 'ghcr.io/oddparts/a:10.6.1-sim@sha256:ab' }, provider: '1.0.0', go_unifi: 'v1.2.3' };
  const files = { catalog: '', unifi: '{{compatibility}}', draft: 'draft' };
  const released = { ...files, rows: [{ ubitofu: '0.12.0', list }] };
  assert.ok(!site(released, { DRAFTS: '1' }).has('unifi-comparison.html'));
  assert.ok(site(released, { DRAFTS: '1', PREVIEW: '1' }).has('unifi-comparison.html'));
  assert.throws(() => site({ ...files, rows: [{ ubitofu: 'next release', list }] }, {}), /released versions/);
});

test('Wrangler serves the branded site, Go discovery, shortcuts and misses', { timeout: 30_000 }, async () => {
  process.env.WRANGLER_SEND_METRICS = 'false';
  const worker = await unstable_startWorker({
    config: fileURLToPath(new URL('../wrangler.toml', import.meta.url)),
    dev: { server: { hostname: '127.0.0.1', port: 0 }, persist: false },
  });
  try {
    const base = await worker.url;
    const request = (path) => fetch(new URL(path, base), { redirect: 'manual' });
    const home = await request('/');
    assert.equal(home.status, 200);
    const homepage = await home.text();
    assert.match(homepage, /href="\/subrouter"/);
    assert.doesNotMatch(homepage, /Add a project|#add-a-project/);
    assert.ok(homepage.includes('<source media="(prefers-color-scheme: dark)" srcset="/branding/logos/odd-parts-lockup-dark.svg">'));
    assert.ok(homepage.includes('content="https://oddparts.dev/branding/web/social-oddparts-dev.png"'));

    for (const asset of [
      'web/theme.css', 'web/favicon.ico', 'web/favicon.svg', 'web/apple-touch-icon.png',
      'web/social-oddparts-dev.png', 'logos/odd-parts-lockup-light.svg', 'logos/odd-parts-lockup-dark.svg',
    ]) {
      const response = await request(`/branding/${asset}`);
      assert.equal(response.status, 200, asset);
      const source = await readFile(new URL(`../branding/${asset}`, import.meta.url));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), source, asset);
    }

    for (const path of ['/subrouter', '/subrouter?go-get=1', '/subrouter/cmd/subrouter?go-get=1']) {
      const response = await request(path);
      assert.equal(response.status, 200, path);
      assert.equal(response.headers.get('location'), null, path);
      const html = await response.text();
      assert.ok(html.includes('<meta name="go-import" content="oddparts.dev/subrouter git https://github.com/oddparts/subrouter.git">'), path);
      assert.doesNotMatch(html, /go install/);
    }

    for (const path of ['/ptpdrop', '/ptpdrop?go-get=1', '/ptpdrop/ptpip?go-get=1']) {
      const response = await request(path);
      assert.equal(response.status, 200, path);
      assert.equal(response.headers.get('location'), null, path);
      const html = await response.text();
      assert.ok(html.includes('<meta name="go-import" content="oddparts.dev/ptpdrop git https://github.com/oddparts/ptpdrop.git">'), path);
    }

    for (const [path, destination] of [
      ['/src/subrouter', 'https://github.com/oddparts/subrouter'],
      ['/releases/subrouter', 'https://github.com/oddparts/subrouter/releases'],
    ]) {
      const response = await request(path);
      assert.equal(response.status, 302, path);
      assert.equal(response.headers.get('location'), destination);
      await response.body?.cancel();
    }

    for (const slug of ['ubitofu', 'terraform-provider-unifi', 'go-unifi', 'unifi-containers', 'unifi-emu']) {
      const html = await (await request(`/${slug}/any/package?go-get=1`)).text();
      assert.ok(html.includes(`<meta name="go-import" content="oddparts.dev/${slug} git https://github.com/oddparts/${slug}.git">`), slug);
      assert.match(html, /href="\/unifi"/, slug);
    }

    const suite = await request('/unifi');
    assert.equal(suite.status, 200);
    const unifi = await suite.text();
    for (const [, path] of unifi.matchAll(/href="(\/[a-z-]+)"/g)) {
      const response = await request(path);
      assert.equal(response.status, 200, path);
      await response.body?.cancel();
    }
    assert.match(unifi, /<th scope="row">/);
    assert.doesNotMatch(unifi, /\{\{/);

    // The comparison is a draft: no page may be served or linked until it is approved.
    const built = new URL('../dist/', import.meta.url);
    for (const name of (await readdir(built)).filter((file) => file.endsWith('.html') || file === '_redirects')) {
      assert.doesNotMatch(await readFile(new URL(name, built), 'utf8'), /unifi-comparison/, name);
    }
    for (const path of ['/unifi-comparison', '/unknown?go-get=1', '/docs/subrouter', '/branding/brand-sheet.png']) {
      const response = await request(path);
      assert.equal(response.status, 404, path);
      assert.doesNotMatch(await response.text(), /go-import/);
    }
  } finally {
    await worker.dispose();
  }
});
