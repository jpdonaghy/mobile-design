# Aura specs

The specification of Aura, a design system. Each component file covers anatomy, variants, sizes,
states, layout, motion, accessibility, API and content rules. The foundations hold every token
those specs cite: color, type, spacing, radii, elevation, motion and interaction.

Each spec carries a `status` in its front matter: `spec`, `built`, `review` or `certified`.
A component is certified in the gallery, by eye; see the repository's `CLAUDE.md` for the workflow.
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
   `00-primitives/index.md` lists which components use each one.
3. **Components**, atoms first: icon, kicker, divider, badge, button. Then build up to forms,
   composites and overlays.

## Scope

Included: every button, input and form control, calendar and time control, chip, badge, avatar,
banner and alert, and the core layout, list, overlay and navigation components.

Not included: charts beyond the progress bar and ring, and conversational (assistant) patterns.

## Foundations

| File | Covers |
|---|---|
| [color](foundations/color.md) | Every color token, both palettes, light and dark |
| [typography](foundations/typography.md) | The type family, type roles, text slots, tracking |
| [spacing-and-layout](foundations/spacing-and-layout.md) | Spacing ladder, component constants, densities |
| [composition-and-containment](foundations/composition-and-containment.md) | Spacing relationships, page archetypes, placement rules, screen scaffold |
| [radii-elevation-surfaces](foundations/radii-elevation-surfaces.md) | Radius scales, shadows, card styles, scrims, paper |
| [motion](foundations/motion.md) | Durations, curves, reduced motion |
| [interaction-and-accessibility](foundations/interaction-and-accessibility.md) | Press affordance, tap targets, focus, haptics, RTL |
| [iconography](foundations/iconography.md) | Icon set, sizes, stroke, mirroring |
| [overlays](foundations/overlays.md) | Overlay placement policy, scrims, stacking |
| [glass](foundations/glass.md) | The glass material: where it goes, what it is made of, what stands in for it |
| [theming](foundations/theming.md) | The six theme axes, scoping, visual principles |

## Core primitives (build these first)

| Component | Summary |
|---|---|
| [AuraPaper (paper-cut sheet and strip rendering)](components/00-primitives/paper.md) | How charts draw each mark as a lifted sheet of card with hard shadows. |
| [AuraGlass (panes, lenses and what lies behind them)](components/00-primitives/glass.md) | Draws the glass material: still panes, lenses that travel, and the picture they bend. |
| [AuraPressable](components/00-primitives/pressable.md) | Gives everything you can tap the same pressed look and feel. |
| [AuraScreen](components/00-primitives/screen.md) | The frame of every page. It sets margins and spacing, and holds the floating button. |
| [AuraContrastChip](components/00-primitives/contrast-chip.md) | Colours for small things that float over any page. Dark by day, light at night. |
| [Focus and keyboard](components/00-primitives/focus-and-keyboard.md) | The ring that shows keyboard focus, the keys that act, and how focus moves. |
| [Motion primitives (AuraSwap, AuraStagger, AuraStepTransition, AuraRoute)](components/00-primitives/motion-primitives.md) | Four ways to animate change. Swap a body, reveal items, change steps or change pages. |
| [AuraNotificationLink](components/00-primitives/notification-link.md) | The action link inside a banner or inline alert. Blue, bold and underlined. |
| [Pinned host (AuraPinnedScope, AuraFold, AuraMeasureSize)](components/00-primitives/pinned-host.md) | How a screen and its pinned bar work together, plus two helpers for shrinking it. |
| [Section header scope](components/00-primitives/section-header-scope.md) | How a page tells a section header where it sits, so spacing fits. |
| [Value primitives (AuraTweenNumber, AuraSemanticValue, AuraPercent, AuraDateRangeFormat)](components/00-primitives/value-primitives.md) | Helpers for showing values. A counting number, a spoken fact, a coloured percent, date ranges. |
| [AuraPart](components/00-primitives/part.md) | Names one piece of a component, so the gallery can pull the pieces apart and measure them. |
| [AuraSpinner](components/00-primitives/spinner.md) | A small turning arc that says something is busy. |
| [AuraSelectionMark](components/00-primitives/selection-mark.md) | The box that holds a check and the circle that holds a dot. They say a row is picked. |

## Buttons

| Component | Summary |
|---|---|
| [AuraButton](components/01-buttons/button.md) | Starts an action. Four kinds, three sizes, and a round one that holds an icon. |
| [AuraFab](components/01-buttons/fab.md) | The screen's one floating action. A pill with a label, or a circle with an icon. |
| [AuraInlineFab](components/01-buttons/inline-fab.md) | The floating action pill, placed inside a card instead of floating. |
| [AuraSlideConfirm](components/01-buttons/slide-confirm.md) | Confirms a serious action when people slide a handle across. |
| [AuraTextButton](components/01-buttons/text-button.md) | A plain text action with no fill or border. It works as a button. |

