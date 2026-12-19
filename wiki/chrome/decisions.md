[Aura wiki](../index.md) · [Chrome overview](overview.md)

> **Note.** This is the record from when the kit was first built. The demo folder `demo/` has
> since become `site/`, and `SearchPalette` is now `SearchField`. Where this file disagrees with
> [Chrome overview](overview.md) or the code, those win.

# Decisions

Short notes on choices that were not obvious, newest last. "The reference" means the
platform design language the brief points to; the kit itself names no product.

## 1. The repo root is the kit

`tokens/`, `styles/`, `components/` and `scripts/` are the deliverable. The demo is an Astro
site with `srcDir: ./demo`, so it imports the kit by relative path exactly as the gallery
will. Screenshot and measuring tools live in `tools/` with their own `package.json`, so the
kit's dependencies stay at three: `astro`, `typescript`, `@astrojs/check`.

The demo is served under `base: /sub/path` and every link ends in `index.html`, to imitate
the exact-key sub-path host.

## 2. Legibility is a brightness band, not an opacity floor

A tint thick enough to guarantee contrast over white *and* black is no longer glass. Instead
the backdrop is squeezed into a brightness range the ink can always be read against
(`contrast()` then `brightness()`), and `saturate()` puts the colour back. Light glass keeps
the backdrop between 56% and 100%; dark glass between 10% and 40%. Panels use a tighter band
so secondary ink holds too.

Measured from rendered pixels (`node tools/measure.mjs contrast`): 80 combinations of theme,
backdrop (white, black, five saturated colours, the busy canvas), glass variant and ink. The
worst was 5.64:1 when this was written and is 7.36:1 on 2026-12-08; AA needs 4.5:1. Until
that day the check read a mixed ink as if it were solid, so its rows for the secondary ink
repeated the primary's. It now lays the ink over each pixel as the browser does.

Two consequences:

- Ink is fixed per theme. The reference flips small glass between light and dark depending on
  what is behind it; a page cannot sample its own backdrop without per-frame work, which the
  brief rules out. So light-theme glass over pure black is a pale grey sheet. It is the least
  glass-like case, and the price of guaranteed contrast.
- `--chrome-ink-3` is never used for text on glass. It reaches only 4.35:1 on the opaque
  surface itself. Thin glass carries primary ink only; panels carry primary and secondary.
- **One exception: the search hint** (review, 2026-12-08: the placeholder was to be dimmed).
  The words in the large bar and in the empty open box are `--glass-ink-faint`, the ink at
  72%. It is the dimmest that held 4.5:1 in every place those words sit: 4.7:1 at worst,
  the large bar over the particle word in dark, over five moments of the moving backdrops;
  5.2:1 at worst over the check's own backdrops; about 7:1 over the plain page. The values
  are estimates fitted to these backdrops, not a guarantee: at the very end of the band the
  hint would fall to about 4:1. The tokens' own placeholder grey is the ink at about 60%; it
  looks more like a placeholder and fell to 3.2:1 to 4.4:1 in half of the same places, so
  it was built, shown beside this one and not used. The header's small search keeps the
  full ink: at 72% it read 4.1:1 in light over the busy canvas.

## 3. The material is drawn on the element itself

An earlier version drew it on `::before`. That fails in Chromium whenever the element has a
`view-transition-name`: a named element is a backdrop root, so its own pseudo-element can
see nothing behind it and the frost disappears. Tested case by case; only a filter on the
named element itself survives.

`.glass--layer` keeps the `::before` version for live-render hosts, where no
`backdrop-filter` may sit in the host's ancestor chain. A layered element must not be given
a `view-transition-name`.

## 4. The lens

Chromium can run an SVG filter inside `backdrop-filter`, and nothing else can, so refraction
is an enhancement there and absent elsewhere (`scripts/lens.ts`; the plain material is the
fallback and is complete on its own). Support is detected from `userAgentData`, because
`CSS.supports()` says yes in engines that then draw nothing.

- **Shape.** The edge of the glass is a convex squircle; rays bend by Snell's law (index
  1.5) and land nearer the centre. The reference publishes no numbers for any of this, so
  widths and strengths were set by eye against its published images, then pulled back:
  capsules bend 8px over a 6px rim, panels 14px over 12px. Wider rims turned ruled lines
  into brackets at the corners.
- **Polished edge, blur that comes up inwards.** One filter bends the backdrop and blurs its
  middle, so the bend at the rim stays crisp. This is what makes it read as a lens and not as
  a blurred box with a highlight. The middle is cut out of the backdrop, blurred, and laid
  back over the bent picture. Blurring the cut-out softens its own outline, so the blur
  comes up around the cut by itself, over about twice the blur either side of it: no mask,
  and no line where the sharp picture stops. The cut is half the reach in from the edge
  (`--glass-frost-reach`). See decision 9 for how it got here.
- **Why the blur lives inside the filter.** Chromium crops an SVG filter's output to the
  element. A CSS `blur()` placed after it fades to transparent at that crop, and the
  unfiltered page shows through: the larger the blur, the weaker the frost (a 20px blur on a
  36px capsule did almost nothing). Inside the filter that fade is put to work: it falls
  inside the glass, over the bent picture, and is what brings the blur up from the rim.
