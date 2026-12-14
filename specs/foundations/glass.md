---
id: glass-material
kind: foundation
name: "Glass"
summary: "The glass material: where it goes, what it is made of, and what stands in for it."
status: spec
---
# Glass

> The glass material: where it goes, what it is made of, and what stands in for it.

Related: [theming](theming.md) (the `material` axis), [radii-elevation-surfaces](radii-elevation-surfaces.md), [motion](motion.md), [interaction-and-accessibility](interaction-and-accessibility.md), [overlays](overlays.md). Drawn by one primitive: [glass](../components/00-primitives/glass.md).

## What it is

One material in two forms.

- **A pane** sits still: a bar, a menu, a rail. It shows what is behind it through a light blur and a tint, bends the picture at its rim, carries a rim of light and casts a soft shadow. Where it meets an edge that is not its own, as a bar meets the screen's top and sides, that side is cut: no rim, no bend, no shadow, and the glass runs whole to the edge.
- **A lens** is a pane that opens: under a press, or while a selection travels. It bends more, enlarges what is under it a little, and splits colour at its rim. At rest a lens closes to the component's own flat selection; on a rail that is a pane it closes to still glass, tinted as the component says.

Glass is never frosted. The middle is a light blur with the tint over it; the tint, not the blur, is what makes ink on glass readable. A still pane whose words lie over a page's words, as a dialog's do, may raise its blur a little so the two do not mix; it may not lower it, and it stays a light blur.

## Where it goes