## Inputs and form controls

| Component | Summary |
|---|---|
| [AuraBinaryChoice](components/02-inputs-and-forms/binary-choice.md) | A question with two answers, such as Yes and No, that can also stay unanswered. |
| [AuraCheckboxGroup](components/02-inputs-and-forms/checkbox-group.md) | A short list of checkboxes where people pick several, up to a limit you set. |
| [AuraCheckbox](components/02-inputs-and-forms/checkbox.md) | One checkbox row with a label that wraps. Tapping anywhere on the row toggles it. |
| [AuraChoiceGroup](components/02-inputs-and-forms/choice-group.md) | A list of three to six answers where people pick exactly one. |
| [AuraChoicePicker](components/02-inputs-and-forms/choice-picker.md) | Rows of options where people pick one, each with a circle that fills when chosen. |
| [AuraField](components/02-inputs-and-forms/field.md) | Wraps a form control with a label, a required mark, and help or error text. |
| [AuraFixedPercentPicker](components/02-inputs-and-forms/fixed-percent-picker.md) | Entry for an amount that is either a currency value or a percentage. |
| [AuraMultiSelectSheet](components/02-inputs-and-forms/multi-select-sheet.md) | A sheet for picking several options from a long list, saved with Apply or dropped with Cancel. |
| [AuraRangePicker](components/02-inputs-and-forms/range-picker.md) | A slider with two handles for picking a range of steps, such as months or amounts. |
| [AuraRating](components/02-inputs-and-forms/rating.md) | A row of stars that people tap to rate, or that shows a fixed rating. |
| [AuraSearchField](components/02-inputs-and-forms/search-field.md) | A small filled search box that narrows a list or index right where it is. |
| [AuraSegmentedControl](components/02-inputs-and-forms/segmented-control.md) | Switches the same content between two or three views, with a sliding highlight. |
| [AuraSelectField](components/02-inputs-and-forms/select-field.md) | The closed form of a question answered from a list, showing what is chosen and an arrow. |
| [AuraSelectMenu](components/02-inputs-and-forms/select-menu.md) | A small list of values that drops under a select field inside a sheet. |
| [AuraSelectPanel](components/02-inputs-and-forms/select-panel.md) | A list of options where people pick one, ready to place in any sheet. |
| [AuraSwitch](components/02-inputs-and-forms/switch.md) | A row with a label and an on or off switch that takes effect right away. |
| [AuraTextInput](components/02-inputs-and-forms/text-input.md) | The typing area inside a Field. You pick the kind of content and it sets the rest. |

## Calendars and time

| Component | Summary |
|---|---|
| [AuraDateBlock](components/03-calendars-and-time/date-block.md) | A small fixed block with a weekday over a day number, for agenda rows. |
| [AuraDatePickerPanel](components/03-calendars-and-time/date-picker-panel.md) | A calendar that sits inside a sheet or step you already have. |
| [AuraDatePicker](components/03-calendars-and-time/date-picker.md) | A date field that opens a calendar sheet. Pick one day, a range, or several days. |
| [AuraTimePicker](components/03-calendars-and-time/time-picker.md) | Typed hour and minute boxes for a time of day, in a small or large size. |
| [AuraWeekPicker](components/03-calendars-and-time/week-picker.md) | A strip showing one week at a time for picking a date or a range. |

## Chips, badges and avatars

| Component | Summary |
|---|---|
| [AuraAvatar](components/04-chips-badges-avatars/avatar.md) | A circle showing up to two initials. It never shows a photo. |
| [AuraBadge](components/04-chips-badges-avatars/badge.md) | A small status pill that labels a row or value in one or two words. |
| [AuraChipRail](components/04-chips-badges-avatars/chip-rail.md) | A small label above a wrapped set of chips, such as follow-up prompts. |
| [AuraChip](components/04-chips-badges-avatars/chip.md) | A small tappable pill for filters, follow-up prompts and picks people can remove. |
| [AuraFilterBar](components/04-chips-badges-avatars/filter-bar.md) | The row of filters over a list: options to turn on and off, or the filters added from a sheet. |

## Banners, alerts and progress

| Component | Summary |
|---|---|
| [AuraActionRow](components/05-banners-and-alerts/action-row.md) | A strip or card that offers an action, then stays as a record once done. |
| [AuraBanner](components/05-banners-and-alerts/banner.md) | A message across the top of the page about something that affects the whole page. |
| [AuraInlineAlert](components/05-banners-and-alerts/inline-alert.md) | A short note with an icon about one thing on the screen, such as a field. |
| [AuraProgressBar](components/05-banners-and-alerts/progress-bar.md) | A thin bar that fills to show progress, or slides across when progress is unknown. |
| [AuraProgressRing](components/05-banners-and-alerts/progress-ring.md) | A round progress ring that fills clockwise, with a number or label in the middle. |
| [AuraToast](components/05-banners-and-alerts/toast.md) | A short message that appears after you do something, then goes away. |

