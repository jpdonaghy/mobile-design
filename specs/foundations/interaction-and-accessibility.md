---
id: interaction-and-accessibility
kind: foundation
name: "Interaction and accessibility"
summary: "Tap sizes, focus, press feedback and text size rules that every tappable part follows."
status: spec
---
# Interaction and accessibility

> Tap sizes, focus, press feedback and text size rules that every tappable part follows.

Related: [motion](motion.md) (curves, reduced motion), [color](color.md) (contrast, wayfinding), [typography](typography.md) (text scaling), [spacing-and-layout](spacing-and-layout.md).

## Affordance tokens

Global constants (not axis-driven).

| Token | Value | Meaning |
|---|---:|---|
| `pressScale` | 0.97 | Compress treatment: freestanding compact elements scale to this while pressed |
| `dragLiftScale` | 1.05 | Drag-lift treatment: a dragged row grows (detach affordance); the inverse of `pressScale` (press = commit = shrink) |
| `tintOpacity` | 0.06 | Ink wash opacity of the tint treatment (`ink.primary` @ 6%) |
| `hoverMix` | 0.04 | Ink mixed into a lane's surface while a pointer hovers it (4%) |
| `pressMix` | 0.08 | Ink mixed into a lane's surface while pressed (8%) |
| `durFast` | 120 ms | Release ease duration |
| `easeOut` | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Release curve |
| `minimumTapTarget` | 32 | Compact **visual** size: the smallest visible height of an interactive control (compact chip pill). Not a touch target |
| `touchTarget` | 44 | Mandatory minimum hit region of every interactive control |
| `standardTapTarget` | 48 | Standard hit-area and layout size (cross-platform default) |

## Tap targets

- Every interactive control's hit region (visible control plus transparent tappable padding) is at least **44 x 44** (`touchTarget`), whatever its visual size. Below 44 is a blocker; adjacent targets must not overlap. Links inside running text are exempt.
- `standard` = **48 x 48** (`standardTapTarget`): the default hit area and layout size.
- `minimum` = the **44 x 44** touch target drawn around a smaller visual, such as the 32-tall compact chip (`minimumTapTarget`); the visual stays its own size, centered (or aligned as the component states) inside transparent tappable padding.
- The whole hit area, transparent padding included, takes the tap (opaque hit testing).
- A full-height row that already guarantees 44 x 44 may skip the extra padding.
- Visual size vs hit size: always state both in a component spec.

## Press treatments

One treatment per element class (no Material ripple). Each pressed state appears on the same frame the finger lands.

| Treatment | Effect | Element class |
|---|---|---|
| `darken` | Fill swaps from its base to `brand.press` (or the supplied pressed fill) | Solid brand fills: primary and inverse buttons (the floating button has its own press) |
| `tint` | 6% `ink.primary` wash composited **over** content; full-bleed on rows (edge to edge, through the screen padding), clipped to the radius on chips and cards | List rows, choice rows, tappable cards, chips, ghost and soft buttons |
| `compress` | Scales to `pressScale` (0.97) **and** the 6% tint wash | Freestanding compact elements (about < 64 px): icon buttons, tab-bar items, nav-pill segments |

Rules:

1. **Asymmetry:** press-in is 0 ms; only release animates, over `durFast` (120 ms) with `easeOut`. Under reduced motion release is 0 ms too.
2. **Held means held:** the state persists for the whole touch.
3. **Slide-off cancels:** dragging off clears the state and aborts the tap.
4. **Content stays legible:** never fade the label or content to signal press (a grayed label reads as disabled); tint composites over content.
5. **No dead taps:** with no tap or long-press handler the element is inert, shows no pressed state and is not announced as a button.
6. **Disabled:** no press feedback; fill `surfaces.surface2`, border `hairlines.line`, content `ink.quaternary`.
7. **Tap beat:** a control that opens a surface can hold `tapBeat` (73 ms) between the touch-down haptic and its action so the tick lands on its own (skipped under reduced motion).

## Focus

