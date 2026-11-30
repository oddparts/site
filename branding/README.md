# Odd Parts · Forest / Signal

[Brand sheet](brand-sheet.png) · [Theme preview](web/theme-preview.html)

Use **Odd Parts** as the name and `oddparts` as the handle. The full bin is the identity for the organization and sites. Individual projects can keep their own art and use the OP stamp or wordmark as a small Odd Parts signature.

This kit uses `oddparts.dev` as the default address for developer docs and Go vanity paths, and `odd.parts` as the shorter display address for landing pages and cards. The core logo contains no domain. Use the matching social card on each site, and leave a published Go module path at its established hostname.

## Pick an asset

| Use | File |
| --- | --- |
| GitHub org avatar | [Forest avatar](github/avatar.png) or [cool-gray avatar](github/avatar-light.png), both 1024 × 1024 |
| Site header, docs, print, or slides | [Light lockup](logos/odd-parts-lockup-light.svg) or [dark lockup](logos/odd-parts-lockup-dark.svg). Both have [light PNG](logos/odd-parts-lockup-light.png) and [dark PNG](logos/odd-parts-lockup-dark.png) exports. |
| Bin illustration on a light surface | [Transparent SVG](logos/odd-parts-bin.svg) or [PNG](logos/odd-parts-bin.png) |
| Square avatar source | [Forest SVG](logos/odd-parts-avatar-dark.svg) or [cool-gray SVG](logos/odd-parts-avatar-light.svg) |
| Browser tab, small toolbar, or project mark | [OP stamp SVG](logos/op-stamp.svg) or [PNG](logos/op-stamp.png) |
| Repository social preview | [1280 × 640 PNG](github/social-preview.png), with [editable SVG](github/social-preview.svg) |
| Site social preview | [oddparts.dev](web/social-oddparts-dev.png) or [odd.parts](web/social-odd-parts.png) |

Use the full bin when it can carry the identity. Below about 48 px in a toolbar or header, switch to the stamp. Keep some clear space around the lockup and use the light or dark file that matches its surface.

## GitHub

- Upload `github/avatar.png` for the forest background, or pick `github/avatar-light.png` for cool gray. Set it under the organization’s profile picture settings.
- For the org profile, copy [the sample README](github/profile-readme.md) to `profile/README.md` in `oddparts/.github`. Copy `readme-header-light.png` and `readme-header-dark.png` alongside it. The sample switches banners with the system color preference.
- In a repository’s **Settings → Social preview**, upload `github/social-preview.png`. The card is 1280 × 640 and below GitHub’s 1 MB limit. If you want a project-specific card, replace the outlined headline in the SVG with your project name in a vector editor and export a PNG of the same size.

[GitHub organization profile docs](https://docs.github.com/en/organizations/collaborating-with-groups-in-organizations/customizing-your-organizations-profile) · [GitHub social preview docs](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/customizing-your-repositorys-social-media-preview)

## Web and docs

Copy [`web/theme.css`](web/theme.css) and the icons into your web root. The tokens follow the OS theme. Set `data-theme="light"` or `data-theme="dark"` on `<html>` to apply a manual choice. Use the semantic tokens for text, surfaces, links, code blocks, and focus states. The raw artwork colors are available for highlights.

```html
<link rel="stylesheet" href="/theme.css">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
```

Use `--op-font-sans` for prose and headings and `--op-font-mono` for commands and module paths. The wordmark’s letters are outlined in the SVGs, so the logo files carry their own typography. The CSS uses local system font stacks.

| Color | Hex | Use |
| --- | --- | --- |
| Forest | `#172724` | Dark background |
| Cool gray | `#F2F4F7` | Light background |
| Ink | `#142420` | Artwork outlines and text on light |
| White | `#F6F8FB` | OP lettering and text on dark |
| Teal | `#4F917C` | Bin body |
| Steel | `#8DACC0` | Chips and boards |
| Signal orange | `#FF9D61` | Hardware and calls to action on dark |
| Copper | `#DB765A` | Wire and small accents |
