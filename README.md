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

## Publish or roll back

Build from a reviewed source commit with a clean working tree. Hosting owns
the domain attachment and redirect rules separately from the Wrangler config.
An operator with Worker access uploads and promotes the assets:

```sh
npm ci
npm test
npm exec -- wrangler versions upload
npm exec -- wrangler versions deploy
```

Select the version just uploaded. Check the version preview if enabled before
promotion. After promotion, check the homepage, the module root and a nested
package with `?go-get=1`, a project shortcut, and a missing URL. Record the
source commit and Worker version. To restore a previous Worker version, run
`npm exec -- wrangler rollback` and verify those routes again.