- **Cost, and five steps.** The filter is drawn again on every frame the glass or its
  backdrop moves, for each piece of glass. Measured on 2026-12-08 on a 120 Hz display at
  2.5 device pixels, with 16 cards moving: about 0.1 ms per filter step per card, and a
  result that two steps read is worked out twice. The first lens (bend, then three blurs
  each with its own mask) came to 15 steps and held 37 frames a second there. This one is
  five (map, bend, cut, blur, lay over), no result is read twice, and it holds 120. The cut
  is taken from the backdrop as it came for that reason: past the bezel that is the bent
  picture exactly, and just inside it (panels are cut at 7.5px, with a 12px bezel) the
  difference did not show side by side.
- **When a lens is made.** One small PNG map per distinct size, shared between elements of
  the same size and kept for a while after, so a size that comes back is not worked out
  again. A lens is fitted when glass comes on or near the screen (within half a window of
  it) or changes size there; glass further away wears none. Elements are read first and
  written to after, together. The map is drawn in memory: read back from the graphics card
  it took 10 ms while the glass was moving, against 1 ms. Nothing runs per frame. Idle for
  five seconds: no animation-frame callbacks, no script.
- **Tried and not kept.** A map in nine pieces (corners, edges, middle) inside an SVG image,
  so that a new size would need no new map: Chromium drew the SVG again every frame, 42
  frames a second against 121.

## 5. Rim light

Two lit hairlines, top left and bottom right, plus a faint all-round rim and a dark outer
hairline so glass has an edge on white. The pairing is a reading of the reference's images,
not something it states. The light does not mirror for right-to-left: it is a place in the
room, not part of the layout. A hairline is one device pixel on dense screens.

## 6. Header: floating

Chosen at review on 2026-12-08, over a single bar that was built for comparison. The bar is
gone from the kit.

Three islands: wordmark, search, toggles. Over the room the header is nearly invisible until
something passes under it, which is the reference's stated intent (controls float; chrome is
minimal). The stage shows through between the islands and takes pointer events there.

Floating needs one change to the contract, because the header root cannot carry
`view-transition-name: masthead` with glass inside it (decision 3). Each island carries its
own name and they share `view-transition-class: masthead`. See [Chrome contract](contract.md).

During a page change the browser draws each island's glass on a plain rectangle;
`::view-transition-group(*.masthead)` is given the capsule radius so the corners stay round.
During the theme reveal the islands drop their names and rejoin the page, so the one reveal
sweeps across them. See `screenshots/06-header-in-motion.png`.

## 7. Controls

- 36px tall, with the hit target stretched to 44px by `::after`.
- The search trigger is a link to the search page, enhanced by script later. It works
  without JavaScript.
- The Redlines and theme toggles are a glyph alone, at every width (review, 2026-12-08).
  The label is clipped, not removed: it is still the button's name, and `data-theme-label`
  is still there for the gallery to write to. Under 40em the header's search does the same.
- The Redlines toggle shows on a component's page only (review, 2026-12-08): there is
  nothing to measure anywhere else. `Masthead` takes `redlines`; without it the button is
  in the document and `hidden`. The header is kept across pages, so a prop alone would show
  whatever the first page asked for: `scripts/masthead.ts` copies the incoming page's
  answer across before each swap. The button comes and goes with the page's own fade.
- Breakpoints are written in `em`. A media query cannot read a custom property, so this is
  the one literal in component CSS.

## 8. Redlines on

The glass takes the alert colour as a tint and rim, and the glyph turns alert. Nothing is
written in the alert colour: with the placeholder tokens, neither white on alert nor alert
as text reaches AA.

## 9. The middle is a light blur, not frost

Four reviews on 2026-12-08 led here.

1. With the frost complete where the rim ended, the middle read as too opaque. A sheer
   version was picked (frost building in from the edge, the middle 70 to 78% frosted), with
   a fully frosted "soft edge" kept as an option.
2. A blur was asked for in place of the frost. Two attempts failed. A blur that faded in
   from the edge still read as fog. A heavy blur inside a clear rim read as clear edges
   round a nearly opaque middle.
3. The amounts were tuned by eye on two sliders and then fixed: the blur at a quarter of
   its first value (`--glass-blur-gain: 0.25`), the clear rim 1.25 times the bezel
   (`--glass-blur-rim: 1.25`). The sliders are gone.
4. One cross-fade from clear to blurred was too stark, and a cross-fade shows a ghost of the
   sharp image through the blurred one. The blur was made to grow in three steps from the
   rim, each a real blur of a larger radius.
5. The three steps cost three times the drawing (decision 4) and were dropped on 2026-12-08.
   In their place one blur, of the middle only, whose own soft outline is the way in from
   the rim. Side by side on dark glass over a photograph the two are nearly the same
   picture; the rim is a touch clearer at the very edge. `--glass-frost` below 1 is now a
   lighter blur, as it is where there is no lens, and `--glass-frost-stages` is gone.

Sheer and soft edge are dropped. There is one glass; `data-glass="soft"` and `.glass--soft`
no longer exist. Panels use the same band as capsules, and secondary text on glass is the
ink at 88%, so that it holds without a paler band.

