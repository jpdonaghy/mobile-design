import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

const List<AuraSelectionOption<String>> _reasons = <AuraSelectionOption<String>>[
  AuraSelectionOption(value: 'price', label: 'The price'),
  AuraSelectionOption(value: 'speed', label: 'How fast it arrives'),
  AuraSelectionOption(value: 'service', label: 'The service I got'),
  AuraSelectionOption(value: 'range', label: 'The range on offer'),
];

/// Four reasons, at most two choosable. `data-state` of `disabled` makes the whole group
/// unavailable; the gallery holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'checkbox-group',
  variants: const <String>['empty', 'one-chosen', 'at-limit', 'with-text', 'error'],
  captions: const <String, String>{
    'empty': 'Nothing is chosen yet.',
    'one-chosen': 'One more can be chosen.',
    'at-limit': 'The limit is reached, so the rest wait.',
    'with-text': 'Each option can explain itself.',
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
    (id: 'rows', label: 'Rows'),
    (id: 'hairline', label: 'Hairline'),
    (id: 'indicator', label: 'Indicator'),
    (id: 'label', label: 'Label'),
    (id: 'supporting-text', label: 'Supporting text'),
    (id: 'message', label: 'Message'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'row-height', label: 'Row height', part: 'row', token: 'spacing.rowH'),
    const SpecimenMeasure.height(id: 'hairline-height', label: 'Hairline', part: 'hairline'),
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
  late Set<String> _chosen = _start(widget.variant);

  static Set<String> _start(String variant) => switch (variant) {
    'one-chosen' => <String>{'speed'},
    'at-limit' => <String>{'price', 'service'},
    _ => <String>{},
  };

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _chosen = _start(widget.variant);
  }

  @override
  Widget build(BuildContext context) {
    final bool withText = widget.variant == 'with-text';
    final List<AuraSelectionOption<String>> options = withText
        ? const <AuraSelectionOption<String>>[
            AuraSelectionOption(value: 'price', label: 'The price', supportingText: 'Cheaper than the others.'),
            AuraSelectionOption(value: 'speed', label: 'How fast it arrives', supportingText: 'Two days or less.'),
            AuraSelectionOption(value: 'service', label: 'The service I got'),
            AuraSelectionOption(value: 'range', label: 'The range on offer'),
          ]
        : _reasons;
    final Widget group = AuraCheckboxGroup<String>(
      options: options,
      selectedValues: _chosen,
      maxSelections: 2,
      maximumReachedAnnouncement: 'Maximum of 2 reasons selected',
      onChanged: widget.state == 'disabled' ? null : (Set<String> v) => setState(() => _chosen = v),
    );
    return AuraFieldScope(
      label: 'Reasons',
      containerless: true,
      errorText: widget.variant == 'error' ? 'Pick at least one reason.' : null,
      child: group,
    );
  }
}
