import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The chip as a filter off and on, a live row of filters, a suggested question, a long label cut
/// short, with icons, roomy, display-only and removable. The gallery holds `hovered` and
/// `pressed` itself.
final Specimen specimen = Specimen(
  id: 'chip',
  variants: const <String>[
    'default',
    'selected',
    'filters',
    'dropdown',
    'prompt',
    'long',
    'with-icon',
    'trailing-icon',
    'comfortable',
    'display-only',
    'dismissable',
    'picks',
  ],
  captions: const <String, String>{
    'default': 'A filter that is off.',
    'selected': 'The same filter, on.',
    'filters': 'Tap one to turn it on or off.',
    'dropdown': 'A filter that takes one value from a list.',
    'prompt': 'A suggested question.',
    'long': 'A long label is cut short.',
    'with-icon': 'An icon before the words.',
    'trailing-icon': 'An icon after the words.',
    'comfortable': 'Bigger, for easy tapping.',
    'display-only': 'A label with no tap.',
    'dismissable': 'A pick people can take away.',
    'picks': 'Tap a pick to take it away.',
  },
  states: const <SpecimenState>[(id: 'hovered', label: 'Hover'), (id: 'pressed', label: 'Pressed')],
  // Back to front: the press layer lies over the pill.
  parts: const <SpecimenPart>[
    (id: 'touch-target-padding', label: 'Tap area'),
    (id: 'pill-container', label: 'Pill'),
    (id: 'press-layer', label: 'Press wash'),
    (id: 'check', label: 'Check'),
    (id: 'leading-icon', label: 'Leading icon'),
    (id: 'label', label: 'Label'),
    (id: 'trailing-icon', label: 'Trailing icon'),
    (id: 'arrow', label: 'Arrow'),
    (id: 'remove-icon', label: 'Remove icon'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'pill-container'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'pill-container',
      edge: MeasureEdge.start,
      variants: <String>['prompt', 'comfortable', 'display-only'],
    ),
    const SpecimenMeasure.inset(
      id: 'off-padding',
      label: 'Side padding',
      part: 'label',
      within: 'pill-container',
      edge: MeasureEdge.start,
      variants: <String>['default'],
    ),
    const SpecimenMeasure.inset(
      id: 'check-start',
      label: 'From the start',
      part: 'check',
      within: 'pill-container',
      edge: MeasureEdge.start,
      variants: <String>['selected'],
    ),
    const SpecimenMeasure.gap(
      id: 'check-gap',
      label: 'Gap',
      from: 'check',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s1 / 2',
      variants: <String>['selected'],
    ),
    const SpecimenMeasure.width(
      id: 'check-size',
      label: 'Check',
      part: 'check',
      variants: <String>['selected'],
    ),
    const SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Gap',
      from: 'leading-icon',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'trailing-gap',
      label: 'Gap',
      from: 'label',
      to: 'trailing-icon',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'leading-icon-size', label: 'Icon', part: 'leading-icon'),
    const SpecimenMeasure.width(id: 'trailing-icon-size', label: 'Icon', part: 'trailing-icon'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'pill-container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.pill,
      token: 'radius.pill',
    ),
    const SpecimenMeasure.gap(
      id: 'remove-gap',
      label: 'Gap',
      from: 'label',
      to: 'remove-icon',
      axis: Axis.horizontal,
      token: 'spacing.s1 × 1.5',
      variants: <String>['dismissable'],
    ),
    const SpecimenMeasure.inset(
      id: 'remove-end',
      label: 'From the end',
      part: 'remove-icon',
      within: 'pill-container',
      edge: MeasureEdge.end,
      variants: <String>['dismissable'],
    ),
    const SpecimenMeasure.width(
      id: 'remove-icon-size',
      label: 'Icon',
      part: 'remove-icon',
      variants: <String>['dismissable'],
    ),
    const SpecimenMeasure.gap(
      id: 'arrow-gap',
      label: 'Gap',
      from: 'label',
      to: 'arrow',
      axis: Axis.horizontal,
      token: 'spacing.s1',
      variants: <String>['dropdown'],
    ),
    const SpecimenMeasure.inset(
      id: 'arrow-end',
      label: 'From the end',
      part: 'arrow',
      within: 'pill-container',
      edge: MeasureEdge.end,
      variants: <String>['dropdown'],
    ),
    const SpecimenMeasure.width(id: 'arrow-size', label: 'Arrow', part: 'arrow', variants: <String>['dropdown']),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'touch-target-padding'),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      switch (args.variant) {
        'picks' => const _Picks(),
        'filters' => const _Filters(),
        'dropdown' => const _Dropdowns(),
        _ => _chip(args.variant),
      },
);