Where there is no lens the whole surface takes the same light blur, without the clear rim.

Every value here is an estimate, chosen by eye.

## 10. Glass takes its light or dark from what is behind it

On by default since 2026-12-08 (`scripts/adapt.ts`). `data-glass-adapt="off"` on a surface,
or on anything around it, opts out. It changes two things.

- **Scheme.** `data-glass-scheme="dark" | "light"` gives a surface the band, tint, ink and
  rim of dark or light glass, whatever the page theme. Over a flat colour the choice is by
  brightness: dark below 0.36, light above 0.56, unchanged in between.
- **Band.** The band of decision 2 keeps text readable over anything, by lightening or
  darkening whatever is behind. Over a still picture the script works out how that picture
  will look through the glass and opens the band as far as the text allows. Over an even
  picture that is all the way, and the glass is only a light blur.

**Over a picture the glass leans dark.** Light ink needs the picture dimmed, which looks
like tinted glass. Dark ink needs its shadows lifted, which looks like the frost that
decision 9 removed. Review, the same day: adaptive light glass looked more frosted than
blurred, and dark looked better. So glass goes light over a picture only where
that takes a lift of 0.06 or less, and goes back to dark at 0.16.

**Text guard.** `--glass-guard`, 0 to 1, says how much of a picture's fine detail the text
is held against: at 0 only the tone of each patch, at 1 the brightest or darkest thing in
it. Measured from pixels over the demo's ten photographs, at three scroll positions, in
both themes, on five pieces of text (300 checks):

| `--glass-guard` | worst contrast | checks below 4.5:1 |
| --- | --- | --- |
| 0 | 2.68:1 | 15 |
| 0.5 | 4.22:1 | 2 |
| 1 | 4.75:1 | 0 |

The brief asks for 4.5:1, so the default is 1. The cost is a deeper tint over a bright, busy
picture. The demo strip has a slider for it until the value is settled.

**Limits.**

- A page cannot read its own rendered pixels. The band opens only where still pictures
  (`<img>`) cover everything behind the glass. Over text, live renders, video and canvas the
  glass keeps its full band, and only the scheme adapts.
- Nothing runs per frame: one pass at most every 80 ms while the page scrolls, one every
  400 ms while a canvas or a video is behind glass, none otherwise.
  A pass over the demo's twelve surfaces takes under 4 ms. Scrolling through the ten
  photographs, no frame ran over 33 ms.
- **A canvas or a video behind glass costs a frame to read, so it is read seldom**
  (2026-12-09). Its pixels are on the graphics card. In Chromium, reading them back took
  about 20 ms with a screenful of lensed glass, and a canvas that has had one drawn into it
  is that slow for every read afterwards. Until this date the script drew them into the one
  canvas it samples from, so after the first canvas had passed under the header every
  sample cost 20 ms. It showed when the room's tiles became glass: with the header resting
  over them, 98 fps and a 42 ms frame every half second.
  Now one canvas reads back and does nothing else. Each moving picture has a small copy of
  the whole of it, in plain pixels, kept for 1 s (2 s while the page scrolls), and at most
  one copy is taken in a pass. Measured in Chrome at 120 Hz on the room's grid:

  | | before | after |
  | --- | --- | --- |
  | read-backs in a 300 px scroll | 8 | 1 or 2 |
  | worst frame in that scroll | 42 to 58 ms | 24 to 35 ms |
  | at rest, header over the tiles | 98 fps, worst frame 42 ms | 106 fps, worst frame 25 ms |

  What is left is one read-back, two or three frames at 120 Hz, for each moving picture
  under glass each second. A page cannot have these pixels without waiting for them:
  `createImageBitmap` and `VideoFrame.copyTo` waited as long. A 2D canvas made with
  `willReadFrequently: true` is kept in memory and reads in 0.1 ms.
- Glass inside an open dialog, glass inside other glass, and glass whose scheme was set by
  hand are left alone.

**The reference.** Its makers say small elements adapt constantly and flip between light
and dark, and that large ones such as menus and sidebars adapt but do not flip, because a
change across that much area would distract. They publish no timing. Here large surfaces
follow the same rule as small ones, since a large surface that stays light over a picture
is the frosted look. Set `data-glass-scheme` by hand to hold one.

## 11. Search palette

Replaced on 2026-12-08 by the search field (decision 12): the component, its script and its
styles are gone. What follows is kept for what carried over: the page dimmed and not
blurred, the scheme taken from the trigger, and the morph's clock and curve.

- **The page behind is dimmed, not blurred.** A blurred page leaves the panel nothing to be
  glass over, and it read as a flat sheet. Both were built side by side.
- **Light or dark as its trigger is.** The palette opens out of the search capsule, so it
  takes that capsule's scheme when it opens and keeps it until it shuts. The selected row
  is mixed from the glass's own tint, so it holds on either scheme in either theme.
- **The morph.** One 480 ms clock on the emphasised curve. The capsule's face is gone
  before the palette's shows, so two labels are never read at once. Closing, the glass
  holds for the first 8% while its contents fade, because that curve is fastest at the
  start and would otherwise cut through the text. Text is never scaled.
