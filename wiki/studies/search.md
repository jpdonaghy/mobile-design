[Aura wiki](../index.md) · [Gallery](../reference/site.md)

# Aura search studies

This is a local comparison of 20 real search results. It has no production entry point.
With the gallery already built in `dist`, run `node studies/search/serve.mjs` from the
repository root and open [the study](http://127.0.0.1:4593/). A different port can be
passed as the first argument. It uses the project’s Node runtime, Astro’s installed
Sharp dependency, and the open Figtree font.

- Use 1, 2, 3 and 4 to switch between Lustre, Draft, Afterlight and the current illustrations.
- Select any tile to compare the three proposals for that subject. The left and right
  arrows move through the filtered results. Escape closes the comparison.
- Press / to search. The study uses the gallery ranker. Titles and summaries come from the
  built index, with shorter captions written for the new thumbnails.
- **In Aura** opens a temporary copy of the gallery search with the 20 subjects and
  the current query. The three proposals use square cards and adjust the number of
  rows to make room for captions. The smallest cards display only the title.
  Current preserves the original shapes and copy. Links lead to normal gallery pages.

The server draws Lustre and Draft as SVGs. The Afterlight prints are seeded from the
gallery's particle palette, exposed once on the server and cached as transparent
600 × 360 WebP images. There is no per-card animation loop. The gallery build and
the contents of the production search index stay untouched.

Run `node --test studies/search/plates.test.mjs` to check all three sets against the built index.

## Afterlight and Draft

Run `node studies/search/serve.mjs 4594` to keep the first study open on its original port.
Open [Presentation studies](http://127.0.0.1:4594/themes). Both views are local previews.

- **Components** compares seven captured Flutter variants with their two illustrations.
  Drag **Overlay Flutter** to check alignment, switch to **First pass** to compare the
  original drawings, or choose **In search** to see each style at card size. The other
  13 results retain their first-pass artwork.
- **Scenes** puts Signature and the eight subjects behind the gallery search bar.
  Use the arrows to change scenes, **T** to compare themes, and **/** to open search.
  Each choice stays on screen for inspection. Draft uses a static SVG with no particle
  canvas. Afterlight uses the existing renderer, including its reduced-motion fallback.
  The gallery's light and dark preference remains independent.

The source captures are dark, comfortable-density variants at 3× scale. Rebuild the
gallery and run `node tools/art/geometry/capture.mjs` to refresh the PNGs and
Flutter measurements. Both illustrations share a crop and scale. Paths follow those
measurements and selected glyph outlines. Check hand-placed details when a variant
changes. The switch is isolated from its label, the calendar is cropped to one month,
and secondary text or dates may become rules or dots.

Run `node --test studies/search/plates.test.mjs studies/search/geometry/studies.test.mjs`
to check the original study, measured components, and scene drawings.
