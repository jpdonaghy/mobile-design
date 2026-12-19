[Aura wiki](../index.md) · [Gallery](../reference/site.md)

# Aura · Continuity

Run `node studies/continuity/serve.mjs` from the repository root and open
[Continuity](http://127.0.0.1:4598/). The server reads an existing gallery build
including its Flutter bundle. It serves an additional study layer on loopback.
It doesn't write to the build or change the published site.

The opening selection is Button, Switch, Progress ring, Rating, Avatar and Range
picker. Search filters the gallery's component names. Each result opens its real
component route. The six featured drawings have individually measured geometry.
Other components use the highlighted slot or a centre placement as a fallback.

- Switch between Afterlight and Draft with the gallery theme picker.
- Choose the speed indicator or press S for 0.4× playback. Press R or the circular
  arrow on a component to replay the trip in both directions.
- Use Results, Esc, or browser Back to return to the same search. Back during
  the flight reverses it. A return from further down the page skips the flight
  if the phone is no longer in place.
- The gallery's own light/dark control is in the phone page's dock.
  Reduced motion skips the study animation and disables replay.

The results field keeps a single still of Northern Lights. The room retains the
gallery's live ambient artwork and Prism. Astro keeps the field across navigation.
The selected print supplies the ink, the phone reports its highlighted rectangle,
and the controller interpolates between them. The small overlay canvas is removed
at rest. The gallery loads its below-fold variant views lazily in this preview.

Run `node studies/continuity/check.mjs` against the running server for Chrome
checks. The timing sample is the interval between animation callbacks during
the six forward and six return trips at 1440 × 900 and 2× resolution. It does
not measure GPU usage or frames delivered by the display. The startup number
includes page preparation and the time for Flutter to report its slot. The
initial tile lift starts when selected, before that measurement ends.
