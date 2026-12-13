---
id: nav-pill
kind: component
family: navigation
name: "AuraNavPill"
summary: "The floating bar at the bottom of the app that switches between one to five workspaces."
status: review
size: L
logic: true
glass: true
deps: [icon, glass]
---
# AuraNavPill

> The floating bar at the bottom of the app that switches between one to five workspaces.

| | |
|---|---|
| Category | Navigation |
| Tier | Full-bleed |

## Purpose
The bar at the bottom of the app, a capsule of 1 to 5 icons, one for each pinned workspace. A glass marker that people can drag shows the current one. An optional separate button with a grid icon at the start opens workspace settings. The bar floats over scrolling content on a fade of the page colour. Labels are read aloud and never drawn.

**Use when**
- People move between the workspaces they have pinned, from one to five.

**Don't use when**
- People switch sections inside a page. Use [Tabs](tabs.md).

The glass is drawn by the component: a tint, a backdrop blur of 5, lit rims and a shadow drawn only outside the shape, so it never darkens the glass. The platform's native glass material may stand in where one exists.

## Anatomy
1. **Scroll-edge backdrop (scrim)** — non-interactive layer behind the dock, full dock-region size.
2. **Destination capsule** — one glass surface (60 high, fully rounded) holding N equal slots.
3. **Destination icon** — 24 px glyph per slot (outline unselected, filled selected).
4. **Selection indicator** — glass capsule behind the active icon; draggable; hidden when `active` matches no destination.
5. **Config satellite** (optional) — separate 60x60 glass circle with a 22 px `grid` icon, at the logical start.
6. **Badge dot** (optional) — 6 px dot at the top-end corner of an icon.
7. **Semantics/hit overlay** — transparent layer carrying labels, roles, selected state and (single-destination only) taps.

Part ids, back to front: `scroll-edge-backdrop`, `destination-capsule`, `selection-indicator`, `destination-icon`, `badge-dot`, `config-satellite`, `semantics-hit-overlay`, `focus-ring`.

## Variants
| Axis | Values |
|---|---|
| Brightness | Light recipe, dark recipe (below) |
| `scrollEdgeEffect` | `soft` (default), `hard` |
| `fluid` | false (fill width), true (hug) |
| Accessibility | normal glass; Reduce Transparency (opaque); Increase Contrast (opaque + outline) |

### Scroll-edge effect
| Value | Visual |
|---|---|
| `soft` | Vertical gradient over the whole dock region: `surfaces.paper` @ 96% at the bottom, 30% stop still 96%, fading to paper @ 0% at the top (stop 100%). No separator. Light `#F8F9FB`, dark `#13151D` |
| `hard` | Flat opaque `surfaces.paper` with a 1 px top border `ink.quaternary` (light `#54565A`, dark `#9AA1AD`) |
The scrim never takes pointer input.

### Glass recipes (normal, translucent)
| Property | Light | Dark |
|---|---|---|
| Blur | 5 | 5 |
| Tint (glassColor) | `rgba(32,32,32,12/255)` (~4.7% of `#202020`) | package dark-theme default |
| Rims | Lit rims: an all-round rim at 50% white, the top-start edge at 100%, the bottom-end edge at 70% | 11%, 44% and 24% white |
| Shadow | Drawn only outside the shape | same |

### Selection-indicator recipe
| Property | Light | Dark |
|---|---|---|
| Glass tint | `rgba(32,32,32,22/255)` (~8.6%) | `rgba(255,255,255,38/255)` (~14.9%) |
| Blur | 0 | 0 |
| Extra fill color | none | `ink.primary` @ 10% (`#F0F2F6` @ 10%) |
| Corner radius | capsule (fully rounded) | capsule |
| Expansion beyond slot | While dragged: 16 horizontal, 10 vertical (each side). At rest the selector is the slot inset by `s1` | same |