- **Measured.** Opens in 16 to 21 ms from the key to the dialog being up, with 125 rows.
  Ranking 150 items: 0.006 ms median, 0.1 ms at worst. Text contrast inside it, from
  pixels over seven backdrops in both themes: 5.55:1 at worst. `node tools/axe.mjs` finds
  no violations with it shut or open.

## 12. Search field

Asked for on 2026-12-08, to replace the list palette: search as the collection itself, a
full-window field of glass cards over the page. Accepted the same day. Every page mounts
it, and the palette of decision 11 is gone.

- **A card is an artifact.** A glass frame, a render in a well (opaque since 2026-12-09:
  decision 15), its name and one line. The whole card is the link. Sizes are the brief's bento spans, given by the shape
  of the thing (`SearchItem.size`, new and optional).
- **The field.** Four rows on a tall window, three or two on a short one, packed column by
  column by the grid itself. Left alone it drifts at 14 px a second towards the start of
  the line. It goes round: each card is kept within half a round of the middle of the
  window, so there are always cards waiting on both sides. The drift is one animation the
  browser runs; no script runs per frame while it is left alone.
- **Typing.** Cards that no longer match fall away; the rest close up, in fewer rows, with
  the best match in the middle of the window. Order never changes, so cards only close
  ranks. One or two letters are matched against names only (nearly everything has an "s"
  in its description); from the third, descriptions count.
- **A few results grow.** Asked to try on 2026-12-08. When what is left would sit small in
  an empty window, the cells themselves get larger: up to 1.8 times, and never more than
  lets the block fit the window. It is layout that changes, on the same clock as the move,
  so a render is drawn again at its new size and nothing is stretched; the text keeps its
  size. Three results fill a 1440 by 900 window; six fill its width. A tall window stacks
  its results in more rows, where a wide one sets them side by side.
- **Who passes in front.** A card that is leaving falls behind the ones that stay, and the
  best match passes in front of everything. The other way round, the cards the eye should
  follow were seen through the ones on their way out.
- **Nothing left.** The brief's line, `Nothing matches “{q}”.`, once the last cards have
  gone. It is on glass, in the search box's own shape: bare on the veil it measured as low
  as 1.00:1 over a dark page.
- **In hand.** Up and down walk the ring from card to card, by where the cards are on
  screen; left and right too, once up or down has been pressed or while nothing is typed
  (otherwise they are the caret's). The field moves under the ring to keep it in the
  window. The wheel, two fingers or a drag pull the field along; let go while it is
  moving, it coasts and is caught (it loses about two thirds of its speed every 325 ms).
  The drift waits while the pointer is over the cards or the keys are walking.
- **Opening.** The search box grows out of the capsule that was pressed, on one clock and
  curve (`--chrome-search-dur`, `--chrome-search-ease`), and folds back into it; a keyboard shortcut opens it from the first
  capsule on screen. The capsule's face rides on the glass while it fades, because the box
  may have some way to travel. The cards rise 4% and fade in as one, and go on the same
  curve as the box.
- **One way in at a time.** Asked for on 2026-12-08. A page that leads with search has a
  large trigger in the page and the small one in the header, and showed both. Now the
  header's stands down while the large one is in view. When the large one comes within
  half a header's height of the header on its way up, it fades and the header's comes in,
  rising 8px, both over 320 ms; scrolling back reverses it. It is a timed hand-off at a
  line, not tied to the scroll position, so the two are never left half-shown. Search
  opens from whichever is standing, and a trigger that held the focus hands it over.
  Nothing runs on scroll: one observer on the large trigger.
- **The box is thin.** The large bar that opens search is 56px tall; it was 64. Thinned on
  2026-12-08 against a capture of a desktop system's search bar, which measured 56 by 640,
  a full capsule.
- **The open box is the large bar, moved.** Same width, height, corners and type: 448 by
  56, a full capsule, type at 20px (48 tall under 40em, both of them). It was 616 wide with
  type at 28px, which was too large at review on 2026-12-08. Opening from the large bar
  now changes its place and nothing else. A version cornered like the cards (radius 20, 48
  tall) was built at the same review and dropped for this. The header's own search stays
  the small one, so the hand-off on scroll still goes from large to small. The no-results
  plate takes the same height and corners.
- **The veil.** The page is washed towards the glass's own tone: lighter under light
  glass, dimmer under dark. Dimming a page under light glass made the cards look frosted.
- **The cards are panels, lens and all.** For a while they had the plain blur, because two
  dozen bending rims moving at once ran at 30 fps. They read as frosted, not as glass, and
  the lens was put back and made cheaper instead (decision 4).
- **Frame rate.** Measured on 2026-12-08 in the reviewer's own browser: a 120 Hz display at
  2.5 device pixels, 16 cards on screen, dark glass over a photograph. Drifting: 121 frames
  a second, the longest frame 9 ms (it was 37 a second). Ten keystrokes in a row, cards
  dropping out and coming back: 110 to 120 a second, the longest frame 25 ms (it was 26 a
  second, the longest 208 ms). What it took, in the order of what it bought:
  - the lens, from 15 steps to five;
  - the cell size and the row count are the track's own and no longer inherited: a change
    to either had every element in the field restyled, 9 ms a time, on every frame of a
    resize;
  - a lens is fitted only on or near the screen, and its map is no longer read back from
    the graphics card: the end of a resize went from 90 ms to 2.4;
  - a name is marked again only if its marks changed, and a card that stays where it is
    is not animated.
  A keystroke's own work is now 2.5 to 7 ms; clearing a query, which brings all 150 cards
  back, 13 to 18. Clearing after the cards have grown sometimes runs at 60 for that half
  second: glass that changes size on every frame while it wears a lens is the dearest
  thing drawn. Letting the cards that are arriving wear the plain blur until they land
  brought that to 120, and their rims then popped in as they landed. Not kept: 60 is
  enough, and they stay glass.
- **Measured** (1440 by 900, the lab page, both themes): 710 text checks in the open
  field, worst 5.97:1, none below 4.5; the accessibility scan passes with the field open,
  with results and with none. Right-to-left, reduced motion (nothing moves; the veil still
  fades), solid glass and a 390-wide window were each run and looked at, before the lens
  was changed.
- **Departures from the brief.** Listed in [Chrome contract](contract.md).
- **For the gallery.** 150 live renders at once is not possible. A card's host wants a
  picture of the artifact, or a live render only for the few cards near the middle.
- **Not done.** The ends of a line of results stop a drag dead (no give); the renders in
  the demo are sketches; WebKit and Gecko have not been looked at.

## 13. Open

- **Text guard.** Default 1, waiting on review (decision 10).
- **Large surfaces flipping.** A departure from the reference (decision 10). To look at
  again with the loupe. It is in the demo now (decision 15), but over the quiet room, where
  it keeps the page's scheme. It has not yet been looked at over a picture.
- **A dark card's note over search's word.** In full ink it is 4.3:1 at the lowest of
  twenty moments, under 4.5:1 at two or three of them (decision 15). To be decided: keep;
  or full frost on search's cards alone (5.3:1 at the lowest, and they then differ from
  the room's); or a quieter word behind search in dark (the demo's ground, not measured).