1. **Only in `material: glass`.** In `flat` nothing here applies and every component is drawn as its spec's body says.
2. **A surface is a pane only where something is behind it.** A bar, menu, toast, dialog or floating button that floats over a page is a pane, because the page has been declared as what lies behind it (see [What is behind](#what-is-behind)). The same component in a page's flow, with nothing declared behind it, is drawn as in `flat`. A sheet is solid in both materials (the owner's pick), and what stands on it is in its flow: nothing is declared behind it.
3. **A selection that moves is a lens wherever it stands.** A segmented control's thumb, a switch's thumb, a nav pill's marker, a page indicator's dot, a range picker's thumb, a slide confirm's handle. The lens reads the component's own track and what is written on it, so it needs nothing declared behind it. The track is flat in a page's flow and a pane over a page.
4. **Never on content.** Cards, list rows, fields, tables and banners have nothing behind them: glass there reads flat. They stay as they are.
5. **Glass is not laid on glass**, except a lens on its own track, and two bodies that join (below).
6. **A component's spec says which of its parts are glass**, in a Glass section. A component without one has no glass form.

## Tokens

Fixed tokens, chosen by brightness only (theming.md, rule 8). The optics are in design units, so every length scales with the glass: a pane's own height is 120 units, and a lens's own height is 80 units (a pressed pane opens as a lens of its own height). A pane taller than `paneOpticsHeight` keeps a bar's optics: its units are those of a pane that tall, and so are those of the lens it opens into. Read through the theme as `glass`; the primitive is the only reader of the optics.

### Pane

| Token | Light | Dark | What it is |
|---|---|---|---|
| `paneFrost` | 0.5 | 0.6 | Share of the tint over the picture. 0.6 in dark gives light ink 4.6:1 over strong colour |
| `paneBlur` | 1.5 | 1.5 | Deviation of the light blur over the whole pane, and of the soft picture a lens reads, logical pixels. A still pane may ask for more |
| `paneFarBlur` | 7 | 7 | Deviation of the far picture the rim mirrors, logical pixels |
| `paneSaturation` | 1.25 | 1.25 | Colour of what is behind, lifted so the tint does not grey it |
| `paneBevel` | 34 | 34 | Width of the bending rim, units; never more than 1.2 x the corner radius |
| `paneBand` | 12 | 12 | Width of the band that bends when it does not follow the bevel, units |
| `paneRefract` | 16 | 16 | How far the rim moves the picture, units |
| `paneDispersion` | 0.1 | 0.1 | Colour split at the rim |
| `paneLight` | 0.7 | 0.7 | Strength of the rim's light and the shadow: 0 flat, 1 full |
| `paneMirror` | 0.6 | 0.6 | How much of its surroundings the rim mirrors |
| `paneShadow` | 0.1 | 0.1 | Shadow opacity |
| `paneShadowSoftness` | 26 | 26 | Shadow blur, units |
| `paneShadowOffset` | 14 | 14 | Shadow drop, units |
| `paneOpticsHeight` | 64 | 64 | A pane taller than this keeps the optics of a pane this tall: its bevel, band, bend and shadow are a bar's, not grown with its height. Logical pixels. Estimated |

### Lens

The lens fully open. Between rest and open every value moves with the press.

| Token | Light | Dark | What it is |
|---|---|---|---|
| `lensBevel` | 55.8 | 55.8 | Width of the bending rim, units |
| `lensRefract` | 33.3 | 33.3 | How far the rim moves the picture, units |
| `lensMagnify` | 0.12 | 0.12 | How much what is under the lens is enlarged |
| `lensDispersion` | 0.12 | 0.12 | Colour split at the rim |
| `lensBlurCenter` | 0.35 | 0.35 | Blur in the middle of the lens |
| `lensBlurEdge` | 2.2 | 2.2 | Blur at its rim |
| `lensShadow` | 0.12 | 0.12 | Shadow opacity |
| `lensShadowSoftness` | 30.6 | 30.6 | Shadow blur, units |
| `lensShadowOffset` | 19.8 | 19.8 | Shadow drop, units |

### Press

What a rail and its lens do while the lens is open.

| Token | Value | What it is |
|---|---|---|
| `trackSwell` | 0.071 | A rail grows by this share of its height, about its centre, while its lens is open. Along its length it grows by the same amount, more where the lens's own growth needs it to stay concentric with the rail's round ends |
| `behindShift` | 0.05 | Through the lens the rail's edge is seen moved inward by this share of the lens's height |
| `behindReach` | 0.033 | That shift comes in over this share of the lens's height from the lens's wall, fast at first and then level: `shift x (1 - exp(-depth / reach))` |
| `behindSplit` | 0.1 | Colour split on the rail's edge seen through the lens |

The open lens stands out past the swollen rail by the same margin all round, concentric with the rail's round ends; on the measured reference that margin is one gap. How far it grows open is the component's to state.

### Joining

Two bodies of glass that come close melt into one, as a drop of water does into a pool.

| Token | Value | What it is |
|---|---|---|
| `joinReach` | 8 | Two bodies begin to join once the gap between them is under this, logical pixels; they are one at half of it |
| `joinSoftness` | 14 | How soft the bridge between them is once they are one, logical pixels |

The body last touched is drawn over the other. Across the bridge the tint, blur and bend of the two are mixed, so the join shows no seam.

### Motion

Springs, as speed (radians a second) and damping ratio (under 1 it overshoots).

| Token | Speed | Damping | What it is |
|---|---|---|---|
| `springPress` | 16 | 0.6 | The lens opening and closing |
| `springSlide` | 14 | 0.75 | The lens gliding to a new selection |
| `springDrag` | 40 | 0.999 | A dragged lens following the finger |

| Token | Value | What it is |
|---|---|---|
| `stretchPerSpeed` | 0.00016 | A travelling lens lengthens along its travel by this x its speed in pixels a second, and thins across by the square root of that |
| `stretchMax` | 0.2 | The most it lengthens |
| `endReach` | 10 | How far a finger past the rail's end pulls the lens after it, through a rubber band, logical pixels |

A click always glides the lens to where it was aimed, however long the press was held.

## Legibility

- Ink on glass meets the contrast in [interaction-and-accessibility](interaction-and-accessibility.md) against the worst that can lie behind it. The tint (`paneFrost`) is what guarantees it; a component may raise it and may not lower it.
- Under a pane the page's colour may be laid over the picture so a bar's ink reads (a nav pill's fade). That fade is the component's to state.

## What stands in

| When | What is drawn |
|---|---|
| `material: flat` | The component as its spec's body describes |
| Nothing is declared behind a surface | The surface as in `flat`. Lenses still open |
| Transparency is turned off (the host's `AuraReduceTransparency`) | The component's own flat surface, where its spec says so ("drawn as above"). A pane a component still builds is opaque: the tint laid over `surfaces.paper`, no optics, no shadow of glass. Lenses become the flat selection, and move as in `flat` |
| More contrast is asked for | The component's own flat surface, where its spec says so. A pane a component still builds is drawn as with transparency off, plus a 1 px outline in `hairlines.lineStrong` |
| Motion is reduced | The selection jumps to its place, as in `flat`. No lens opens: no swell, stretch, overshoot or joining. A pane is still glass, and still |
| The shader cannot load | As `flat` |

## What is behind

Glass is drawn by a shader, and a shader cannot read the screen on every platform. So what lies behind glass is declared.

- **Painted.** A host that can paint what is behind (a flat ground, a painted picture) gives a painter.
- **Pictured.** A host with a page of widgets marks the page; a picture of it is taken after each frame in which it was built, painted or scrolled, then twice more, 250 ms and 700 ms later, for what settles late, and only while some glass over it is listening. When glass starts to listen and the picture is out of date, one is taken at once of the page as it was last painted, so glass that appears reads the page from its first frame. It is taken at the screen's pixel ratio, at most 3. The page is on screen as itself; the picture is only what glass reads.
- **The component's own.** A lens reads its own rail and what is written on it, painted by the component. A component that cannot know what it stands on gives no ground, and past its rail the open lens is then clear: what is really there shows through it, unbent, under its light and shadow.

A page that is pictured does not declare itself to what is inside it: a component in the page's flow has nothing behind it (rule 2).

The budget is 60 frames a second with glass on screen and the page scrolling beneath it.

## Measured and estimated

- **Measured** on two reference pictures of a two-button rail, at rest and pressed: `trackSwell`, `behindShift`, `behindReach`, and that the open lens stands one gap out past the swollen rail.
- **Ported** from an open-source model of the material (MIT): the lens optics and the springs.
- **Estimated**, by eye: every pane token (`paneOpticsHeight` among them), `behindSplit`, `joinReach`, `joinSoftness`, and the stretch.
- No pane, menu, toast or dialog has been measured against a reference yet. Their glass sections say so.
