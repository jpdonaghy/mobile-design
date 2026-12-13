import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The switch row as a plain setting, with supporting text, as a parent setting, and on.
/// `data-state` of `disabled` or `loading` shows each that way; the gallery holds `hovered`,
/// `pressed` and `focused` itself. A row fills its parent's width, so the specimen gives it one.
/// The specimen keeps its own value, so a tap flips it.
final Specimen specimen = Specimen(
  id: 'switch',
  variants: const <String>['off', 'on', 'with-text', 'section'],
  captions: const <String, String>{
    'off': 'A setting that is turned off.',
    'on': 'A setting that is turned on.',
    'with-text': 'One short line says what changes.',
    'section': 'A parent setting that other controls follow.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
    (id: 'loading', label: 'Loading'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'row', label: 'Row'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'label', label: 'Label'),
    (id: 'supporting-text', label: 'Supporting text'),
    (id: 'switch', label: 'Switch'),
    (id: 'track-outline', label: 'Track outline'),
    (id: 'track-fill', label: 'Track fill'),
    (id: 'thumb', label: 'Thumb'),
    (id: 'loading-indicator', label: 'Spinner'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'row-height', label: 'Row height', part: 'row'),
    const SpecimenMeasure.width(id: 'track-width', label: 'Track width', part: 'switch'),
    const SpecimenMeasure.height(id: 'track-height', label: 'Track height', part: 'switch'),
    const SpecimenMeasure.width(id: 'thumb-size', label: 'Thumb', part: 'thumb'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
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
  late bool _value = widget.variant != 'off';

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = widget.variant != 'off';
  }

  @override
  Widget build(BuildContext context) {
    final String? state = widget.state;
    final ValueChanged<bool>? change = state == 'disabled' ? null : (bool v) => setState(() => _value = v);
    final bool loading = state == 'loading';
    const String busy = 'Saving';
    return switch (widget.variant) {
      'with-text' => AuraSwitch(
        label: 'Show holidays',
        supportingText: 'Public holidays appear on your calendar.',
        value: _value,
        onChanged: change,
        loading: loading,
        loadingSemanticLabel: busy,
      ),
      'section' => AuraSwitch(
        label: 'Reminders',
        labelRole: AuraSwitchLabelRole.section,
        value: _value,
        onChanged: change,
        loading: loading,
        loadingSemanticLabel: busy,
      ),
      _ => AuraSwitch(
        label: 'Show holidays',
        value: _value,
        onChanged: change,
        loading: loading,
        loadingSemanticLabel: busy,
      ),
    };
  }
}
