[Aura wiki](../index.md)

# Shared primitives

See the [current catalog](../catalog.md) for the complete list. These usage examples capture the original design inventory. For current consumers, run `node tools/catalog.mjs --impact <id>`.

The building blocks that many Aura components implement or wrap. Build these first, then the components on top of them.

| Primitive | What it is | Used by (count + names) | File |
|---|---|---|---|
| AuraPressable | Press treatment (darken / tint / compress), touch-down haptic, 44/48 hit area, button semantics | Most buttons, rows, chips, cards and nav items (see [pressable.md](../../specs/components/00-primitives/pressable.md)) | [pressable.md](../../specs/components/00-primitives/pressable.md) |
| Focus and keyboard | The focus ring recipe (2 px outside ring, `wayfinding.focus`), the ring on rows, Enter/Space activation, arrow-key and roving-tab rules, per-component deviations | 19: AuraButton, AuraSwitch, AuraChoiceGroup, AuraCheckboxGroup, AuraField/AuraTextInput/AuraSelectField, AuraSelectPanel, AuraMultiSelectSheet, AuraDatePicker, AuraWeekPicker, AuraTimePicker, AuraPageIndicator, AuraTabs, AuraActionSheet, AuraActionMenu, AuraActionRow, AuraRailCard, AuraSearchField, AuraFixedPercentPicker, AuraSequenceRail | [focus-and-keyboard.md](../../specs/components/00-primitives/focus-and-keyboard.md) |
| AuraPaper | Paper-cut sheet/strip painter: stepped hard-edged shadow copies, lift ladder `k`, night rim, paper-card colours | 11: AuraLegend, AuraCompositionBar, AuraProgressBar, AuraProgressRing, AuraDonut, AuraDotScale, AuraSpanTrack, AuraMetricBars, AuraLineChart, AuraRangePicker, AuraActionRow art | [paper.md](../../specs/components/00-primitives/paper.md) |
| AuraScreen | Page scaffold: gutters, vertical rhythm, sectioned rule, scroll, pinned rail, page swipe, one-FAB slot, AuraFabAnchor | Every page; AuraAppPreferencesPage, AuraFullScreenModal, AuraFab (slot), AuraSequenceRail (pinned) | [screen.md](../../specs/components/00-primitives/screen.md) |
| Section header scope | Slot / content-inset / centred-actions scopes that resolve a section header's top and bottom space | 3 stackers/consumers + 4 feeders: AuraScreen, AuraGroup, AuraSectionHeader; AuraListRow, AuraDefinitionRow, AuraList, AuraTimeline | [section-header-scope.md](../../specs/components/00-primitives/section-header-scope.md) |
| Pinned host | `AuraPinnedScope` host contract, step thresholds, `AuraFold` clipping fold, `AuraMeasureSize`, standalone-actions scope | 3: AuraScreen, AuraSequenceRail, AuraSectionHeaderActions | [pinned-host.md](../../specs/components/00-primitives/pinned-host.md) |
| AuraNotificationLink | Underlined link-blue action in a notification (24 min target) | 2: AuraBanner, AuraInlineAlert | [notification-link.md](../../specs/components/00-primitives/notification-link.md) |
| AuraContrastChip | Charcoal-by-day / light-at-night chip colour set with status colours | 1: AuraFab | [contrast-chip.md](../../specs/components/00-primitives/contrast-chip.md) |
| Motion primitives | AuraSwap (fade-through), AuraStagger (cascaded reveal), AuraStepTransition (clear, resize, reveal), AuraRoute (full-screen route) | AuraSwap: AuraDocumentDownload, chart datum navigator; AuraStagger: AuraSheet; AuraStepTransition: AuraGuide, AuraSheetHeader, AuraSheetActions; AuraRoute: app navigation | [motion-primitives.md](../../specs/components/00-primitives/motion-primitives.md) |
| Value primitives | AuraTweenNumber, AuraSemanticValue, AuraPercent, AuraDateRangeFormat, tabular figures | AuraTweenNumber: AuraStat, AuraListRow, AuraCompositionBar; AuraSemanticValue: AuraBigValue, AuraTimeline; AuraPercent: AuraBigNumber; AuraDateRangeFormat: app code | [value-primitives.md](../../specs/components/00-primitives/value-primitives.md) |
| AuraSpinner | The turning arc for anything busy; the caller gives size, stroke and colour | AuraButton, AuraSwitch, and six more by spec | [spinner.md](../../specs/components/00-primitives/spinner.md) |
| AuraSelectionMark | The checkbox's box and the radio's circle: one drawing, with its states and motion | 4: AuraCheckbox, AuraChoiceGroup, AuraChoicePicker, AuraMultiSelectSheet | [selection-mark.md](../../specs/components/00-primitives/selection-mark.md) |
| AuraIcon | The icon glyph atom every icon in the system goes through | Nearly every component | [icon.md](../../specs/components/06-core/icon.md) |
| AuraGlass | Panes, lenses and the backdrop they sample | Segmented control, switch, range picker, slide confirm, nav pill and page indicator use the shared lens rendering | [glass.md](../../specs/components/00-primitives/glass.md) · [Custom Flutter controls](../guides/glass.md) |
| AuraOverlayScope | Overlay layering and scope rules for sheets, menus, dialogs | All overlays | [overlays.md](../../specs/foundations/overlays.md) |
| Toast obstruction | How the toast measures obstructions (keyboard, focused field, pinned chrome) and keeps clear of them | AuraToast | [toast.md](../../specs/components/05-banners-and-alerts/toast.md) |
| Reduce transparency | Opaque fallback for glass surfaces when the platform asks for reduced transparency / increased contrast | AuraNavPill (and other glass chrome) | [nav-pill.md](../../specs/components/10-navigation/nav-pill.md) |

Notes
- Conventions: tokens are cited as `group.field` with the resolved `cool` palette, comfortable density, soft radius, light/dark.