- **Labels over content.** A flat chip or a lensed capsule (decision 15), side by side at
  `/parts/`, under "A choice". The capsule is in use. Waiting on review.
- **Pressed state.** Currently a faint inset shade and too quiet. To be settled with the
  toggles: the shade, against the reference's brighten-and-flex.
- **Grouping.** The reference would put Redlines and theme in one shared capsule. Worth a
  side-by-side with the toggles.
- **Content between the islands.** At phone width, large text scrolling under a floating
  header shows between the islands (`screenshots/05-header-phone-width.png`). The reference
  softens this with a blur-and-fade at the scroll edge; a stepped version is possible without
  gradients if it is wanted.
- **Measured against the real thing.** Every optical value here is an estimate: the
  reference publishes none. They could be measured instead, from screenshots of real system
  glass over a known test card. Not now; transitions may need capturing later.
- **Other engines.** The no-lens material is what WebKit and Gecko draw, and is shown in
  `screenshots/04-header-settings.png`, but it has only been rendered in Chromium so far.
- **Naming.** Browser engines are named where their behaviour differs, in comments and here.
  Nothing else in the kit names a company or product.

## 14. The demo's backdrop

Not the kit, but what the kit is now judged against. At review on 2026-12-08 the demo's
photographs came out and the design system's name went in, in particles, across the whole
canvas.

- **What it is.** Letters packed with dots in ink that contrasts with the page, and a halo
  of dots that leave the letters' edges through five rings of colour. The shape of the word
  is read once from a typeface by `tools/wordmark.mjs`; the demo holds that shape, 280 rows
  of where the ink is, and no font. It was first the design system's typeface. With
  the logo settled, the owner asked for it in the logo's face, saw it and kept it: the
  tool now also takes the name of a font on the machine, and refuses a name the machine
  does not have, and the word was written again from SignPainter. Nothing in
  `site/lib/particles.ts` changed. The script word is taller for its length (687 by 280,
  where the other was 832 by 280), and its strokes are about thirteen dots across where the
  other's were about twenty. In his Chrome it holds 120 frames a second, light and dark,
  with no frame over 11ms. Unlike the header's logo, which names the face and falls back
  without it, the backdrop is a picture and is the same on every machine. `node tools/wordmark.mjs <the typeface's Bold file> Aura` writes
  the old word again.
- **It stays put.** Hero pages have it in full colour, and nothing is written over it: the
  search bar sits in the middle of the window, on glass. Component pages keep their prose
  and have it quiet: the same picture drawn at 10% over the dark page and 8.5% over the
  light, which leaves every colour a few shades from the page. The turn takes 600 ms. A
  version that shrank the word, turned it a quarter turn and stood it beside the phone was
  built and dropped at the same review.
- **A backlight for what follows the hero** (2026-12-09). Once the room's tiles were glass,
  the review found the glass card effect barely noticeable, because the backgrounds
  were quiet and muted. Glass shows what is behind it, and behind the grid there was a word a
  few shades off the page. The answer was his: as the hero scrolls out of view, the particle
  background comes up in saturation, like a backlight for the bento grid stage.
  So a page marks its hero (`data-demo-hero`), and as the hero scrolls out the colours round
  the letters come up from quiet to full: nothing at the top, full when the hero is 85% out,
  which is where the grid has the window. The letters themselves stay quiet: they have no
  colour to bring up, and at full they would be dark shapes behind the cards. It follows
  the scroll, eased at each end and smoothed over 160 ms so that a jump down the page is a
  rise and not a flash. It costs nothing: the same two pictures are laid down, the halo at
  its own strength. How strong, where it is full, and whether the letters should rise a
  little too are estimates, to be judged in review.
