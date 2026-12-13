// What the multi-select sheet decides, apart from how it looks (multi-select-sheet.md, States;
// Layout & behaviour; Accessibility): the draft it opens with, the order rows are listed in,
// which rows show, what Select all and Clear do, and what it returns. Kept apart from the
// widgets so it can be checked on its own.
import 'package:flutter/foundation.dart';

import '../selection_mark/selection_mark.dart';
import 'multi_select_option.dart';

/// True when no two options share a value.
bool multiSelectValuesUnique<T>(List<AuraMultiSelectOption<T>> options) =>
    <T>{for (final AuraMultiSelectOption<T> o in options) o.value}.length == options.length;

/// The draft a sheet opens with: the [initial] values that name an option. A disabled option
/// picked at the start stays picked.
Set<T> multiSelectInitialDraft<T>(List<AuraMultiSelectOption<T>> options, Iterable<T> initial) {
  final Set<T> known = <T>{for (final AuraMultiSelectOption<T> o in options) o.value};
  return <T>{
    for (final T v in initial)
      if (known.contains(v)) v,
  };
}

/// Whether search and filters show: more options than [searchThreshold], and a search or at
/// least one filter to show.
bool multiSelectShowsDiscovery({
  required int optionCount,
  required int searchThreshold,
  required bool hasSearch,
  required bool hasFilters,
}) => optionCount > searchThreshold && (hasSearch || hasFilters);

/// The order rows are listed in, set once as the sheet opens (multi-select-sheet.md, States:
/// Applied first).
@immutable
class MultiSelectOrder<T> {
  const MultiSelectOrder({required this.applied, required this.rest});

  /// The options picked when the sheet opened, by label; empty when they are not listed first.
  final List<AuraMultiSelectOption<T>> applied;

  /// Every other option, in source order.
  final List<AuraMultiSelectOption<T>> rest;
}

/// The order a sheet lists [options] in. With more than [searchThreshold] options and some of
/// [initial] among them, those come first, sorted by label ignoring case (ties keep source
/// order), then the rest in source order. Otherwise every option keeps its source order.
MultiSelectOrder<T> multiSelectOrder<T>(
  List<AuraMultiSelectOption<T>> options,
  Iterable<T> initial, {
  required int searchThreshold,
}) {
  final Set<T> picked = multiSelectInitialDraft(options, initial);
  if (options.length <= searchThreshold || picked.isEmpty) {
    return MultiSelectOrder<T>(applied: const <Never>[], rest: options);
  }
  final List<AuraMultiSelectOption<T>> applied = <AuraMultiSelectOption<T>>[
    for (final AuraMultiSelectOption<T> o in options)
      if (picked.contains(o.value)) o,
  ];
  mergeSort(
    applied,
    compare: (AuraMultiSelectOption<T> a, AuraMultiSelectOption<T> b) =>
        a.label.toLowerCase().compareTo(b.label.toLowerCase()),
  );
  return MultiSelectOrder<T>(
    applied: applied,
    rest: <AuraMultiSelectOption<T>>[
      for (final AuraMultiSelectOption<T> o in options)
        if (!picked.contains(o.value)) o,
    ],
  );
}

/// Whether [option] matches [query]: trimmed, case-insensitive, a substring of the label, the
/// description or a search term. Supporting lines are not searched. An empty query matches all.
bool multiSelectMatches<T>(AuraMultiSelectOption<T> option, String query) {
  final String q = query.trim().toLowerCase();
  if (q.isEmpty) return true;
  bool has(String? text) => text != null && text.toLowerCase().contains(q);
  return has(option.label) || has(option.description) || option.searchTerms.any(has);
}

/// The rows in view, in the order given: those the [filter] keeps that also match the [query].
List<AuraMultiSelectOption<T>> multiSelectVisible<T>(
  List<AuraMultiSelectOption<T>> options, {
  String query = '',
  AuraMultiSelectFilter<T>? filter,
}) => <AuraMultiSelectOption<T>>[
  for (final AuraMultiSelectOption<T> o in options)
    if ((filter == null || filter.matches(o)) && multiSelectMatches(o, query)) o,
];