Widget _chip(String variant) => switch (variant) {
  'prompt' => const AuraChip(
    label: 'Why is my pay lower?',
    variant: AuraChipVariant.prompt,
    icon: AuraIconName.spark,
    onTap: noop,
  ),
  'selected' => const AuraChip(label: 'Benefits', active: true, onTap: noop),
  'long' => const AuraChip(
    label: 'Location: Northeast regional distribution centre',
    active: false,
    onTap: noop,
  ),
  'with-icon' => const AuraChip(label: 'This week', icon: AuraIconName.calendar, onTap: noop),
  'trailing-icon' => const AuraChip(label: 'Team', trailingIcon: AuraIconName.chevronDown, onTap: noop),
  'comfortable' => const AuraChip(label: 'Plan time away', size: AuraChipSize.comfortable, onTap: noop),
  'display-only' => const AuraChip(label: 'Draft'),
  'dismissable' => const AuraChip(label: 'Monday', onDismiss: noop, dismissSemanticLabel: 'Monday, remove'),
  _ => const AuraChip(label: 'Benefits', active: false, onTap: noop),
};

const List<String> _days = <String>['Monday', 'Wednesday', 'Friday'];

/// A few picks as a list would show the filters added to it. Removing works; the last one going
/// puts them back.
class _Picks extends StatefulWidget {
  const _Picks();

  @override
  State<_Picks> createState() => _PicksState();
}

class _PicksState extends State<_Picks> {
  List<String> _picked = _days;

  void _remove(String day) {
    final List<String> left = <String>[
      for (final String d in _picked)
        if (d != day) d,
    ];
    setState(() => _picked = left.isEmpty ? _days : left);
  }

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: context.aura.spacing.s2,
    // Tappable compact chips are 44 tall, so their tap areas already leave 12 between pills.
    runSpacing: 0,
    children: <Widget>[
      for (final String day in _picked)
        AuraChip(
          key: ValueKey<String>(day),
          label: day,
          onDismiss: () => _remove(day),
          dismissSemanticLabel: '$day, remove',
        ),
    ],
  );
}

/// Three filters that turn on and off, as a list's filter row does.
class _Filters extends StatefulWidget {
  const _Filters();

  @override
  State<_Filters> createState() => _FiltersState();
}

class _FiltersState extends State<_Filters> {
  static const List<String> _names = <String>['Approved', 'Pending', 'Denied'];
  final Set<String> _on = <String>{'Pending'};

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: context.aura.spacing.s2,
    children: <Widget>[
      for (final String name in _names)
        AuraChip(
          label: name,
          active: _on.contains(name),
          onTap: () => setState(() => _on.contains(name) ? _on.remove(name) : _on.add(name)),
        ),
    ],
  );
}

/// Two dropdown chips that step through a few values and back to none, as a list's sheet would.
class _Dropdowns extends StatefulWidget {
  const _Dropdowns();

  @override
  State<_Dropdowns> createState() => _DropdownsState();
}

class _DropdownsState extends State<_Dropdowns> {
  static const List<String> _years = <String>['2026', '2025', '2024'];
  static const List<String> _sorts = <String>['Newest first', 'Oldest first'];
  int _year = -1;
  int _sort = 0;

  /// The next value, or none after the last.
  int _next(int at, int count) => at + 1 >= count ? -1 : at + 1;

  @override
  Widget build(BuildContext context) => Wrap(
    spacing: context.aura.spacing.s2,
    runSpacing: 0,
    children: <Widget>[
      AuraChip.dropdown(
        label: 'Year',
        value: _year < 0 ? null : _years[_year],
        onTap: () => setState(() => _year = _next(_year, _years.length)),
      ),
      AuraChip.dropdown(
        label: 'Sort',
        value: _sort < 0 ? null : _sorts[_sort],
        onTap: () => setState(() => _sort = _next(_sort, _sorts.length)),
      ),
    ],
  );
}
