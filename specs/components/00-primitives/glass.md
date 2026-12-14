---
id: glass
kind: primitive
family: primitives
name: "AuraGlass (panes, lenses and what lies behind them)"
summary: "Draws the glass material: still panes, lenses that travel, and the picture they bend."
status: built
size: L
logic: true
deps: [pressable, focus-and-keyboard]
---
# AuraGlass (panes, lenses and what lies behind them)

> Draws the glass material: still panes, lenses that travel, and the picture they bend.

| | |
|---|---|
| Category | Primitives |
| Tier | Internal rendering primitive |

## Purpose
The one place glass is drawn. Components that have a glass form ([glass](../../foundations/glass.md), Where it goes) build it from these pieces and never draw glass themselves.

**Use when**
- A component's spec has a Glass section and the theme's material is `glass`.

**Don't use when**
- The material is `flat`. Ask `AuraGlass.of(context)` first and draw the flat form when it says no.
- The component is content: a card, a row, a field. Glass there reads flat.

## Anatomy

| Piece | What it is |
|---|---|
| `AuraGlassBackdrop` | Declares what lies behind the glass inside it: a painter; a picture of a page (`.picture`); or a painter laid over the backdrop already declared (`.over`). May paint less on screen than glass reads (a fade over a page that is already drawn) |
| `AuraGlassHost` | A page and what floats over it. The page is pictured; what floats reads the picture. Built from `AuraGlassPicture`, `AuraGlassPictured` and `AuraGlassBackdrop.picture` for hosts that lay the two out themselves |
| `AuraGlassPane` | A still pane the size of its box, with a child on it. Its `cut` names the sides of the box that are an edge not its own (`AuraGlassCut`: left, top, right, bottom; none unless given), as a bar meets the screen's top and sides |
| `AuraGlassCovered` | A solid surface that covers what is declared behind, as a sheet does: what stands on it has nothing declared behind it |
| `AuraLensTrack` | A rail of equal slots with a lens that rests on one, opens under a press, is dragged, and glides to the slot it is let go over |
| `AuraGlassPress` | What a pressed pane does, given to the pane as its `press`: grows, lets light in where it was touched, follows a pull, and joins glass it comes near. Open, the glass clears of its tint unless it keeps `openFrost` of it (0 to 1, a share of the tint at rest): a tinted button stays tinted, and what it shows stays on it as much as the tint does |
| `AuraLensField` | Lenses the component moves itself, on a rail of its own: a range picker's two thumbs, a slide confirm's handle. The component gives the rail's box and radius (or no rail, and then nothing swells or bends), each lens's box, corners, openness (or a pressed flag the field springs itself) and how far it grows open, what is written on the rail and on each lens, and the flat look a closed lens is. The lenses are drawn as `AuraLensTrack` draws its lens, by the same code: the same pictures, swell, bend behind the lens and joining. Gestures, snapping and semantics stay the component's |
| `AuraReduceTransparency` | The host's flag that turns glass opaque. Moved here from the nav pill, which keeps exporting it |

Parts, for the gallery: `glass-pane` on a pane, `glass-rail` and `glass-lens` on a lens track and a lens field, each inside the component's own part where it has one.

## Variants
None. The look is the theme's `glass` tokens. A component passes only what is its own: the shape, the tint and ink colours, the sizes at rest and open, and what is written on the rail.

