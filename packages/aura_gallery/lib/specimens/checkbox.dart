import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The checkbox row unchecked, checked, with supporting text, and unchecked with an error from
/// its Field. `data-state` of `disabled` shows each unavailable; the gallery holds `hovered`,
/// `pressed` and `focused` itself. A row fills its parent's width, so the specimen gives it one.
/// The specimen keeps its own value, so a tap flips it.
final Specimen specimen = Specimen(
  id: 'checkbox',
  variants: const <String>['unchecked', 'checked', 'with-text', 'error'],
  captions: const <String, String>{
    'unchecked': 'An option that is not chosen.',
    'checked': 'An option that is chosen.',
    'with-text': 'One short line explains the option.',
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
    (id: 'row', label: 'Row'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'indicator', label: 'Indicator'),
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
      variants: <String>['unchecked', 'checked', 'error'],
    ),
    const SpecimenMeasure.width(id: 'indicator-size', label: 'Indicator', part: 'indicator'),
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
  late bool _value = widget.variant == 'checked';

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = widget.variant == 'checked';
  }

  @override
  Widget build(BuildContext context) {
    final ValueChanged<bool>? change = widget.state == 'disabled'
        ? null
        : (bool v) => setState(() => _value = v);
    return switch (widget.variant) {
      'with-text' => AuraCheckbox(
        label: 'Notify my manager',
        supportingText: 'They get a short note when you submit.',
        checked: _value,
        onChanged: change,
      ),
      'error' => AuraFieldScope(
        label: 'Terms',
        errorText: 'Tick the box to continue.',
        child: AuraCheckbox(label: 'I agree to the house rules', checked: _value, onChanged: change),
      ),
      _ => AuraCheckbox(label: 'Notify my manager', checked: _value, onChanged: change),
    };
  }
}
