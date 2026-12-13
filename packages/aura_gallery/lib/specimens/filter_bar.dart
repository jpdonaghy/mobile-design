import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// Requests waiting for approval, by kind: the options, and how many of each there are.
const List<(String, int)> _kinds = <(String, int)>[
  ('Time off', 14),
  ('Expenses', 9),
  ('Timecards', 11),
  ('Overtime', 5),
  ('Shift swaps', 3),
  ('Schedule changes', 4),
  ('Training', 2),
  ('Travel', 6),
  ('Sick leave', 7),
  ('Remote work', 3),
  ('Mileage', 4),
  ('Meals', 5),
  ('Lodging', 2),
  ('Equipment', 2),
  ('Certifications', 1),
  ('Parental leave', 1),
  ('Jury duty', 1),
  ('Address changes', 2),
  ('Bank details', 1),
  ('Bereavement', 1),
];

const List<(String, int)> _longKinds = <(String, int)>[
  ('Time off for appointments and family care', 8),
  ('Expenses still waiting on a receipt', 5),
  ('Timecards', 11),
];

/// What the sheet would add, in turn, when the Filters button is tapped.
const List<(String, int)> _sheetPicks = <(String, int)>[
  ('My team', 12),
  ('This month', 19),
  ('Waiting over a week', 4),
  ('Over budget', 3),
];