/// The rows in view, each group narrowed by the same search and filter.
@immutable
class MultiSelectView<T> {
  const MultiSelectView({required this.applied, required this.rest});

  final List<AuraMultiSelectOption<T>> applied;
  final List<AuraMultiSelectOption<T>> rest;

  /// The line between the groups shows only while both have rows.
  bool get divider => applied.isNotEmpty && rest.isNotEmpty;

  /// Every row in view, in the order listed.
  List<AuraMultiSelectOption<T>> get rows => <AuraMultiSelectOption<T>>[...applied, ...rest];
}

/// The rows of [order] in view for [query] and [filter].
MultiSelectView<T> multiSelectView<T>(
  MultiSelectOrder<T> order, {
  String query = '',
  AuraMultiSelectFilter<T>? filter,
}) => MultiSelectView<T>(
  applied: multiSelectVisible(order.applied, query: query, filter: filter),
  rest: multiSelectVisible(order.rest, query: query, filter: filter),
);

Iterable<T> _open<T>(List<AuraMultiSelectOption<T>> visible) => <T>[
  for (final AuraMultiSelectOption<T> o in visible)
    if (o.enabled) o.value,
];

/// Whether Select all can act: some row in view can be toggled.
bool multiSelectAllAvailable<T>(List<AuraMultiSelectOption<T>> visible) =>
    visible.any((AuraMultiSelectOption<T> o) => o.enabled);

/// What the Select all checkbox shows for the [visible] rows and the [draft]: off while no row in
/// view that can be toggled is picked (or there is none), on while every one is, and mixed while
/// some are.
AuraSelectionMarkValue multiSelectAllMark<T>(List<AuraMultiSelectOption<T>> visible, Set<T> draft) {
  final List<T> open = _open(visible).toList();
  final int picked = open.where(draft.contains).length;
  if (picked == 0) return AuraSelectionMarkValue.off;
  return picked == open.length ? AuraSelectionMarkValue.on : AuraSelectionMarkValue.mixed;
}

/// The draft after Select all is pressed: it picks every enabled row in view, or, when all of
/// them are picked already, unpicks exactly those. Rows out of view are left as they are.
Set<T> multiSelectApplyAll<T>(List<AuraMultiSelectOption<T>> visible, Set<T> draft) {
  final Iterable<T> open = _open(visible);
  return multiSelectAllMark(visible, draft) == AuraSelectionMarkValue.on
      ? (<T>{...draft}..removeAll(open))
      : <T>{...draft, ...open};
}

/// Whether Clear can act: the [draft] holds some enabled option, shown or hidden.
bool multiSelectCanClear<T>(List<AuraMultiSelectOption<T>> options, Set<T> draft) =>
    options.any((AuraMultiSelectOption<T> o) => o.enabled && draft.contains(o.value));

/// The draft after Clear: every enabled option unpicked, shown or hidden by the search. A
/// disabled option picked at the start stays picked.
Set<T> multiSelectClear<T>(List<AuraMultiSelectOption<T>> options, Set<T> draft) =>
    <T>{...draft}..removeAll(_open(options));

/// The draft with [value] picked or unpicked.
Set<T> multiSelectToggle<T>(Set<T> draft, T value) {
  final Set<T> next = <T>{...draft};
  if (!next.remove(value)) next.add(value);
  return next;
}

/// What the sheet returns: the picked values in source order, not the order they were tapped
/// or listed.
List<T> multiSelectSelection<T>(List<AuraMultiSelectOption<T>> options, Set<T> draft) => <T>[
  for (final AuraMultiSelectOption<T> o in options)
    if (draft.contains(o.value)) o.value,
];

/// A row's one spoken label: label, description, supporting lines, trailing, trailing label and
/// its state, joined with ", ".
String multiSelectRowLabel<T>(
  AuraMultiSelectOption<T> option, {
  required bool selected,
  required String selectedLabel,
  required String notSelectedLabel,
}) => <String?>[
  option.label,
  option.description,
  ...option.supportingLines,
  option.trailing,
  option.trailingLabel,
  selected ? selectedLabel : notSelectedLabel,
].whereType<String>().where((String s) => s.trim().isNotEmpty).join(', ');
