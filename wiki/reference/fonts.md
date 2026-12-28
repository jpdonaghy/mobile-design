[Aura wiki](../index.md)

# Gallery typefaces

The project keeps local font files in `site/fonts/`. See [the site](site.md) and [the Flutter package](flutter.md).

[Demo](../../site/layouts/Demo.astro) loads Circular when its licensed files are present.
The available weights are Book (400), Medium (500) and Bold (700). Use those weights
so emphasis stays consistent with the open face. The licensed files stay out of
`npm run pack`. Without them the gallery uses bundled Figtree, then the system face.

The kit inherits `--chrome-font`. The gallery sets its own [type roles](../../site/styles/chrome-tokens.css)
from the generated Aura scale. Use `font: var(--gallery-title)` and
`letter-spacing: var(--gallery-title-tracking)` for a page title. Use
`--gallery-section` with `--gallery-section-tracking` for section headings.
Use `--gallery-lead`, `--gallery-body` and `--gallery-note` for reading text,
`--gallery-label` and `--gallery-control` for controls, and `--gallery-meta`
or `--gallery-mono` for supporting details. Check long titles at phone width.

The component stage fits its name to the phone. Specimens and the type explorer
keep the design system’s own scale. With the licensed face installed, try
`?face=open` to compare specimens in Figtree. The surrounding gallery keeps its face.
