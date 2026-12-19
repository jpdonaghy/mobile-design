[Aura wiki](../index.md) · [Gallery](../reference/site.md)

# Feature device study

From the repository root with the gallery already built, run `node studies/devices/serve.mjs` and open [Schedule](http://127.0.0.1:4600/). The server uses the built gallery in `dist`. Choose **Live** to interact with Schedule, or **Inspect** to explore the parts of a scene.

- Switch between iPhone, iPhone Duo and iPad. Fold and Unfold switch between Duo displays. Rotate turns the iPad. Direct links accept `?device=iphone`, `duo`, `cover`, `ipad` or `portrait`. The current device and phone scene survive a reload.
- Schedule uses the gallery's live iPhone scenes. Its other displays are an interactive HTML sketch using the same sample week. Pick a day, change weeks, fold the Duo or rotate the iPad. The sketch shares selection across those displays. The separate Flutter phone scenes keep their own state.
- Clock, Timecard and Time off keep their live phone layouts centered until a wider scene exists. The selector and frame do not depend on any Schedule-specific markup.
- Fold and Rotate use temporary views of the two layouts. Press again during a turn to reverse it. Reduced motion skips the turn. Once it settles, only the live display remains.

## Connecting a scene

Register a Flutter scene in the gallery as usual and rebuild. Add its ID to the screen’s `layouts` in the feature’s [gallery definition](../reference/site.md#gallery-publishing). An explicit mapping takes precedence over both the Schedule sketch and the centered fallback. Several source scenes can point to the same destination to combine the week and day, for example. The gallery mounts at most one Flutter view for the frame and reuses it by updating `data-scene` and `data-screen`. The Feature team owns the layout inside that screen, including device-appropriate status areas.

The frame sizes are illustrative layout units. The Duo's two aspect ratios follow [Apple’s display specifications](https://www.apple.com/iphone-duo/specs/). Its open layout uses a continuous canvas with room around the fold, following [Apple’s Duo guidance](https://developer.apple.com/design/human-interface-guidelines/designing-for-iphone-duo). The iPad places day details beside or below the calendar.

With the server running, `node studies/devices/check.mjs` exercises the selector, the Schedule sample, Draft, compact viewports and Flutter fallbacks in a fresh Chrome profile.