- **Cost.** About 21,000 dots. Drawn whole each frame they took 9 to 12 ms, and the search
  field over them ran at 50 frames a second. Now the letters and the halo are two pictures
  the size of the canvas, and each frame redraws one band of each: about 2,400 dots. In the
  reviewer's browser (120 Hz, 2.5 device pixels), with the field open and 24 cards wearing a
  lens over the word: 120 frames a second, the longest frame 9 ms.
- **What the demo no longer shows.** Glass over a still picture. The band opens, and the
  text guard acts, only over an `<img>` (decision 10); both are still in the kit, and no
  page in the demo exercises them. The figures in decisions 10 and 12 were measured over
  the photographs.
- **Also out at that review:** the drifting dust behind every page, the kicker line above
  the prose, and the hero pages' own prose.
- **The name.** It is in the demo only: the header's title and `site/lib/wordmark.ts`.
- **Logo studies** (`/logo/`, `site/lib/logo.ts`). Three rounds. 2026-12-08: a first sheet
  built four of five marks on the initial, and the owner ruled a letter out, as easily confused
  with marks that exist and uncreative. A second had no letter: a body and rings of dots
  leaving it, in the backdrop's own five colours (`site/lib/palette.ts`, shared with the
  word). 2026-12-09: The owner liked the dots and not the compositions, took back the rule
  against a letter, and asked for the A with the dots, placed left, centre and right.
  The A began as the bold capital of the demo's typeface, as twelve corners written into
  the file; no font is read at run time. Left and right: one leg's outer edge repeated
  sideways in dots, all of them between the baseline and the top of the letter. Centre:
  rings round the letter that follow its outline. Later that day the owner leaned to the
  right-hand one, which gives a visual direction and ties into a fully spelled out logo, and
  asked for the A a little more abstract. The page now leads
  with the right-hand mark, its A drawn four ways and each set as the name: open (no bar;
  recommended, and what the rest of the page is drawn in), dot (the bar is one dot in the
  first colour), cut (the bar is a gap through a solid letter) and the typeface's own.
  `FORM` in `site/lib/logo.ts` is the one place that picks. Sketched and left out: a solid
  notched wedge and a round counter (too close to marks that exist, or toy-like), and a
  left leg made of dots (it reads as a 1 or a lambda, not an A). The owner then asked to try
  softening the letter's black. The letters' ink became its own value, `LETTER` in
  `site/lib/palette.ts`, apart from the backdrop word's ink, which is unchanged. The owner then asked for the name in cursive. A one-line
  cursive drawn here from curves did not hold up: cursive is fluid, with the pressure varying as the direction of the
  stroke glides and changes. It is gone. He chose SignPainter, a brush script that comes with macOS, from
  four faces shown. The page now leads with the name in it and the dots leaving its A
  (`site/lib/sign.ts`): the face is named, not loaded and not copied, so a machine without
  it shows another cursive. The dots first followed a straightened outline of the A; the owner
  asked for them to hug the shape of the left side of the A better, by tracing that
  edge and plotting the particles on it. So the A's left side is traced, fifteen points
  from its top to its foot, and each line of dots is everywhere one distance from that
  trace, its dots evenly along it: down the stroke, round the tip of the bar, in to the
  leg. The trace is a measurement of the face written into the demo, more of it than the
  six points before. Ten dots to a line is used; twelve smaller ones are shown beside it. He then asked for
  other treatments of the name than dots, since a mark tends to stay and has to be one he
  is content with. Some twenty were sketched off the page. Every form of five
  stripes in the order of the spectrum read as a rainbow, which well-known marks already
  own; bands of outline round the whole word read as a sticker; a ring round a capital A
  is another movement's sign. Seven went on the page beside the dots, the plainest first:
  the bare word, the A in the first colour, the word in white on a panel of the colour,
  a sign painter's shade, an underline (the face's own dash drawn out to the word's
  width, which is a stand-in for a stroke a letterer would draw), a disc behind the A,
  and five tapering lines where the dots were. All are flat colour: no glow was tried,
  because the mark has to hold in one colour and at 16px. The owner took to the lines, which scale better, and asked
  for them smoothed, especially the first couple, which have thicker strokes. So the lines no longer follow
  every corner of the trace. A circle of radius 200 is rolled along the A's side and the
  lines run beside what it touches, which fills the hollow above the bar's tip; each line
  is then evened out along its length and pushed back out wherever that brought it
  nearer the letter, so the nearest line is still 25 units clear of the A everywhere, as
  it was. The page leads with a study of the lines and shows the three flows side by
  side (`Flow` in `site/lib/sign.ts`: traced, smooth, smoother); the dots keep to the
  trace. He liked it and asked for the header to carry it, and it does. The kit gained one thing for that, and nothing of the logo: an
  optional `mark` slot in `Masthead`, inside the wordmark link before the title, centred
  on the capsule and taking none of its height, so the title has not moved. The demo
  first filled it with the A and its three small-size lines beside the title "Aura
  Design", and showed the other way beside it on the logo page: the script name itself as
  the mark, with "Design" after it. He took the second, the full logo in the title,
  so the header reads: the logo whole, 20px tall with its three small-size lines, then
  "Design" in the header's own type. The mark is named "Aura" and the title is "Design",
  so the link is still named "Aura Design". The script stands on the baseline of "Design"
  in any face: it is set inside a line of the title's own type and takes no height in it
  (`seated` in `site/lib/sign.ts`, `.demo-lockup` in `site/demo.css`), which measures
  within 0.01px in both the design system's face and the system's. The logo now says its
  own weight, slant and tracking: inside the bold title's type it had been thickened by
  the browser. On a right-to-left page the lockup still reads from the left. With "Design" on the
  pill's centre line, as the kit sets a title, the name rode high in the pill: a script's capital stands far above its small letters, so the A came
  within 4px of the top with 13.5px under the baseline. The lockup is now lowered 2px as
  one, script and "Design" together, so the baseline is still shared: 6px over the A, 11.5px
  under the baseline. Lowering the script alone was tried and read as a misaligned
  baseline; 3px as one set "Design" visibly low. The logo page shows 0, 2 and 3px side by
  side. It is done in the demo (`--demo-lockup-drop`, padding at the top of the pill), not
  in the kit: a title without a tall mark beside it belongs on the centre line. The logo's
  colours are set for every demo page (`site/layouts/Demo.astro`) and follow the capsule's
  `data-glass-scheme`, so over a dark picture on a light page the letters are white and
  the lines are the dark set. The tab icon is unchanged. Still open: how many lines, their weights, the caution above about
  five colours in spectrum order, and outlines of the word for a machine without the face.
  Of six inks shown in that face (black `#0b0c10`, `#24262c`, `#34373e`, `#474a52`,
  `#5b5f68`, and an indigo `#262b4f`) he settled on the indigo for the letters on a light
  ground; on dark they stay white. The name in type is kept small at the foot for
  comparison. For a real logo the word has to become outlines, and the face's licence has
  not been checked for that. Nothing is applied yet,
  so the header and the tab's icon are unchanged. No search was made for marks that look
  alike, and the typeface's licence has not been checked for use in a logo.