### Reduce Transparency / Increase Contrast (opaque fallback)
Both flags drive the same "flatten" step; Increase Contrast additionally draws an outline.
- Fill = the normal glass tint alpha-composited over `surfaces.paper`, forced to alpha 1. Light: `#EEEFF1` (from paper `#F8F9FB`). Dark: package dark tint over paper `#13151D` (exact hex depends on the package default).
- Optics off: thickness 0, blur 0, chromatic aberration 0, light intensity 0, ambient 0, rim 0, Fresnel 0, refractive index 1, saturation 1, glow 0, opacity multiplier 1, shadow elevation 0, whiten 0, edge absorption 0. Quality drops to minimal (no backdrop sampling, no shader).
- Indicator = indicator tint composited over the flattened surface fill, opaque. Light: `#DCDDDF`. Dark: package indicator tint (white @ ~14.9%) over the flattened dark fill.
- Increase Contrast only (`MediaQuery.highContrast`): 1 px outline `ink.tertiary` (light `#494F60`, dark `#C1C5D0`), corner radius 30, drawn over each surface (capsule and satellite) without changing layout. Reduce Transparency alone has no outline.
- Source flag: hosts provide `AuraReduceTransparency(enabled: bool, child: ...)` (inherited scope; subscribe so toggling rebuilds). No scope means false (glass is kept). The design system never reads OS state itself.

## Sizes / Dimensions
Constants (logical px): `navHeight` 64, `navBarExtent` 60 (= 64 - s1), `navSatelliteGap` 9, `navHorizontalInset` 12, `navItemTarget` 70 (preferred slot), `navItemMinTarget` 44, `navScrimRise` 24, `navBadgeDot` 6, `navIcon` 24, `navSatelliteIcon` 22, `navPrimaryActionGap` 12.

| Measure | Value |
|---|---|
| Capsule height | 60, corner radius 30 (`navBarExtent / 2`), centered in the 64 high hit row |
| Satellite | 60x60 circle (radius 30), icon 22 |
| Satellite to capsule gap | 9 |
| Outer inset | 12 start/end, 12 top and bottom around the 64 row |
| Capsule inner tab padding | `s1` = 4 each side (light recipe) |
| Icon-label spacing | 0 (no label) |
| Dock region height | `barBottom + 88 + 24` where `barBottom = max(safeBottom, 12) - 12`. No home indicator: 112. 34 pt inset: 22 + 88 + 24 = 134 |
| Scrim | fills the full dock region (it extends 24 above the 88 high bar region) |
| Hit slot | `slotWidth` x 64 (equal slots), config target 60x60 |
| Icon | 24 (selected and unselected); satellite 22 |
| Press scale | 1.04 (pill and satellite) |
| Drag magnification | 1.10 (selector while dragging; satellite 1.0) |

### Horizontal geometry (`resolveGeometry`)
Inputs: `maxWidth`, `destinationCount`, `hasSatellite`, `fluid`.
- `inner = maxWidth - 24`; `satelliteExtent = hasSatellite ? 60 : 0`; `gap = hasSatellite ? 9 : 0`; `available = inner - satelliteExtent - gap`.
- Must satisfy `available >= count x 44`, else invalid (assert).
- `natural = max(count x 70, 60)`; `maxSlot = max(70, 60) = 70`.
- Fill when `!fluid`, or `fluid` with a satellite and `natural <= available <= count x 70`. Then `destinationWidth = available`; otherwise `destinationWidth = min(natural, available)`.
- `slotWidth = destinationWidth / count`; group width = satellite + gap + destinationWidth; `groupStart = 12 + (inner - groupWidth) / 2`, i.e. the whole group (satellite included) is centered when narrower than available.
- Example: 390 wide, 5 destinations, satellite, not fluid: inner 366, available 297, slot 59.4. Fluid at 768 wide: destination width 350 (5 x 70), group centered.
- Layout runs in a forced left-to-right box; RTL is done by reversing the destination order and mirroring badges.

## States
| State | Visual |
|---|---|
| Unselected icon | outline glyph 24, light `ink.tertiary` `#494F60` / dark `ink.secondary` `#DCDFE9` |
| Selected icon | filled glyph 24, `wayfinding.active` (= `brand.primary`: light `#121524` / dark `#F0F2F6`) inside the selection indicator |
| Selection indicator | glass capsule behind active slot; hidden if `active` is null or not one of the keys (the selection index then defaults to 0 but nothing is drawn) |
| Pressed | glass bar scales to 1.04; interaction glow transparent |
| Dragging | indicator follows the finger, magnified 1.10, snaps to the nearest slot on release; selection is committed per package tab selection |
| Satellite | icon 22 `ink.tertiary`, press scale 1.04, glow `hairlines.lineControl` @ 10% (light bar only) |
| Badge | 6 px dot `negative.color` (light `#820500` / dark `#FFABA6`) with 1 px `surfaces.paper` ring, top 3 and end 3 outside the icon box corner |
| Focused | Keyboard focus ring on the selector's shape, on every slot and on the satellite; Enter or Space selects |
| Disabled / loading | not supported |
Satellite icon color is `ink.tertiary` in both brightnesses (light `#494F60`, dark `#C1C5D0`).

