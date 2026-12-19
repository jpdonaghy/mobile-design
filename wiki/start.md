[Aura wiki](./index.md)

# Run and verify Aura

A design system: its specification, a Flutter reference implementation, and a gallery and
documentation site that shows every component live.

| | |
|---|---|
| `specs/` | The specification: foundations, primitives and components. `npm run board` prints every spec and the counts. Start at [Specifications](reference/specs.md) |
| `packages/aura/` | [Flutter reference implementation](reference/flutter.md) |
| `packages/aura_gallery/` | [Live gallery](reference/gallery.md) with one specimen per component |
| `site/` | [Gallery and docs](reference/site.md) built with Astro |
| `chrome/` | The gallery's own glass material and controls: [Glass chrome](chrome/overview.md) |
| `features/` | [Feature pages and designs](guides/features.md) |
| `tools/` | Generators, checks, screenshot and measuring scripts |

## Run it

Use Node 22.23 or newer and a local Chrome installation for browser checks. Run these commands at the repository root.

```sh
npm install                 # the site and the checks
(cd tools && npm install)   # the screenshot and measuring scripts (Playwright); tools/node_modules is git-ignored
npm run gallery             # builds the Flutter bundle the site embeds, into site/public/flutter
ASTRO_TELEMETRY_DISABLED=1 npm run dev
```

The gallery build needs Flutter 3.50.2 or later. `tools/flutter.sh` uses the SDK pinned in
`./.flutter` when there is one, and the Flutter on your path otherwise. Without the bundle the
site runs, but its live components do not draw.

Open <http://localhost:4321/sub/path/index.html>. The site is served under a sub-path on
purpose: it is hosted that way.

## Check it

See [verification by task](guides/verification.md) for a shorter feedback loop.

```sh
npm run verify                  # every gate, in one run
node tools/gates.mjs --fast     # all but the slow gates
node tools/gates.mjs guard site # only the gates named
node tools/gates.mjs --list     # the gates and what each one runs
```

Each gate prints one line. A gate that fails prints the end of its output, and the others still
run, so one run shows everything that is wrong. The Flutter gates need the SDK above.

## Status

In progress. Every spec carries a `status` in its front matter (`spec`, `built`, `review`,
`certified`), and a component counts as done when it has been certified in the gallery.
How the work is organised is in [Project workflow](workflow.md).

## Typeface

The type family is a theme input. The site and the gallery use a licensed typeface when its
files are present locally (`site/fonts`, git-ignored) and the system's font otherwise.
