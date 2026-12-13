import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// A budget band, one "up to" limit, months around today, days with their names, a large
/// picker, tags with no readouts, and steps too close to show each one. Dragging moves the
/// handles. `data-state` of `disabled` shows each one that way.
final Specimen specimen = Specimen(
  id: 'range-picker',
  variants: const <String>['range', 'single', 'anchor', 'stop-labels', 'large', 'tags-only', 'many-steps'],
  labels: const <String, String>{'single': 'One handle', 'anchor': 'Today mark', 'many-steps': 'Many steps'},
  captions: const <String, String>{
    'range': 'Two handles pick a low and a high.',
    'single': 'One handle picks an upper limit.',
    'anchor': 'A fixed mark shows where today is.',
    'stop-labels': 'Each step named under the track.',
    'large': 'A bigger track for a main control.',
    'tags-only': 'Tags alone, when they say enough.',
    'many-steps': 'Close steps thin out to fit.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the header, the rail from the track up to the tags, then the readouts.
  parts: const <SpecimenPart>[
    (id: 'label', label: 'Label'),
    (id: 'hint', label: 'Hint'),
    (id: 'track-pill', label: 'Track'),
    (id: 'stop-divider', label: 'Step marks'),
    (id: 'selection-pill', label: 'Selection'),
    (id: 'anchor-divider', label: 'Today mark'),
    (id: 'ruler-label', label: 'Step names'),
    (id: 'hit-box', label: 'Touch area'),
    (id: 'thumb-dot', label: 'Handle'),
    (id: 'value-tag', label: 'Tag'),
    (id: 'caption', label: 'Caption'),
    (id: 'value', label: 'Value'),
    (id: 'focus-ring', label: 'Focus ring'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'track',
      label: 'Track',
      part: 'track-pill',
      token: 'spacing.s5',
      variants: <String>['range', 'single', 'anchor', 'stop-labels', 'tags-only', 'many-steps'],
    ),
    const SpecimenMeasure.height(
      id: 'track-large',
      label: 'Track',
      part: 'track-pill',
      token: 'spacing.s6',
      variants: <String>['large'],
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'track-pill',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.spacing.s5 / 2,
      token: 'radius.pill',
      variants: const <String>['range', 'single', 'anchor', 'stop-labels', 'tags-only', 'many-steps'],
    ),
    SpecimenMeasure.corner(
      id: 'corner-large',
      label: 'Corner',
      part: 'track-pill',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.spacing.s6 / 2,
      token: 'radius.pill',
      variants: const <String>['large'],
    ),
    const SpecimenMeasure.width(id: 'handle', label: 'Handle', part: 'thumb-dot'),
    const SpecimenMeasure.height(id: 'touch', label: 'Touch area', part: 'hit-box'),
    const SpecimenMeasure.width(id: 'mark-width', label: 'Mark', part: 'stop-divider'),
    const SpecimenMeasure.height(id: 'mark-height', label: 'Mark', part: 'stop-divider'),
    const SpecimenMeasure.width(id: 'today-width', label: 'Today mark', part: 'anchor-divider'),
    const SpecimenMeasure.gap(
      id: 'header-gap',
      label: 'Gap',
      from: 'label',
      to: 'value-tag',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'tag-gap',
      label: 'Gap',
      from: 'value-tag',
      to: 'track-pill',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'ruler-gap',
      label: 'Gap',
      from: 'track-pill',
      to: 'ruler-label',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'readout-gap',
      label: 'Gap',
      from: 'hit-box',
      to: 'caption',
      axis: Axis.vertical,
      token: 'spacing.s2',
      variants: <String>['range', 'single', 'large', 'many-steps'],
    ),
    const SpecimenMeasure.gap(
      id: 'readout-gap-ruler',
      label: 'Gap',
      from: 'ruler-label',
      to: 'caption',
      axis: Axis.vertical,
      token: 'spacing.s2',
      variants: <String>['anchor', 'stop-labels'],
    ),
    const SpecimenMeasure.gap(
      id: 'caption-gap',
      label: 'Gap',
      from: 'caption',
      to: 'value',
      axis: Axis.vertical,
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      _Demo(key: ValueKey<String>(args.variant), variant: args.variant, disabled: args.state == 'disabled'),
);

const List<String> _months = <String>[
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const List<String> _days = <String>[
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

String _whole(double v) => v.round().toString();

/// Holds the values so a drag in the gallery moves the handles.
class _Demo extends StatefulWidget {
  const _Demo({super.key, required this.variant, required this.disabled});

  final String variant;
  final bool disabled;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late (double, double) _range = switch (widget.variant) {
    'anchor' => (-3, 2),
    'stop-labels' => (2, 5),
    'large' => (2, 4),
    'tags-only' => (9, 17),
    'many-steps' => (240, 600),
    _ => (100, 300),
  };
  double _limit = 10;

  void _set((double, double) r) => setState(() => _range = r);

  @override
  Widget build(BuildContext context) => SizedBox(width: 360, child: _picker());

  Widget _picker() {
    final bool disabled = widget.disabled;
    return switch (widget.variant) {
      'single' => AuraRangePicker.single(
        label: 'Distance',
        hint: 'From home',
        stops: const <AuraRangeStop>[
          AuraRangeStop(value: 1),
          AuraRangeStop(value: 2),
          AuraRangeStop(value: 5),
          AuraRangeStop(value: 10),
          AuraRangeStop(value: 25),
          AuraRangeStop(value: 50),
          AuraRangeStop(value: 100),
        ],
        value: _limit,
        startLabel: 'Up to',
        format: (double v) => '${_whole(v)} km',
        disabled: disabled,
        onChanged: (double v) => setState(() => _limit = v),
      ),
      'anchor' => AuraRangePicker(
        label: 'Period',
        stops: <AuraRangeStop>[for (int m = -6; m <= 5; m++) AuraRangeStop(value: m.toDouble())],
        values: _range,
        anchor: const AuraRangeAnchor(value: 0, label: 'Today'),
        format: (double v) => _months[v.round() + 6],
        startLabel: 'From',
        endLabel: 'To',
        disabled: disabled,
        onChanged: _set,
      ),
      'stop-labels' => AuraRangePicker(
        label: 'Delivery days',
        stops: <AuraRangeStop>[
          for (int d = 1; d <= 7; d++)
            AuraRangeStop(value: d.toDouble(), label: _days[d - 1].substring(0, 3)),
        ],
        values: _range,
        showStopLabels: true,
        format: (double v) => _days[v.round() - 1],
        startLabel: 'First day',
        endLabel: 'Last day',
        disabled: disabled,
        onChanged: _set,
      ),
      'large' => AuraRangePicker(
        size: AuraRangePickerSize.lg,
        label: 'Guests',
        stops: <AuraRangeStop>[for (int g = 1; g <= 8; g++) AuraRangeStop(value: g.toDouble())],
        values: _range,
        format: (double v) => v == 1 ? '1 guest' : '${_whole(v)} guests',
        tagFormat: _whole,
        startLabel: 'At least',
        endLabel: 'At most',
        disabled: disabled,
        onChanged: _set,
      ),
      'tags-only' => AuraRangePicker(
        label: 'Opening hours',
        stops: <AuraRangeStop>[for (int h = 6; h <= 22; h++) AuraRangeStop(value: h.toDouble())],
        values: _range,
        format: (double v) => '${_whole(v)}:00',
        showReadouts: false,
        disabled: disabled,
        onChanged: _set,
      ),
      'many-steps' => AuraRangePicker(
        label: 'Amount',
        stops: <AuraRangeStop>[for (int a = 0; a <= 1000; a += 10) AuraRangeStop(value: a.toDouble())],
        values: _range,
        format: (double v) => '\$${_whole(v)}',
        disabled: disabled,
        onChanged: _set,
      ),
      _ => AuraRangePicker(
        label: 'Budget',
        hint: 'Per month',
        stops: <AuraRangeStop>[for (int b = 0; b <= 500; b += 50) AuraRangeStop(value: b.toDouble())],
        values: _range,
        format: (double v) => '\$${_whole(v)}',
        disabled: disabled,
        onChanged: _set,
      ),
    };
  }
}