/// The bar in its forms: options alone, options tucked away, filters added from a sheet, none
/// added, both, and long words. Every variant is live: options turn on and off, added filters go
/// when tapped, and the Filters button adds one as the sheet would.
final Specimen specimen = Specimen(
  id: 'filter-bar',
  variants: const <String>['options', 'collapsed', 'added', 'added-empty', 'both', 'long-labels'],
  labels: const <String, String>{'added-empty': 'Nothing added'},
  captions: const <String, String>{
    'options': 'A short set of options to turn on and off.',
    'collapsed': 'Extra options wait behind the Filters button.',
    'added': 'Filters picked in a sheet. Tap one to take it away.',
    'added-empty': 'Before anything is picked.',
    'both': 'Options first, then the filters picked in a sheet.',
    'long-labels': 'Long words are cut short.',
  },
  // A bar has no state of its own to hold: its chips and its button press and focus each alone.
  states: const <SpecimenState>[],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'outer-padding', label: 'Padding'),
    (id: 'caption', label: 'Caption'),
    (id: 'filters-button', label: 'Filters button'),
    (id: 'filters-icon', label: 'Icon'),
    (id: 'filters-label', label: 'Word'),
    (id: 'filters-count', label: 'Count'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'option', label: 'Option'),
    (id: 'applied', label: 'Added filter'),
    (id: 'more', label: 'More'),
    (id: 'empty', label: 'Nothing added'),
    (id: 'status', label: 'Status line'),
    (id: 'clear', label: 'Clear'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'caption',
      within: 'outer-padding',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    SpecimenMeasure.gap(
      id: 'caption-gap',
      label: 'Caption gap',
      from: 'caption',
      to: 'option',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.height(
      id: 'tap-area',
      label: 'Tap area',
      part: 'option',
      token: 'affordance.touchTarget',
    ),
    SpecimenMeasure.height(
      id: 'button-height',
      label: 'Height',
      part: 'filters-button',
      token: 'affordance.minimumTapTarget',
    ),
    SpecimenMeasure.inset(
      id: 'button-start',
      label: 'Start padding',
      part: 'filters-icon',
      within: 'filters-button',
      edge: MeasureEdge.start,
    ),
    SpecimenMeasure.width(id: 'icon', label: 'Icon', part: 'filters-icon'),
    SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Gap',
      from: 'filters-icon',
      to: 'filters-label',
      axis: Axis.horizontal,
    ),
    SpecimenMeasure.gap(
      id: 'count-gap',
      label: 'Gap',
      from: 'filters-label',
      to: 'filters-count',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.inset(
      id: 'button-end',
      label: 'End padding',
      part: 'filters-count',
      within: 'filters-button',
      edge: MeasureEdge.end,
      token: 'spacing.s3',
    ),
    SpecimenMeasure.height(id: 'count-height', label: 'Count', part: 'filters-count'),
    SpecimenMeasure.gap(
      id: 'chip-gap',
      label: 'Gap',
      from: 'filters-button',
      to: 'option',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.height(id: 'lane', label: 'Status line', part: 'status', token: 'affordance.touchTarget'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: _Demo(key: ValueKey<String>(args.variant), variant: args.variant),
  ),
);

class _Demo extends StatefulWidget {
  const _Demo({super.key, required this.variant});

  final String variant;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late final Set<String> _on = switch (widget.variant) {
    'options' || 'both' => <String>{'Time off'},
    'collapsed' => <String>{'Travel'},
    'long-labels' => <String>{'Timecards'},
    _ => <String>{},
  };

  late final List<(String, int)> _added = switch (widget.variant) {
    'added' => <(String, int)>[_sheetPicks[0], _sheetPicks[1]],
    'both' => <(String, int)>[_sheetPicks[0]],
    _ => <(String, int)>[],
  };

  List<(String, int)> get _options => switch (widget.variant) {
    'options' => _kinds.sublist(0, 5),
    'collapsed' => _kinds,
    'both' => _kinds.sublist(0, 3),
    'long-labels' => _longKinds,
    _ => const <(String, int)>[],
  };

  void _toggle(String kind) => setState(() => _on.contains(kind) ? _on.remove(kind) : _on.add(kind));

  /// What the sheet would do for a bar of options alone: turn one more on, the last that is off.
  void _pickOption() => setState(() {
    for (final (String kind, int _) in _options.reversed) {
      if (_on.add(kind)) return;
    }
  });

  /// What the sheet would do for a bar that adds filters: add the next one.
  void _pick() => setState(() {
    for (final (String, int) pick in _sheetPicks) {
      if (!_added.contains(pick)) {
        _added.add(pick);
        return;
      }
    }
  });

  void _clear() => setState(() {
    _on.clear();
    _added.clear();
  });

  /// "33 requests · 1 filter on": the requests that match, then how many filters are on.
  String _status() {
    final List<(String, int)> options = _options;
    final int filters = _on.length + _added.length;
    final int all = (options.isEmpty ? _kinds : options).fold(0, (int sum, (String, int) k) => sum + k.$2);
    int shown = _on.isEmpty
        ? all
        : options
              .where(((String, int) k) => _on.contains(k.$1))
              .fold(0, (int sum, (String, int) k) => sum + k.$2);
    // Each filter from the sheet narrows what is left.
    for (final (String, int) pick in _added) {
      shown = shown < pick.$2 ? shown : pick.$2;
    }
    final String requests = shown == 1 ? '1 request' : '$shown requests';
    if (filters == 0) return requests;
    return '$requests · ${filters == 1 ? '1 filter on' : '$filters filters on'}';
  }

  @override
  Widget build(BuildContext context) {
    final List<(String, int)> options = _options;
    final bool added =
        widget.variant == 'added' || widget.variant == 'added-empty' || widget.variant == 'both';
    return AuraFilterBar<String>(
      caption: options.isEmpty ? null : 'Filter by type',
      semanticLabel: options.isEmpty ? 'Filter approvals' : null,
      options: <AuraFilterOption<String>>[
        for (final (String kind, int _) in options) AuraFilterOption<String>(value: kind, label: kind),
      ],
      selected: <String>{..._on},
      onToggle: _toggle,
      applied: added
          ? <AuraAppliedFilter>[
              for (final (String, int) pick in _added)
                AuraAppliedFilter(
                  label: pick.$1,
                  removeSemanticLabel: '${pick.$1}, remove filter',
                  onRemove: () => setState(() => _added.remove(pick)),
                ),
            ]
          : null,
      filtersLabel: 'Filters',
      // Long words take the rows they need: with no sheet, nothing is tucked away.
      onFilters: widget.variant == 'long-labels' ? null : (added ? _pick : _pickOption),
      filtersSemanticLabelBuilder: (int count) => count == 0 ? 'Filters' : 'Filters, $count applied',
      emptyLabel: 'No filters applied',
      moreLabelBuilder: (int hidden) => hidden == 1 ? '1 more option' : '$hidden more options',
      status: _status(),
      clearLabel: 'Clear',
      onClear: _clear,
    );
  }
}
