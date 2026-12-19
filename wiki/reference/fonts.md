[Aura wiki](../index.md)

# Gallery typefaces

The project keeps local font files in `site/fonts/`. See [the site](site.md) and [the Flutter package](flutter.md).

The design system's own typeface, for the demo only: Book (400), Medium (500) and Bold
(700). There is no 600; the browser takes Bold for it.

The kit loads no font. The gallery sets `--chrome-font`, and the kit's text follows it.

These files are licensed and are left out of `npm run pack`. Without them the demo builds
and runs in the system's font.
