---
id: theming
kind: foundation
name: "Theming"
summary: "Choose a palette, density, corner shape, card style, brightness and material."
status: spec
---
# Theming

> Six settings shape every component: palette, density, corners, card style, light or dark, and material.

Related: [color](color.md), [spacing-and-layout](spacing-and-layout.md), [radii-elevation-surfaces](radii-elevation-surfaces.md), [typography](typography.md), [motion](motion.md), [glass](glass.md).

## The six axes

| Axis | Values | Default | Changes |
|---|---|---|---|
| `palette` | `cool`, `black` | `cool` | Colors only: the six `brand` fields, and overrides of surfaces, hairlines, ink, selection, status, priority, wayfinding, chart seam/paper |
| `density` | `compact`, `comfortable`, `spacious` | `comfortable` | `padCard`, `padScreen`, `gapList`, `rowH`, `controlH` |
| `radius` | `sharp`, `soft`, `pill` | `soft` | The radius scale `xs..xxl` (`pill` constant 999) |
| `card` | `flat`, `soft`, `elevated` | `soft` | Card border color and shadow level |
| `brightness` | `light`, `dark` | `light` | Which color set (light or dark) each palette resolves |
| `material` | `flat`, `glass` | `flat` | Whether the components that have a glass form draw it ([glass](glass.md)); no token value changes |