## Layout & behaviour
- 1 to 5 destinations (asserted). Equal-width slots; slots contract toward 44 before anything overflows.
- Dock region: bottom aligned, safe-area aware, sits above content; content scrolls underneath (it never collapses or hides).
- Toasts rest above the bar: the pill tells them where its top edge is, and a toast sits 8 above it.
- The satellite is independent of destinations (not counted); present only if `onConfigTap != null`.
- Badge anchors to a 24 box centered in the slot (22 box for the satellite) so slot layout is unchanged.
- `builder` on a destination or on the config action wraps its semantics/hit item without changing its slot size.
- Single destination: pointers bypass the glass bar (it divides by zero with one tab) and the tap is handled by the transparent overlay; a drag selector does not exist.
- Selection and activation fire a selection-tick haptic. `onSelect(key)` is called; the caller updates `active`.
- RTL: destinations reversed, satellite sits at the logical start (right).

## Motion
| Motion | Value |
|---|---|
| Selector slide | `durMedium` 220 ms, `decelerate` |
| Lens (the selector growing under a press or drag) | `durFast` 120 ms, `easeOut` |
| Press release | `durFast` 120 ms, `easeOut`; press-in is on the frame the touch lands |
| Glyph cross-fade (outline to filled, ink colour) | `navTint` 200 ms, `standard` |

Also: press scale 1.04, drag magnification 1.10, distortion constants `dragMaxDistortion` 0.8 and `dragVelocityScale` 10.0 (declared in tokens). Reduced motion: the selector slide, the press release and the lens jump to their end states, and the glyph fade is dropped.

## Accessibility
- Each destination: one node, role `button`, `selected` for the active one, label = `label`, value = badge text when present. Child glass semantics are excluded.
- Satellite: `button`, label `configSemanticsLabel`, value `configBadgeLabel`.
- Every slot and the satellite takes keyboard focus, with a ring on the selector's shape. Enter or Space selects.
- Hit slots are 64 high and at least 44 wide (minimum floor), config 60x60.
- Increase Contrast gives a 1 px `ink.tertiary` outline; Reduce Transparency yields opaque fill with no backdrop sampling. Both leave layout and interaction identical.
- Unselected icon contrast is `ink.tertiary` light / `ink.secondary` dark on the glass.

## Glass

In `material: glass` ([glass](../../foundations/glass.md)). Everything above still holds unless this section says otherwise. Glass is drawn by the [glass](../00-primitives/glass.md) primitive and every optic is a `glass` token; the numbers below are this component's own.

In `flat` the bar keeps the drawn glass above: a tint, a blur of 5 and lit rims. In `glass` it is liquid glass, where the page is declared behind it; with nothing declared it is drawn as in `flat`.

| Part | In glass |
|---|---|
| `scroll-edge-backdrop` | Half of the fade above: `surfaces.paper` at 48% from the bottom to the 30% stop, clear at the top. It lies under the glass, so the glass bends it with the page. `hard` is unchanged |
| `destination-capsule` | A pane, tinted `surfaces.surface2`, radius 30 |
| `selection-indicator` | A lens. At rest it is glass with the tint above. It is wider than it is tall and fits the capsule's round ends: on the first and last slot its round end and the capsule's are two arcs about one centre, one `s1` gap all round. Its width is its share of the capsule (the capsule less `s1` at each end, divided equally) when that is at least 1.2 x its height. Otherwise it is 1.2 x as wide as it is tall, narrowed if need be so the icon next to it stays `s1` clear of its edge, and never narrower than its share. The icons stand evenly between its first and last places |
| `destination-icon` | Beneath the lens: outline, in the unselected ink. Wherever the lens covers an icon it is drawn filled, in `wayfinding.active`. The lens enlarges what it passes, so the 1.10 magnification is not applied |
| `config-satellite` | A pane, a 60 circle, with the pressed pane's behaviour |
| `badge-dot` | As above, beneath the lens and on it |

