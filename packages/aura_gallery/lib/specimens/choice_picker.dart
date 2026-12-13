import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// Rows of options where one is picked, in cards or flat, with a second line, a value or
/// embedded content. Tapping a row picks it; this specimen keeps its own choice.
final Specimen specimen = Specimen(
  id: 'choice-picker',
  variants: const <String>[
    'rows',
    'contained',
    'with-sub',
    'with-value',
    'dense',
    'with-content',
    'flat-content',
    'can-clear',
  ],
  captions: const <String, String>{
    'rows': 'Each option in its own card.',
    'contained': 'Flat rows with a line between.',
    'with-sub': 'A second line explains each option.',
    'with-value': 'A figure sits at the end of the row.',
    'dense': 'Tighter rows for short lists.',
    'with-content': 'Extra controls open under the row.',
    'flat-content': 'Extra controls with no card of their own.',
    'can-clear': 'Tap the chosen row again to clear it.',
  },
  // Back to front: the row container lies under everything it holds.
  parts: const <SpecimenPart>[
    (id: 'row-container', label: 'Row'),
    (id: 'text-column', label: 'Text'),
    (id: 'trailing-text', label: 'Value'),
    (id: 'state-indicator', label: 'Circle'),
    (id: 'embedded-content', label: 'Extra content'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'row-height',
      label: 'Row height',
      part: 'row-container',
      token: 'spacing.rowH',
      // A second line or a figure makes a row taller than its least height.
      variants: <String>['rows', 'contained', 'with-content', 'flat-content', 'can-clear'],
    ),
    const SpecimenMeasure.height(
      id: 'row-height-dense',
      label: 'Row height',
      part: 'row-container',
      token: 'affordance.standardTapTarget',
      variants: <String>['dense'],
    ),
    const SpecimenMeasure.width(id: 'circle', label: 'Circle', part: 'state-indicator', token: 'spacing.s5 + s1/2'),
    const SpecimenMeasure.gap(
      id: 'circle-gap',
      label: 'Gap',
      from: 'state-indicator',
      to: 'text-column',
      axis: Axis.horizontal,
      token: 'spacing.s3',
      variants: <String>['rows', 'contained', 'with-sub', 'dense', 'can-clear'],
    ),
    const SpecimenMeasure.gap(
      id: 'value-gap',
      label: 'Gap',
      from: 'text-column',
      to: 'trailing-text',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'row-container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
      variants: const <String>['rows', 'with-sub', 'with-value', 'dense', 'with-content', 'can-clear'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(width: 360, child: _Demo(args.variant)),
);

class _Demo extends StatefulWidget {
  const _Demo(this.variant);

  final String variant;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  String? _value;

  @override
  void initState() {
    super.initState();
    _value = _initial(widget.variant);
  }

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = _initial(widget.variant);
  }

  static String? _initial(String variant) => switch (variant) {
    'with-value' => 'checking',
    'with-content' => 'custom',
    'flat-content' => 'custom',
    _ => 'weekly',
  };

  @override
  Widget build(BuildContext context) {
    final String variant = widget.variant;
    return AuraChoicePicker<String?>(
      options: _options(variant),
      value: _value,
      variant: variant == 'contained' ? AuraChoicePickerVariant.contained : AuraChoicePickerVariant.rows,
      dense: variant == 'dense',
      allowEmptySelection: variant == 'can-clear',
      onClearSelection: () => setState(() => _value = null),
      onChange: (String? id) => setState(() => _value = id),
    );
  }
}

List<AuraChoiceOption<String?>> _options(String variant) => switch (variant) {
  'with-sub' => const <AuraChoiceOption<String?>>[
    AuraChoiceOption(id: 'weekly', label: 'Weekly', sub: 'Every Friday'),
    AuraChoiceOption(id: 'biweekly', label: 'Every two weeks', sub: 'Every other Friday'),
    AuraChoiceOption(id: 'monthly', label: 'Monthly', sub: 'On the last day of the month'),
  ],
  'with-value' => const <AuraChoiceOption<String?>>[
    AuraChoiceOption(id: 'checking', label: 'Checking', sub: 'Ends in 4821', trailing: '\$3,737'),
    AuraChoiceOption(id: 'savings', label: 'Savings', sub: 'Ends in 9034', trailing: '\$12,450'),
    AuraChoiceOption(id: 'travel', label: 'Travel fund', sub: 'Ends in 1175', trailing: '\$860'),
  ],
  'with-content' || 'flat-content' => <AuraChoiceOption<String?>>[
    const AuraChoiceOption(id: 'full', label: 'Pay in full'),
    AuraChoiceOption(
      id: 'custom',
      label: 'Pay another amount',
      content: const _Note('Enter an amount up to \$480'),
      contentContainerless: variant == 'flat-content',
    ),
    const AuraChoiceOption(id: 'later', label: 'Pay later'),
  ],
  _ => const <AuraChoiceOption<String?>>[
    AuraChoiceOption(id: 'weekly', label: 'Weekly'),
    AuraChoiceOption(id: 'biweekly', label: 'Every two weeks'),
    AuraChoiceOption(id: 'monthly', label: 'Monthly'),
  ],
};

class _Note extends StatelessWidget {
  const _Note(this.text);

  final String text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return Text(text, style: aura.typography.bodySmall(color: aura.colors.ink.secondary));
  }
}
