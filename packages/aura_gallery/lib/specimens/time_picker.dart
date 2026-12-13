import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// Hour and minute boxes with AM and PM, on a 24-hour clock, unanswered, under a question, inside
/// a question's box, with suggested times, and large. Each is live: typing, arrows, AM and PM
/// and the suggestions all answer. `data-state` of `error` or `disabled` shows each that way; the
/// gallery holds `focused` itself, on the hour.
final Specimen specimen = Specimen(
  id: 'time-picker',
  variants: const <String>[
    'twelve-hour',
    'twenty-four-hour',
    'empty',
    'in-a-field',
    'in-a-box',
    'suggestions',
    'large',
  ],
  labels: const <String, String>{
    'twelve-hour': '12-hour',
    'twenty-four-hour': '24-hour',
    'in-a-field': 'In a field',
    'in-a-box': 'In a box',
  },
  captions: const <String, String>{
    'twelve-hour': 'Type the hour and minute, then pick AM or PM.',
    'twenty-four-hour': 'On a 24-hour clock there is no AM or PM.',
    'empty': 'Dashes until someone answers.',
    'in-a-field': 'Under a question, with a line of help.',
    'in-a-box': 'When the question draws one box round it.',
    'suggestions': 'Likely times, one tap away.',
    'large': 'For a page that asks only for the time.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'error', label: 'Error'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the boxes and what is in them, the pair, its tint under the labels, then
  // the suggestions.
  parts: const <SpecimenPart>[
    (id: 'hour-segment', label: 'Hour box'),
    (id: 'number', label: 'Digits'),
    (id: 'colon-separator', label: 'Colon'),
    (id: 'minute-segment', label: 'Minute box'),
    (id: 'meridiem-pair', label: 'AM and PM'),
    (id: 'meridiem-fill', label: 'Tint'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'meridiem-label', label: 'AM, PM'),
    (id: 'suggestions-label', label: 'Heading'),
    (id: 'suggestion-chip', label: 'Suggestion'),
    (id: 'chip-source', label: 'Source'),
    (id: 'chip-label', label: 'Time'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'height',
      label: 'Height',
      part: 'hour-segment',
      token: 'affordance.standardTapTarget',
      variants: _compact,
    ),
    const SpecimenMeasure.height(id: 'height-large', label: 'Height', part: 'hour-segment', variants: _large),
    const SpecimenMeasure.width(id: 'width', label: 'Width', part: 'hour-segment'),
    const SpecimenMeasure.gap(
      id: 'colon',
      label: 'Gap',
      from: 'hour-segment',
      to: 'colon-separator',
      axis: Axis.horizontal,
      token: 'spacing.s1',
      variants: _compact,
    ),
    const SpecimenMeasure.gap(
      id: 'colon-large',
      label: 'Gap',
      from: 'hour-segment',
      to: 'colon-separator',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: _large,
    ),
    const SpecimenMeasure.gap(
      id: 'pair-gap',
      label: 'Gap',
      from: 'minute-segment',
      to: 'meridiem-pair',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: _compact,
    ),
    const SpecimenMeasure.gap(
      id: 'pair-gap-large',
      label: 'Gap',
      from: 'minute-segment',
      to: 'meridiem-pair',
      axis: Axis.horizontal,
      token: 'spacing.s3',
      variants: _large,
    ),
    const SpecimenMeasure.width(id: 'pair-width', label: 'AM and PM', part: 'meridiem-pair'),
    const SpecimenMeasure.inset(
      id: 'fill-inset',
      label: 'Inset',
      part: 'meridiem-fill',
      within: 'meridiem-pair',
      edge: MeasureEdge.top,
      token: 'frame padding 1',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'hour-segment',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
      // In a box the question draws the corners, not the segment.
      variants: const <String>['twelve-hour', 'twenty-four-hour', 'empty', 'in-a-field', 'suggestions', 'large'],
    ),
    SpecimenMeasure.corner(
      id: 'fill-corner',
      label: 'Corner',
      part: 'meridiem-fill',
      corner: MeasureCorner.topStart,
      // The frame's corner (radius.md - 2) less its 1 of padding.
      value: (AuraThemeData theme) => math.max(0.0, theme.radii.md - 3),
    ),
    const SpecimenMeasure.gap(
      id: 'suggestions-gap',
      label: 'Gap',
      from: 'hour-segment',
      to: 'suggestions-label',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'heading-gap',
      label: 'Gap',
      from: 'suggestions-label',
      to: 'suggestion-chip',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.height(
      id: 'chip-height',
      label: 'Suggestion',
      part: 'suggestion-chip',
      token: 'affordance.standardTapTarget',
    ),
    const SpecimenMeasure.inset(
      id: 'chip-padding',
      label: 'Side padding',
      part: 'chip-source',
      within: 'suggestion-chip',
      edge: MeasureEdge.start,
      token: 'spacing.s3',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      _Demo(key: ValueKey<String>(args.variant), variant: args.variant, state: args.state),
);

const List<String> _compact = <String>[
  'twelve-hour',
  'twenty-four-hour',
  'empty',
  'in-a-field',
  'in-a-box',
  'suggestions',
];
const List<String> _large = <String>['large'];

const List<AuraTimeSuggestion> _suggestions = <AuraTimeSuggestion>[
  AuraTimeSuggestion(source: 'Scheduled', label: '5:00 PM', time: AuraTimeOfDay(hour: 17, minute: 0)),
  AuraTimeSuggestion(source: 'Now', label: '6:12 PM', time: AuraTimeOfDay(hour: 18, minute: 12)),
];

/// One variant, answered live: each starts from its own seed and keeps what people type.
class _Demo extends StatefulWidget {
  const _Demo({super.key, required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late AuraTimeOfDay? _value = switch (widget.variant) {
    'twelve-hour' => const AuraTimeOfDay(hour: 9, minute: 30),
    'twenty-four-hour' => const AuraTimeOfDay(hour: 17, minute: 45),
    'in-a-field' || 'in-a-box' => const AuraTimeOfDay(hour: 17, minute: 12),
    'large' => const AuraTimeOfDay(hour: 18, minute: 12),
    _ => null,
  };

  void _changed(AuraTimeOfDay? time) => setState(() => _value = time);

  @override
  Widget build(BuildContext context) {
    final bool enabled = widget.state != 'disabled';
    final bool error = widget.state == 'error';
    const String errorText = 'Enter the time you left.';

    AuraTimePicker picker({
      bool use24 = false,
      AuraTimePickerVariant variant = AuraTimePickerVariant.form,
      bool suggestions = false,
    }) => AuraTimePicker(
      use24HourFormat: use24,
      value: _value,
      onChanged: _changed,
      enabled: enabled,
      variant: variant,
      suggestions: suggestions ? _suggestions : const <AuraTimeSuggestion>[],
      suggestionsLabel: suggestions ? 'Suggested times' : null,
    );

    Widget field({required bool containerless}) => SizedBox(
      width: 320,
      child: AuraField(
        label: 'Punch out',
        requiredLabel: 'Required',
        helpText: 'Scheduled: 5:00 PM',
        errorText: error ? errorText : null,
        enabled: enabled,
        containerless: containerless,
        child: picker(),
      ),
    );

    // Alone, a picker takes an error from a Field around it; this stands in for one.
    Widget alone(AuraTimePicker child) => error
        ? AuraFieldScope(label: 'Punch out', errorText: errorText, containerless: true, child: child)
        : child;

    return switch (widget.variant) {
      'twenty-four-hour' => alone(picker(use24: true)),
      'in-a-field' => field(containerless: true),
      'in-a-box' => field(containerless: false),
      'suggestions' => alone(picker(suggestions: true)),
      'large' => alone(picker(variant: AuraTimePickerVariant.hero, suggestions: true)),
      _ => alone(picker()),
    };
  }
}