## Core atoms

| Component | Summary |
|---|---|
| [AuraDivider](components/06-core/divider.md) | A thin line that separates rows and sections. |
| [AuraIcon](components/06-core/icon.md) | The set of line icons, all drawn at the same stroke weight. |
| [AuraKicker](components/06-core/kicker.md) | A small label above a title, a number or a section. |
| [AuraSkeleton](components/06-core/skeleton.md) | A placeholder block that shimmers while content loads. |

## Layout and containers

| Component | Summary |
|---|---|
| [AuraCard](components/07-layout-and-containers/card.md) | A container for one record that comes from outside the current page. |
| [AuraGroup](components/07-layout-and-containers/group.md) | Keeps a heading close to its content and spaces blocks apart. |
| [AuraPageFooter](components/07-layout-and-containers/page-footer.md) | The bar pinned to the bottom of a full-screen page, above the scrolling content. |
| [AuraSectionContainer](components/07-layout-and-containers/section-container.md) | A plain surface for one bounded module about what the page is showing. |
| [AuraSectionFooter](components/07-layout-and-containers/section-footer.md) | The low-key action row at the bottom of a section container. |
| [AuraSectionHeader](components/07-layout-and-containers/section-header.md) | The heading that opens a section of a page, with one optional action beside it. |

## Lists and data

| Component | Summary |
|---|---|
| [AuraBigNumber](components/08-lists-and-data/big-number.md) | The big headline number on a dashboard, with its label, change and date note. |
| [AuraBigValue](components/08-lists-and-data/big-value.md) | A large headline for a time, a span, a status or a missing value. |
| [AuraDefinitionRow](components/08-lists-and-data/definition-row.md) | One fact about a record: a name on the left and its value on the right. |
| [AuraListRow](components/08-lists-and-data/list-row.md) | The standard list row: leading icon, title, subtitle, and a value on the right. |
| [AuraList](components/08-lists-and-data/list.md) | Groups of entries, each with an icon or date beside it and thin lines between. |
| [AuraStat](components/08-lists-and-data/stat.md) | One labelled figure, shown as a tinted tile in a grid, or flat with no fill in a row of figures. |
| [AuraTable](components/08-lists-and-data/table.md) | A table that runs edge to edge, with aligned columns and even-width digits. |
| [AuraTimeline](components/08-lists-and-data/timeline.md) | A day-by-day list. Each day has a date on the left and its entries beside it. |

## Overlays

| Component | Summary |
|---|---|
| [AuraActionMenu](components/09-overlays/action-menu.md) | A small menu of two to four actions, opened by a three-dot button or long press. |
| [AuraActionSheet (with AuraActionSheetRow)](components/09-overlays/action-sheet.md) | A sheet for five or more actions, choices that need explaining, or risky choices. |
| [AuraConfirmDialog](components/09-overlays/confirm-dialog.md) | A small pop-up that asks one question with two answers, such as confirming a delete. |
| [AuraFilterSheet](components/09-overlays/filter-sheet.md) | The sheet behind the Filters button: one to three groups of filters, a count of results, and Reset. |
| [AuraFullScreenModal](components/09-overlays/full-screen-modal.md) | A page that slides up over everything, for a task with several fields or steps. |
| [AuraSheetActions](components/09-overlays/sheet-actions.md) | The buttons at the bottom of a sheet: an optional quiet one and a main one. |
| [AuraSheetHeader](components/09-overlays/sheet-header.md) | The top of a sheet: title, optional small label and subtitle, status, and a Close button. |
| [AuraSheet](components/09-overlays/sheet.md) | A bottom sheet that shows more about a selected record without becoming a screen. |

## Navigation

| Component | Summary |
|---|---|
| [AuraNavPill](components/10-navigation/nav-pill.md) | The floating bar at the bottom of the app that switches between one to five workspaces. |
| [AuraQuickLinks](components/10-navigation/quick-links.md) | A row of shortcuts to other places, under a screen's hero. |
| [AuraPageIndicator](components/10-navigation/page-indicator.md) | A row of dots that shows the current page and lets people jump to any page. |
| [AuraSequenceRail](components/10-navigation/sequence-rail.md) | A row of cards for moving through ordered records, such as pay periods or weeks. |
| [AuraTabs](components/10-navigation/tabs.md) | A row of section names over the content they switch, with a line under the chosen one. |
| [AuraTopNav](components/10-navigation/top-nav.md) | The bar at the top of each main page: account picture, title and tools. |