- **Hit slots.** A press chooses the destination whose icon is nearest: each slot runs between the midpoints of its icon and the next, the first and last to the capsule's ends. At 390 wide, with five destinations and the satellite, the slots are 63.5, 56.65, 56.65, 56.65 and 63.5.
- **Press.** Holding the capsule opens the marker under the finger: it grows 10 up and down and 16 across, the capsule swells, and the capsule's edge is seen bent inside the marker's wall with the page showing in the gap. The 1.04 press scale is not used.
- **Drag and tap.** As above: the marker follows the finger and snaps to the nearest slot; a tap glides to the slot tapped, however long it was held.
- **The satellite pressed** grows by 6, lets light in where it was touched, and is pulled a little after a finger that drags away. Its tap fires as above.
- **Joining.** The capsule and the satellite join when the grown or pulled one comes within reach of the other. The one last touched is drawn on top, so the open marker on the first slot passes over the satellite and the grown satellite passes over the capsule's end.
- **Motion.** The glass springs replace the selector slide and the lens grow. The glyph fade is not used.
- **Keys.** The capsule is one focus stop. Left and right move the selection one destination, in reading order; Home and End go to the ends. The satellite is a stop of its own.
- **One destination.** No marker, no lens and no drag: the capsule is a still pane with the icon on it, filled in `wayfinding.active` while it is open. It is the focus stop, and the ring goes round it.
- **Parts.** In glass the lens track paints the capsule, marker, icons and dots in one picture. Their part boxes only say where each is.
- **Focus ring.** In glass the ring goes round the capsule, not the marker.
- **Stands in.** Glass is drawn only where the page is declared behind the bar, transparency is on and more contrast is not asked for. Otherwise the bar is drawn as above. Reduced motion as above.
- **Alone.** A nav pill that stands alone, with no page declared behind it, is drawn flat.
- Measured on reference pictures: the swell, the bend behind the marker, and that the open marker stands one gap off the swollen capsule. Estimated: the pane, the fade's half, the satellite's growth, the joining.

## API
| Prop | Type | Default | Purpose |
|---|---|---|---|
| `destinations` | `List<AuraNavDestination>` | required (1 to 5) | Pinned items |
| `active` | `String?` | required | Key of the open workspace; unknown key hides the indicator |
| `onSelect` | `ValueChanged<String>` | required | Tapped destination key |
| `onConfigTap` | `VoidCallback?` | null | Renders the satellite when non-null |
| `configSemanticsLabel` | `String` | `'Configure workspaces'` | Satellite label |
| `configBadgeLabel` | `String?` | null | Shows a dot on the satellite with this accessible value |
| `configBuilder` | `Widget Function(BuildContext, Widget)?` | null | Wraps the satellite item |
| `badges` | `Map<String, String>` | `{}` | Destination key to unread-status label; mapped key shows a dot |
| `scrollEdgeEffect` | `AuraNavScrollEdgeEffect` | `soft` | `soft`, `hard` |
| `fluid` | `bool` | false | Hug natural width and center |

`AuraNavDestination({required String key, required AuraIconName icon, required String label, Widget Function(BuildContext, Widget)? builder})` — `label` is accessibility-only. Icon names: see `../../foundations/iconography.md` (selected state uses the filled glyph where one exists, else the outline).
`AuraReduceTransparency({required bool enabled, required Widget child})` — static `enabledOf(context)` returns false when absent.

## Content guidelines
- Choose icons that read without labels; labels are localized nouns for screen readers only.
- Badges are quiet dots, not counts. Keep to 5 pinned items; a sixth belongs in the configure sheet.

## Example
```dart
AuraNavPill(
  active: workspaceId,
  destinations: pinnedWorkspaces,
  onSelect: openWorkspace,
  onConfigTap: openWorkspaceSheet,
  configSemanticsLabel: 'Configure workspaces',
)
```

## Reconciliation notes
- An earlier description has older states (quality `standard`, a `surfaces.surface` opaque fill, `ink.quaternary` opaque border, 56 px config target, no `fluid`). The spec flattens glass tint over paper, uses premium quality, a 60 px satellite, `ink.tertiary` outline only for Increase Contrast. This spec wins.

## Related
- [AuraTabs](tabs.md), [AuraTopNav](top-nav.md)
- [Radii, elevation, surfaces](../../foundations/radii-elevation-surfaces.md), [Interaction & accessibility](../../foundations/interaction-and-accessibility.md), [Color](../../foundations/color.md)