## Sizes / Dimensions
- Every optic is a `glass` token ([glass](../../foundations/glass.md#tokens)), in units of the glass's own height, so a pane 44 high and one 60 high are the same glass.
- A pane taller than `paneOpticsHeight` keeps the optics of a pane that tall, so a tall pane's rim, bend and shadow are a bar's, and a pressed pane up to that height opens exactly as before.
- A pane's corner radius is the component's. The bevel is never wider than 1.2 x that radius.
- A lens track's geometry: the rail, its inset, the slots, the lens at rest (the flat selection's box) and the lens open (the component states how far it grows up and down, and across). Open, the lens stands out past the swollen rail by the same margin all round and is concentric with the rail's round ends; where the slots are too narrow for that the lens is wider than its share and the ends keep their fit.
- The rail swells by `trackSwell` while its lens is open, and what is written on it does not move.

## States

| State | Pane | Lens |
|---|---|---|
| Rest | Still glass | Closed: the component's flat selection, or still glass where the rail is a pane |
| Pressed | With `AuraGlassPress`: grown, lit where touched | Open under the finger; the rail swollen; the rail's edge bent inside the lens's wall |
| Dragged | With `AuraGlassPress`: pulled a little after the finger | Follows the finger along the rail, past its ends through a rubber band |
| Let go | Springs back | Glides to the nearest slot, then closes. A click glides to the slot clicked, however long it was held |
| Near other glass | Joins it | Joins it; the body last touched is drawn on top |
| Focused | The component's focus ring, outside the glass | The same |
| Disabled | As rest at the component's disabled opacity; no press | Does not open |

### Shown states (for the gallery)
`AuraShownState.pressed` holds a pane grown and a lens open on the selected slot. `hovered` and `focused` are the component's.

## Layout & behaviour
- `AuraGlass.of(context)` answers what a component may draw: nothing (`flat`, or the shader did not load), opaque (transparency is off, with or without the outline), a lens only (nothing is declared behind), or pane and lens.
- What stands on glass sees nothing declared behind it ([glass](../../foundations/glass.md#where-it-goes), rule 5): on a pane, a lens track or a lens field `AuraGlass.of` answers a lens only, or nothing with transparency off. Glass beside a pane under the same backdrop is unaffected, so a bar and a circle that join stay glass. What stands on an `AuraGlassCovered` surface sees nothing declared behind it either: the surface is solid and covers it.
- A pane takes a picture of what is behind its own box and takes it again when the backdrop says it changed. It is drawn in one shader pass.
- **First frame.** Glass built after the shader has loaded is glass on its first frame, so a menu or a dialog that appears in place shows no stand-in. A pictured page that no glass was reading is pictured at once, as it was last painted, when glass starts to read it, so that first frame reads the page and not the ground.
- **Cut sides.** A pane's cut side has no rim, no bend and no shadow, and the picture is read straight there; the glass is whole up to the edge. A corner keeps the pane's radius unless both its sides are cut, and is square then. The pane's own edge runs out toward a cut side with no seam: round a corner its rim and bend fade with the turn, and at a corner squarer than the bend is deep they fade along the edge over what the corner lacks. The band the rim mirrors runs on along the edge as if the cut side were not there, and fades out over the corner's radius, or the bend's depth if that is more. A component whose pane meets the screen's edge says which sides are cut rather than running the pane past the screen. A pressed pane is never cut.
- What a backdrop paints takes no hits: a tap or a scroll where no child of it stands goes to what is behind, so a fade laid round a dock does not catch what lands on the page through it.
- A lens reads what lies beneath it: the backdrop, the rail, and what is written on the rail, painted by the component through one callback the track calls for each layer: at rest, seen through the lens, and on the lens in the selected ink. Pictures of the open lens are taken in steps of the press and reused.
- **A ground it does not know.** A lens track or lens field with nothing declared behind it is told the ground it stands on by its look's `surface`, or not told: `surface` left null (or clear) where the control cannot know what it stands on, a row that takes a press wash, a card. Then where the open lens's picture has nothing painted (past the rail and what is written on it) the lens is clear: what is really on screen there shows through it, unbent, under the lens's own light, shading and shadow. Inside the rail nothing changes, a closed lens is as it was, and the lens's lights take `surfaces.paper` as the ground. The rail and what is written on it are not painted under the open lens, which holds them already, bent. With a backdrop declared or an opaque ground given, nothing changes. Where the picture's edge meets what is not in it, the colours are not split.
- Glass bodies in one backdrop know of each other, so they can join.
- **Moving.** Glass is told where it stands in its backdrop, its offset and its scale. A route's transition or a drag can move glass without painting it; after each frame that is drawn anyway, a pane, a pressed pane, a lens track and a lens field compare where they stand with where they were painted and are painted again where they stand. They are a frame behind as a move begins, and ask for no frame while still. While a pane moves it reads a picture taken ahead of it on its path, eight frames at its speed and never more than its own quad again, and takes the picture again where it stops, so at rest it looks as it always has. A track and a field take theirs again on every frame they move.
- A pictured page costs nothing while it is still or while no glass listens. Each picture is disposed of when the next is taken.
- Reading direction: slots, the lens's travel and its rubber band mirror in RTL.

## Motion
The springs and the stretch are `glass` tokens. Reduced motion: the selection jumps to its place and no lens opens; no swell, stretch, overshoot or joining ([glass](../../foundations/glass.md#what-stands-in)). The pieces tick on one clock, only while something moves.

## Accessibility
- A lens track is one node with the component's label; each slot in it is a button, selected or not, named by the labels the component gives. A still pane is its child's. A pressed pane is a button with the label it is given.
- A lens track takes the keys the component gives it: arrows move the selection one slot, Home and End go to the ends.
- Opaque forms follow [glass](../../foundations/glass.md#what-stands-in).

## API
```dart
AuraGlass.of(context)            // AuraGlassForm: none, opaque, outlined, lens, full
AuraGlassBackdrop.isDeclared(context)  // bool: false where nothing is behind, and on glass
AuraGlassBackdrop({painter, onScreen, token, child})
AuraGlassBackdrop.picture({picture, ground, painter, token, child})
AuraGlassBackdrop.over({painter, token, child})
AuraGlassCovered({child})        // nothing is declared behind what stands here
AuraGlassHost({page, floating})
AuraGlassPane({radius, tint, surface, frost, blur, press, cut, child})
                                  // blur: a still pane's own, the theme's unless more
AuraGlassCut({left, top, right, bottom})   // AuraGlassCut.none: the pane is whole
AuraGlassPress({onTap, paintContent, contentKey, grow, semanticLabel, focus, openFrost, ...})
AuraLensTrack({count, selected, onSelect, labels, paintOption, look,
               inset, trackHeight, frameHeight, trackRadius, thumbRadius, ...})
AuraLensField({lenses, look, rail, railRadius, paintBeneath, glassRail, swell, bendRail, child, ...})
AuraFieldLens({box, radius, openness, pressed, grow, paintOnLens})
AuraLensTrackLook({surface, track, thumb, line, lineWidth, focus, contentKey, paneFrost})
                                  // surface null: the ground is not known
```
Names inside may differ; the pieces and what each owns may not.

## Example
```dart
final form = AuraGlass.of(context);
return form.pane
    ? AuraGlassPane(radius: r, tint: colors.surfaces.surface2, surface: colors.surfaces.paper, child: bar)
    : flatBar;
```

## Tests
Logic only: a lens track's geometry (the lens fits the rail's ends at the first and last slot for 1 to 5 slots; the swell rule), the spring reaching its target, `AuraGlass.of` for each row of What stands in, the height a pane's optics come from, a pane moved or scaled without being painted being painted again where it stands, a pane built after the shader has loaded being glass on its first frame, a tap on a backdrop's painted area where no child stands reaching what is behind it, an open lens of a field with no ground showing the red box beneath it outside the rail, and a cut pane over a coloured page with no step along a corner's diagonal (at 3x, a round corner and a square one). No golden of the shader until a component in glass is certified.

## Related
[glass](../../foundations/glass.md), [theming](../../foundations/theming.md), [pressable](pressable.md), [nav-pill](../10-navigation/nav-pill.md), [segmented-control](../02-inputs-and-forms/segmented-control.md).
