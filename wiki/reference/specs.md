[Aura wiki](../index.md)

# Reading and writing specs

Browse the [source catalog](../catalog.md) or open the [component](../guides/components.md) and [Foundation](../guides/foundations.md) guides. File paths below are relative to `specs/`.

The specification of Aura, a design system. Each component file covers anatomy, variants, sizes,
states, layout, motion, accessibility, API and content rules. The foundations hold every token
those specs cite: color, type, spacing, radii, elevation, motion and interaction.

Each spec carries a `status` in its front matter: `spec`, `built`, `review` or `certified`.
A component is certified in the gallery, by eye; see the repository's [Project workflow](../workflow.md) for the workflow.
A component with a glass form carries `glass: true` there too, and the gallery marks its page.

## Front matter

Every spec file opens with these fields.

| Field | Holds | Read by |
|---|---|---|
| `id` | The spec's name in lower case with hyphens. Other specs cite it in `deps` | everything below |
| `kind` | `foundation`, `primitive` or `component` | the site (`site/lib/specs.ts`) |
| `family` | The group a component sits in, such as `buttons` or `inputs-and-forms`. A foundation has none | `tools/registry.mjs`, the site |
| `name` | The title: `AuraButton` for a component | the site |
| `summary` | One plain sentence. The tables below repeat it | the site |
| `status` | `spec`, `built`, `review` or `certified` | `tools/registry.mjs`, `tools/wave.mjs` (moves it on), the site |
| `size` | `S`, `M` or `L`: how big a build it is, which sets who builds it | `tools/registry.mjs`, the site |
| `logic` | `true` when the component has logic that needs its own test: formatters, date policy, thresholds | people only; no script reads it |
| `glass` | `true` when the component has a glass form. Left out otherwise | the site |
| `deps` | The ids this spec builds on, which set its layer | `tools/registry.mjs`, the site |
| `practice` | Optional Foundation rule and related component examples | [Foundation exhibits and impact checks](../guides/foundations.md#show-a-practice-rule) |

`npm run board` prints every spec by layer, size and status, and the counts.

A class a spec names must exist in the package. One that is not built yet is listed in `unbuilt.json`, and comes off the list when it exists; `npm run specnames` shows the list and its check is a gate.

## How to read the specs

- **Colors** name a semantic token, then give its value in the default palette:
  `brand.primary` (light `#121524` / dark `#F0F2F6`). `foundations/color.md` lists every token for
  both palettes (`cool`, the default, and `black`) in light and dark.
- **Spacing** uses the static ladder (`s1`–`s9`: 4–56) or a density token (`padCard`, `padScreen`,
  `gapList`, `rowH`, `controlH`). Density tokens show the comfortable value first.
- **Radii** use the radius scale (`radius.xs`–`radius.xxl`, `pill`). The `soft` scale is the
  default.
- **Type** names a role or slot with its size, line height and weight, e.g. `label` 16/24 · 500.
  The family is a theme input; the default is Figtree.
- **Default theme:** palette `cool`, density `comfortable`, radius `soft`, card `soft`, light, material `flat`.
- **Directions** are logical: start/end flip in right-to-left layouts.
- **API** tables keep the Flutter names (`AuraButton`, `variant`, `onPressed`). The props are the
  component's contract, so a port should keep the same options.

## Build order

1. **Foundations:** tokens and theme axes.
2. **Core primitives** (`components/00-primitives/`): the shared pieces most components are built
   on. These are the press affordance, focus ring, paper surfaces, glass, screen scaffold,
   section-header spacing, motion choreography, value formatting, the spinner and the part
   names the gallery reads. AuraPressable sits under most of the components.
   [Shared primitives](primitives.md) lists which components use each one.
3. **Components**, atoms first: icon, kicker, divider, badge, button. Then build up to forms,
   composites and overlays.

## Scope

Included: every button, input and form control, calendar and time control, chip, badge, avatar,
banner and alert, and the core layout, list, overlay and navigation components.

Not included: charts beyond the progress bar and ring, and conversational (assistant) patterns.