- Keyboard focus ring only: shown when the platform is in keyboard/traditional focus mode; a touch tap does not show a ring.
- Color: one ring. Every control rings in `wayfinding.focus`, links and text buttons included (resolved values in [color](color.md#wayfinding); cool keeps it on the dark neutral, black equals `brand.primary`); a destructive control rings in `priority.criticalFill`. The ring says where focus is, not what the control is.
- Drawn as a border **over** the control (foreground), so focus never changes layout or size.
- The ring sits outside the control: width `s1 / 2` = 2 px, 2 px clear of the control's visible edge, corners concentric with the control's, so it shows on any fill. It takes no layout space. Sequence-rail cell ring: 2 px (twice the 1 px cell border) at `radius.md`. Action-row card: ring 3 px with 5 px inset (`actionRowFocusRing`, `actionRowFocusInset`).
- Focus order is logical (reading order); a control can request initial focus (for example the dismissive action of a dialog).
- Arrow keys move within grouped cells (date and week pickers, sequence rail).

## Haptics

Fired once, on the touch-down frame, through the platform's haptic API (respects the OS haptics setting). A component may disable them.

| Haptic | Fires for |
|---|---|
| none | Opt-out |
| `selection` (lightest tick) | Default for `tint` and `compress` treatments: navigation and selection |
| `light` (light impact) | Default for `darken` treatment: committing a real action |
| `medium` | Reserved for confirmations and errors, so press feedback never fatigues |

Navigation-pill destinations use haptics without an additional press tint.

## Contrast

- Text: 4.5:1 (3:1 large text). Meaningful UI boundaries, controls, states and graphics: 3:1, in every state, both palettes and both brightnesses.
- Text draws in `ink.primary`, `ink.secondary` or `negative.color`; `ink.tertiary` and `ink.quaternary` carry icons and shapes. Every ink step still clears 4.5:1 on every opaque surface, so placeholders and disabled content, drawn in `ink.quaternary` until their own decision, stay legible; the one exception is `ink.quaternary` on cool dark `selection.container` (4.13:1), where content uses `selection.onContainer`.
- Transparent control boundaries use `hairlines.lineControl` (3:1).
- Pairs: `brand.ink` on `brand.primary`, `priority.criticalInk` on `priority.criticalFill`/`criticalPress`, `selection.onIndicator` on `indicator`, ink on soft status beds, `onActive` on `wayfinding.active`. Computed ratios for the main pairs: [color](color.md#computed-contrast-reference).
- Chart marks: 3:1 against `charts.seam`; avatar ink 4.5:1 on its fill; rating star light 3.49:1 on white; reaction heart at least 4.56:1 light / 5.26:1 dark (on the badge bed, both palettes).
- Never carry status, selection, error, trend or urgency by color alone.

## Right-to-left and bidirectional text

- Use logical edges: start / end, never left / right (directional insets, alignment and icons). "Start" is the leading edge in LTR and the trailing edge in RTL.
- A route enters from the logical trailing edge; the paper rim lights the top-start edge.
- Values with a visible form that differs from the spoken or directional form (clocks, dates, durations, ranges, absence markers) are wrapped in isolated direction runs (first-strong by default; force LTR for numeric temporal formats). Do not hide bidi control characters inside feature strings.
- Tabular-digit runs treat bidi-only runs as zero tracking (see [typography](typography.md#tabular-figures-apply-to-digits-only)).
- Plan for text expansion and regional formats; layouts must not depend on string length.

## Reduced motion

Honor the platform reduce-motion setting everywhere: replace animation with the end state, stop loops, never flash more than three times a second. Per-area rules and the token behaviour are in [motion](motion.md#reduced-motion).

## Reduce transparency and high contrast

- A host can provide a Reduce Transparency flag (default false when no scope is present); the system high-contrast setting is read independently. Either turns translucent glass into an opaque fill.
- Navigation pill: opaque body fill flattened over `surfaces.paper`, backdrop optics off, plus a 1 px capsule outline in `ink.tertiary`.
- Contextual action menu: backdrop blur (`contextMenuBackdropBlur` 4) goes to 0 and the surface becomes opaque.
- Paper glass: the translucent veil becomes an opaque surface.
- Overlay tokens: [radii-elevation-surfaces](radii-elevation-surfaces.md#overlay-and-scrim-tokens).

## Text scaling

Type scales with the platform text scale; layouts adapt rather than clip. Requirement: at 200% text and the largest platform scale nothing is clipped, overlapped, lost or hidden and every action stays reachable. Thresholds: 1.5 (card rail large-text layout, row stacking) and 2.0 (action-row footer). Details: [typography](typography.md#text-scaling).

## Waiting
Show progress when it can be measured, and activity only when it cannot.

| The wait | Show |
|---|---|
| Under 1 s | Nothing. The pressed state is enough |
| 1 to 3 s, cannot be measured | A [spinner](../components/00-primitives/spinner.md) with words, or the [bar](../components/05-banners-and-alerts/progress-bar.md)'s sliding band |
| Over 3 s, or measurable | A bar with its amount: the percent or a count |
| Over 10 s | A bar with what is left ("About 2 min left", "120 of 240"), a way to cancel, and leave to go elsewhere and be told when it is done |

- The first load of a layout that is known (a list, a card, a statement) shows [skeletons](../components/06-core/skeleton.md) at once, never a spinner over the page.
- Content already on screen stays there while it refreshes.
- One wait gets one sign: never a skeleton with a spinner over it.
- A spinner or a sliding band that runs past about 10 s gives way to a measured bar, or to words that explain the delay.
- A position is not progress. The [page indicator](../components/10-navigation/page-indicator.md) shows where someone is in a set; it never fills up and never means done.
- A screen reader hears the start, the quarter marks and the result of a measured wait, a failure as an alert, and never every percent. A wait is announced only once it has run for `waitDelay` (1 s).

## Semantics (summary of structural rules)

- Every interactive element has an accessible name; icon-only controls need an explicit label.
- Headings carry heading semantics at the right level.
- Status changes announce through a live region (status surfaces, toasts, errors).
- Gestures (swipe, drag) have a non-gesture alternative.
- Group a row's text pieces under one spoken label when they should not be focused individually.
- Selected, disabled, busy and error states are exposed as state, not only drawn.

## Reconciliation notes
- Behaviour: the shared press primitive.
- Focus ring widths follow the button, sequence rail and action row; other components state their own.
