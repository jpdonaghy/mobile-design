import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

const List<AuraSelectionOption<String>> _plain = <AuraSelectionOption<String>>[
  AuraSelectionOption(value: 'email', label: 'Email'),
  AuraSelectionOption(value: 'text', label: 'Text message'),
  AuraSelectionOption(value: 'post', label: 'Letter in the post'),
];

const List<AuraSelectionOption<String>> _long = <AuraSelectionOption<String>>[
  AuraSelectionOption(value: 'email', label: 'Email', supportingText: 'A summary arrives the same day.'),
  AuraSelectionOption(
    value: 'text',
    label: 'Text message',
    supportingText: 'Short alerts, at most one a day.',
  ),
  AuraSelectionOption(
    value: 'post',
    label: 'Letter in the post',
    supportingText: 'It takes about a week to reach you.',
  ),
];

/// Three to six answers with one picked: plain, with a second line, with a way to clear it, and
/// with an error from its Field. The specimen keeps its own pick, so a tap or an arrow key moves
/// it. `disabled` shows the group unavailable; the gallery holds the other states.
final Specimen specimen = Specimen(
  id: 'choice-group',
  variants: const <String>['plain', 'with-text', 'contained', 'can-clear', 'error'],
  captions: const <String, String>{
    'plain': 'Pick one answer from a short list.',
    'with-text': 'A second line explains each answer.',
    'contained': 'The circles line up with the question above.',
    'can-clear': 'Tap the chosen answer again to clear it.',
    'error': 'The question needs an answer.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'group', label: 'Group'),
    (id: 'row', label: 'Row'),
    (id: 'hairline', label: 'Line'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'indicator', label: 'Circle'),
    (id: 'label', label: 'Label'),
    (id: 'supporting-text', label: 'Supporting text'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'row-height',
      label: 'Row height',
      part: 'row',
      token: 'spacing.rowH',
      // A second line makes a row taller than its least height.
      variants: <String>['plain', 'contained', 'can-clear', 'error'],
    ),
    const SpecimenMeasure.width(id: 'circle', label: 'Circle', part: 'indicator'),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'indicator',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'indicator',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
      variants: <String>['plain', 'with-text', 'can-clear', 'error'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: _Demo(variant: args.variant, state: args.state),
  ),
);

class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  String? _value = 'email';

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = widget.variant == 'error' ? null : 'email';
  }

  @override
  Widget build(BuildContext context) {
    final ValueChanged<String?>? change = widget.state == 'disabled'
        ? null
        : (String? v) => setState(() => _value = v);
    return switch (widget.variant) {
      'with-text' => AuraChoiceGroup<String>(options: _long, value: _value, onChanged: change),
      'contained' => AuraFieldScope(
        label: 'How should we reach you?',
        containerless: true,
        child: AuraChoiceGroup<String>(options: _plain, value: _value, onChanged: change, contained: true),
      ),
      'can-clear' => AuraChoiceGroup<String>(
        options: _plain,
        value: _value,
        onChanged: change,
        allowEmptySelection: true,
      ),
      'error' => AuraFieldScope(
        label: 'How should we reach you?',
        errorText: 'Pick one to continue.',
        containerless: true,
        child: AuraChoiceGroup<String>(options: _plain, value: _value, onChanged: change),
      ),
      _ => AuraChoiceGroup<String>(options: _plain, value: _value, onChanged: change),
    };
  }
}