- Axes are independent: colors do not depend on density, radius or card; spacing and radii do not depend on palette or brightness; material changes no color, spacing or radius.
- **Type family: a theme input, not an axis.** The default is Figtree (open licence, shipped with the package); a host may supply another family and its fallback list. The roles and slots do not change with it ([typography](typography.md#family)).
- **Not axes (fixed):** the type roles and slots, the static spacing ladder `s1..s9`, shadow level values, motion, affordance and overlay tokens, and the fixed colors `rating`, `reaction`, `avatar`.
- Default composition (what every component spec assumes): `cool` / `comfortable` / `soft` / `soft` / light / `flat`. Unknown palette ids resolve to `cool`.
- Palette ids are stable strings (`cool`, `black`) used in serialized token models and saved preferences.

## Composition rules

1. **Compose, never cache.** All token values come from one composer taking (brightness, palette, density, radius, card, material) and the optional type family. Nothing is pre-multiplied or stored as a static asset per combination. Components read tokens only through the theme object, never hard-coded hex or pixels.
2. **Palette x brightness.** A shared light or dark substrate (surfaces, hairlines, ink, status, selection, charts) is the base. The palette sets the `brand` fields and may override any other group; anything it leaves out falls back to the substrate. Wayfinding a palette leaves out follows its `brand` (`link`=`brand.primary`, `linkPress`=`brand.press`, `focus`=`active`=`brand.primary`, `onActive`=`brand.ink`).
3. **Brightness-fixed groups.** `rating`, `reaction` and `avatar` are chosen by brightness only.
4. **Derived sets pinned to a fixed brightness.** The ambient gradient and paper cards are mixed from the palette's **light** tokens in both brightnesses; the toast "on inverse" glyph colors come from the **dark** composition.
5. **Density.** Replaces the five density metrics; the ladder is unchanged.
6. **Radius.** Replaces `xs..xxl`; the `pill` scale makes `xs`, `sm`, `md` fully round while `lg`, `xl`, `xxl` stay bounded.
7. **Card.** Card background is always `surfaces.surface`; style picks border and shadow (see [radii-elevation-surfaces](radii-elevation-surfaces.md#card-styles)).
8. **Material.** `flat` draws every component as its spec's body describes. `glass` changes only the components whose spec has a Glass section, and only as that section says: a surface that floats over a page becomes a pane of glass, and a selection that moves becomes a lens ([glass](glass.md)). Everything else is drawn as in `flat`. The glass numbers are fixed tokens, chosen by brightness only.
9. **Theme changes snap.** When a theme animates between two compositions, color tokens and the axis ids (material among them) switch at the halfway point (no muddy mid-blends); numeric tokens (density metrics, radii) interpolate linearly.
10. **A theme reaches Aura components only.** Widgets outside Aura keep their own theme; a page mixing the two shows the seam. A host may separately recolor its own theme from Aura tokens.
11. **Equal values are equal themes.** Two compositions with the same inputs are equal, so recomposing on every rebuild is safe.

## Palettes

| Palette | Character |
|---|---|
| `cool` (default) | By day, primary text and keyboard focus use neutral 950, never pure black. Actions, selection, tab bars, switches in the on state and the active destination use neutral 900. Accent blue is reserved for links, tertiary buttons and the accent. At night the action flips to neutral 100. |
| `black` | Black-led UI on true-gray surfaces: black actions, links, selection and focus (white inverse at night); color remains for status, charts and explicitly destructive actions; wayfinding follows the action color |

Status colors stay status colors in every palette: a palette may retune them, never repurpose them as actions. Values: [color](color.md).

## Appearance (brightness choice)

A person's appearance setting is `app_default` (the host's brightness), `light` or `dark`; the host composes the theme with the resolved brightness. A scoped screen must pass the ambient brightness to the composer and not hard-code light.

## Theme scoping

An Aura surface needs the composed theme registered above it.

- **App-wide:** register the composed theme on the app root's light and dark themes; when the app swaps themes on brightness change, the right composition resolves everywhere with no per-screen wiring.
- **Per-subtree:** wrap a screen or route in a scope that composes with the ambient (system) brightness and registers it for that subtree.
- Reading a theme with none registered **silently falls back** to the default composition for the ambient brightness (cool / comfortable / soft / soft). That keeps tests working but masks a missing registration in production: register explicitly on every adopted surface.
- Checklist: the theme is registered on the surface; the brightness passed to the composer matches the ambient; verified in both light and dark before shipping.
- Adoption is optional and explicit: it does not replace a host's global theme.
- The palette is chosen in one place (an app-preferences page) and remembered by the host; with that feature off, Aura draws in `cool`.

## Visual language

Rules, condensed.

1. **Restraint over decoration.** Get hierarchy from the type scale, the ink scale and spacing first; add a border, fill or shadow only when they cannot carry it. Use the lightest treatment that reads.
2. **Neutrals come from the surface stack.** Use `surfaces.*` as composed; never invent a gray scale. Choose a token by semantic role, not by how close it looks.
3. **Hairlines:** dividers and borders use `hairlines.line` / `lineStrong`; transparent interactive controls use the solid `lineControl` (contrast-safe); chart grids use `grid` (the only alpha hairline in cool and black).
4. **Shadows are tinted, never pure black** (cool blue-black at low alpha), so dark surfaces do not bleed.
5. **Brand fills carry meaning:** `brand.primary` is the action color, not decoration; accent blue (`brand.accent`, links) is the exception, not the wash.
6. **State is carried by color and background, not by changing type weight.**
7. **Status and urgency never rely on color alone;** pair with text, icon or shape.
8. **Tokens only:** colors, spacing, radii, type and motion come from tokens; compose per axis set; prefer cataloged components over bespoke ones.
9. **Paper art:** flat sheets, lifted shadows, natural colors, night keeps card colors ([radii-elevation-surfaces](radii-elevation-surfaces.md#the-visual-language-condensed)).

## Design principles

Four principles apply together; do not trade one away casually.

| Principle | Asks for |
|---|---|
| **Clarity** | People understand what is happening, why it matters, what they can do and what happened after they acted. Honest expectations and status, familiar patterns; close the loop: confirm receipt or completion, explain errors with a recovery path, preserve progress, show what changed and what is next. No dead ends or ambiguous success. |
| **Presence** | Useful support at the right moment without intruding. Surface information while it can still change the outcome; proactive help is dismissible, controllable and understandable; respect role, task, device and attention; continue at the relevant destination, not a generic landing page. |
| **Voice** | Natural, respectful and efficient, like a capable teammate. Lead with what matters, familiar words over jargon, tone matches the consequence; the minimum needed to understand and act, with progressive disclosure for detail and secondary actions; specific labels and calls to action. |
| **Reach** | Works across abilities, languages, cultures, devices and contexts. Plan for localization, text expansion and bidirectional layout; accessibility from the start (semantics, labels, logical focus, contrast, non-visual status cues, text scaling, alternative input, reduced motion, adequate touch targets); adapt to screen size, orientation, input method, interruptions and slow or offline states without changing meaning. |

Applying them: a proactive notification explains why and what happens next, arrives at the useful moment, states the need directly and uses an accessible channel and destination; an error explains the issue and recovery, helps at the point of failure, avoids blame and announces accessibly; a completed task confirms success and next step, stops prompting, and communicates beyond color or motion.

## Reconciliation notes
- Axes, defaults and composition rules follow the first build. The gradient pin to the light composition and the `onInverse` dark composition come from the theme composer.
- An earlier description has hairlines as translucent tints; the `cool` and `black` palettes define `line` and `lineStrong` as solid colors (the values win; see [color](color.md#hairlines)).
- Principles are condensed from earlier descriptions of the design principles and visual language; their wording is authoritative.
