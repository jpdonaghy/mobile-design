import 'package:flutter/foundation.dart';

/// The tolerance `Wrap` breaks rows with, so a row counted here is the row drawn there.
const double _tolerance = precisionErrorTolerance;

/// Which options a filter bar shows, and how many it tucks away (filter-bar.md, Layout &
/// behaviour: Two rows, Collapsing).
@immutable
class FilterBarFit {
  const FilterBarFit({required this.shown, required this.hidden, required this.filters});

  /// The options in view, by index, in the order the list gives them.
  final List<int> shown;

  /// How many options are not in view: the number the more text gives. 0: no more text.
  final int hidden;

  /// Whether the Filters button leads the row.
  final bool filters;

  @override
  bool operator ==(Object other) =>
      other is FilterBarFit &&
      other.hidden == hidden &&
      other.filters == filters &&
      listEquals(other.shown, shown);

  @override
  int get hashCode => Object.hash(hidden, filters, Object.hashAll(shown));

  @override
  String toString() => 'FilterBarFit(shown: $shown, hidden: $hidden, filters: $filters)';
}

/// How many rows items of [widths] take in a row [width] wide, [gap] apart: an item that does not
/// fit on the current row starts the next. The arithmetic is `Wrap`'s, step for step.
int flowRows(Iterable<double> widths, {required double width, required double gap}) {
  var rows = 0;
  var run = 0.0;
  for (final double w in widths) {
    if (rows == 0) {
      rows = 1;
      run = w;
    } else if (run + w + gap - width > _tolerance) {
      rows += 1;
      run = w;
    } else {
      run += w + gap;
    }
  }
  return rows;
}

/// Fits a filter bar's row (filter-bar.md, Layout & behaviour).
///
/// [options] and [applied] are the laid-out widths of the option chips and the applied chips, in
/// order; [on] the indices of the options that are on. [filters] is the Filters button's width,
/// or null when the bar has no sheet to open: then nothing collapses. [filtersLead] puts the
/// button first whatever happens (the bar has `applied`, or no options). [more] gives the more
/// text's width for a number of options hidden.
///
/// Everything shows when it fits on [maxRows] rows. Otherwise the button leads, then the first
/// *m* options and every one that is on, in list order, then the applied chips, then the more
/// text, with *m* the largest that fits. An option that is on is never hidden: when those alone
/// need more rows, *m* is 0 and the row takes the rows it needs.
FilterBarFit fitFilterBar({
  required double width,
  required double gap,
  required List<double> options,
  required Set<int> on,
  required double Function(int hidden) more,
  required int maxRows,
  List<double> applied = const <double>[],
  double? filters,
  bool filtersLead = false,
}) {
  assert(maxRows >= 1);
  assert(filters != null || !filtersLead, 'A button that leads has a width.');
  final int n = options.length;
  final List<int> every = List<int>.generate(n, (int i) => i);

  Iterable<double> row(List<int> shown, {required bool withFilters, required int hidden}) sync* {
    if (withFilters) yield filters!;
    for (final int i in shown) {
      yield options[i];
    }
    yield* applied;
    if (hidden > 0) yield more(hidden);
  }

  int rows(List<int> shown, {required bool withFilters, required int hidden}) => flowRows(
    row(shown, withFilters: withFilters, hidden: hidden),
    width: width,
    gap: gap,
  );

  final double? button = filters;
  if (button == null || n == 0 || rows(every, withFilters: filtersLead, hidden: 0) <= maxRows) {
    return FilterBarFit(shown: every, hidden: 0, filters: filtersLead);
  }
  for (int m = n; m >= 0; m--) {
    final List<int> shown = <int>[
      for (int i = 0; i < n; i++)
        if (i < m || on.contains(i)) i,
    ];
    final int hidden = n - shown.length;
    if (rows(shown, withFilters: true, hidden: hidden) <= maxRows) {
      return FilterBarFit(shown: shown, hidden: hidden, filters: true);
    }
  }
  final List<int> onOnly = <int>[
    for (final int i in every)
      if (on.contains(i)) i,
  ];
  return FilterBarFit(shown: onOnly, hidden: n - onOnly.length, filters: true);
}