- **The typeface.** The demo's text, and the text in its stand-in render, is set in the
  design system's typeface from three files in `site/fonts`, loaded by the demo's layout.
  The kit loads none. The files are not packed; without them the demo falls back to the
  system's font.

## 15. The room's parts

Built on 2026-12-09, after the header, the search and the logo: the pager, the loupe with
its spec list and callout, the bento grid and tile, the kicker and the colophon. In use at
`/room/`, one by one at `/parts/`. Not yet reviewed.

- **The loupe is a glass frame round a render**, as a card in search is: the material on
  `::before`, the host over it. Three places, top to bottom: a line saying what is
  inspected, the stage, the measurements. The stage is a well (opaque since 2026-12-09)
  with the grid drawn in it as one square of hairline, repeated by an SVG pattern: no gradient, and a line that
  stays a hairline at any zoom.
- **It is up while `html[data-redlines]` is `on`.** The hook the gallery already flips. No
  script, nothing to bind or tear down, and nothing to get out of step with the toggle.
- **How it comes and goes.** From the start side, 56px, and back the way it came, on one
  clock for the panel and the words: 720ms on `--chrome-ease-emph`, inside the brief's 600
  to 900. Nothing is scaled and nothing overshoots. The owner's standing preference
  asks for the same: an opening holds still, moves on one clock, never distorts, and moves
  with weight; quick away, caught at the end, no bounce. The fade is on
  the glass and on its contents separately, never on the panel, which would leave the glass
  nothing to see through (decision 3). Less motion asked for: no travel, 120ms.
