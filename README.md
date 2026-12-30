# Odd Parts

The public project directory and Go module discovery site for `oddparts.dev`.
`odd.parts` is a short alias, not a separate site or module namespace.
Forgejo is the source repository. GitHub is a public mirror. Make changes
on Forgejo so they pass the site and publication checks before mirroring.

## Add a project

Edit `projects.toml`, not `dist/` or DNS. Use a public HTTPS repository URL.
Each section name becomes the project's URL slug:

```toml
[widget]
repo = "https://github.com/oddparts/widget.git"
description = "A small tool for sorting widgets."
docs = "https://github.com/oddparts/widget/wiki"
```

`about` is a list of further paragraphs, `start` a code block that shows how to
begin, and `suite = "unifi"` links the page to `/unifi`.

Add `go = true` for a Go module whose `go.mod` declares `oddparts.dev/<slug>`.
Add `command` with the relative package path (for example `cmd/widget`) only
after verifying `go install` from a public release. `docs`, `releases`, and
`issues` are optional public HTTPS destinations. The build generates source
and project shortcuts from these fields. Reserve project slugs once published.

With Node 24 LTS:

```sh
npm ci
npm test
npm run dev
```

The tests exercise the generated site through the local Cloudflare runtime.
No credentials are needed. Use `odd.parts` for friendly links and
`oddparts.dev` for Go imports, `go install`, and automation.

## The UniFi pages

`pages/unifi.html` is the body of `/unifi`. Its version table comes from
`data/unifi-compat.json`. After a ubitofu release, add the versions it was
tested with:

```sh
node update-compat.mjs vX.Y.Z
```

Between releases, `node update-compat.mjs nightly` shows the last
combination ubitofu's nightly tests recorded as passing.

`npm run build`, which publishing runs, fails until the table has a row for a
ubitofu release, naming released versions of the provider and go-unifi.
`npm test` and `npm run dev` build a preview without that check. Merge these
pages only once those releases exist and the row is added.

`drafts/unifi-comparison.html` compares the UniFi providers. It is not
published. To read it, run `DRAFTS=1 npm run dev` and open `/unifi-comparison`.

## Update the brand kit

`branding/` holds the supplied [brand kit](branding/README.md), including
the design reference and GitHub artwork. The build copies only the web
assets listed in `build.mjs`, keeping their paths relative to `branding/`.
For a new kit, replace its files there, keep the paths used by the site,
and run `npm test` and `npm run dev`. If an asset moves, update the asset
list and the HTML that refers to it. Keep layout changes in `public/site.css`
so a kit update can replace `branding/web/theme.css` without a merge.

## Publish or roll back

After a merge, the production workflow waits for the site check on `main`,
then builds and publishes that revision. It verifies the public homepage and
stylesheet. PR checks don't get Cloudflare credentials. Hosting owns the
domain attachment and redirect rules separately from the Wrangler config.

For a manual recovery, an operator with Worker access can upload and promote
the assets from a reviewed source commit with a clean working tree:

```sh
npm ci
npm test
npm run build && npm exec -- wrangler versions upload
npm exec -- wrangler versions deploy
```

`npm test` leaves a preview in `dist/`, so the upload follows a publishing
build. If that build fails, nothing may be uploaded.

Select the version just uploaded. Check the version preview if enabled before
promotion. After promotion, check the homepage, the module root and a nested
package with `?go-get=1`, a project shortcut, and a missing URL. Record the
source commit and Worker version. To restore a previous Worker version, run
`npm exec -- wrangler rollback` and verify those routes again.