- **The pager holds its place.** In the demo the words and the loupe share one cell, as
  tall as the taller, with the pager under it, so the thing just pressed does not move when
  the two swap (the owner's standing preference: what the reader chose holds its place). That is the
  gallery's layout to make; the demo shows it.
- **The stage can give up height.** `--chrome-loupe-stage-h`, added when the first look in
  a real window (1097 by 611) had the loupe pushing the pager off the first screen.
- **Spec rows keep one skeleton** (the owner's standing preference: a repeated shape keeps its skeleton):
  name, value, token, on a shared grid. A swatch has its own place before the value, kept in
  every row of a list that has any, so values stay in one line; `swatches` keeps it in lists
  that take each other's place, so values do not move from one variant to the next. A row
  with no token leaves the place empty. Values and tokens are wrapped in `bdi`: on a
  right-to-left page `#2f6fed` otherwise reads `2f6fed#`. A long token wraps before
  anything is cut.
- **The callout is a capsule with a dot on its edge.** The dot is the end of the gallery's
  line, in `--chrome-alert`, ringed in the sheet's colour to stand clear of line and glass.
  It can sit on any of four edges.
- **One geometry for every card**, asked for at first sight: every surface in the cards has the same corner geometry, and
  the paddings are all even and balanced. Measured before: the loupe's text was 16 from the top, 20 from
  the sides and 12 from the bottom; a tile's caption had a 10 corner, 12 in from a 28 one;
  text under a well sat 11 below it and 20 above the edge. Now seven variables on `:root`
  (`--chrome-card-*`, in [Chrome contract](contract.md)) hold it for the loupe, both tiles and search's
  cards: a well is 8 in with a 20 corner inside the card's 28; a caption capsule is 14 in
  with a 14 corner; text is 16 from every edge and 16 from a well. Text is trimmed to its
  capitals and its baseline, so the 16 is to the letters and not to an invisible line box,
  and measures the same on all four sides. A list of specs has no padding of its own.
- **Where the glass is**, also asked for then: liquid glass used
  appropriately. Read as: the real material, lens and all, on what floats over content,
  and none on content. So a tile's caption and the callout went from the flat `chip`, which
  has no lens, to small lensed capsules, which bend the render or the picture under their
  rims; the loupe is the thick panel; the pager's buttons are capsules. The lens on a
  capsule this small is the header's, at 28 high and not 36. That reading is mine, and the
  chip and the capsule are side by side at `/parts/` for it to be confirmed. (The first
  reading also kept the room's tiles opaque. His choice the same day made them glass.)
- **A tile is the card search has.** The brief's tile is content first: an opaque well,
  the caption on a glass chip. Search's cards, accepted on 2026-12-08, are glass frames.
  Both were built and put side by side, and on 2026-12-09 the owner chose to stay consistent with
  search. So the room's grid wears the glass frame, `BentoTile` defaults to it, and the
  brief's tile is kept as `surface="quiet"`. It is a second place where the kit uses glass
  for content, which the brief does not. In the demo every tile has a note, as every item
  in search has, so that the wells in a row end on one line.
- **A card is clear glass round a solid well** (2026-12-09). With colour behind the grid
  (decision 14), the review asked for the text area to be clearer blur than frost, since
  the inner frosted container holds the visuals. What reads as frost is the band of
  decision 2: light glass lifts what is behind it, dark glass dims it. So a card has
  `--chrome-tile-frost`, the share of that tone it keeps, and the band opens at both ends
  by that share. The first build opened only the light end, and he saw it: light mode seemed clearer than dark, and the glass treatment
  has to be applied consistently. Both ends move together now.
  He then asked for sliders, tried values, and set them: blur 1.5px, frost
  0.50, and all card wells solid. So, for every glass card, in the room's grid
  and in search: the blur is 1.5 px (`--chrome-tile-blur`; a panel's is 5), the frost is
  0.5, and the well is the page's sunken surface, opaque, in the page's theme
  (`--chrome-card-well`). The loupe's stage is a card's well and is solid too, with its
  grid back in a line colour of the page's, as the brief had it. A well that is not yet on
  view in search keeps its hairline.
  Less tone and less blur is less protection for text. With the note in ink at 88%, as it
  was, a dark card's note measured 4.56:1 in the room and 4.45:1 at one moment over
  search's word, against the brief's 4.5:1. His answer: full ink for the note, and the loupe stays solid. The note is in full ink, and so is the name of a card not yet on
  view, which was at 88% too and is now lighter only in weight. Measured from pixels, the
  lowest over the moments and places looked at:

  | ground | name | note |
  | --- | --- | --- |
  | the room, light (eight) | 8.2:1 | 7.4:1 |
  | the room, dark (eight) | 6.4:1 | 5.5:1 |
  | search, light, the word at full strength (nine) | 7.8:1 | 7.9:1 |
  | search, dark, the word at full strength (twenty) | 6.8:1 | 4.3:1 |

  That last one is under 4.5:1 at two or three moments of the twenty (4.30 to 4.49 over
  two runs; the median is about 6): a bright dot of the word's halo is right behind a
  letter, and a blur of 1.5 px no longer softens it. Everywhere else it holds. Full ink
  raised the middle and not the floor. What was tried on search's cards, the same twenty
  moments, one run each, and a run differs from the next by about 0.2:

  | blur | frost | lowest | median | under 4.5:1 |
  | --- | --- | --- | --- | --- |
  | 1.5 px | 0.5 (as set) | 4.30 | 5.9 | 2 |
  | 1.5 px | 0.55 to 0.7 | 4.1 to 4.4 | 5.2 to 5.6 | 2 to 4 |
  | 1.5 px | 1 | 5.29 | 7.3 | 0 |
  | 3 px | 0.5 | 3.95 | 6.7 | 2 |
  | 5 px | 0.5 | 4.57 | 6.8 | 0 |

  So a little more frost does not cover it, and neither does a little more blur. Full
  frost on search's cards does, with room; a blur of 5 px does, barely. Either makes
  search's cards differ from the room's, against staying consistent with search. The
  values are his and are kept, and this is open.
  "Card blur" and "Card frost" are still on sliders in the sandbox strip; they come out
  when he says the values are settled.
- **The grid's cells are square and sized from the grid's own width**, with container
  queries, so a grid in a narrow column collapses when it is narrow, wherever the window is.
- **In the demo, not the kit:** the leader line and where its label sits, the four variants
  and what the pager does with them, and the renders in the loupe and the tiles, which are
  canvases.
