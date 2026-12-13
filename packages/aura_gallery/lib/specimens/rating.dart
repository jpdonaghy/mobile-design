import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The rating row with none, some and all stars, and as a fixed display.
/// The specimen keeps its own value, so a tap sets it; `data-state` of `disabled` shows the
/// display form. A row fills its parent's width, so the specimen gives it one.
final Specimen specimen = Specimen(
  id: 'rating',
  variants: const <String>['empty', 'rated', 'full', 'display'],
  captions: const <String, String>{
    'empty': 'No stars yet. Tap one to rate.',
    'rated': 'Tap a star to change the rating.',
    'full': 'Every star is filled.',
    'display': 'A fixed rating that people cannot change.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Display only'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'row', label: 'Row'),
    (id: 'cell', label: 'Cell'),
    (id: 'press-layer', label: 'Press wash'),
    (id: 'glyph', label: 'Star'),
    (id: 'focus-ring', label: 'Focus ring'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'row-height', label: 'Cell height', part: 'row'),
    const SpecimenMeasure.width(id: 'glyph-size', label: 'Star', part: 'glyph'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: _Demo(variant: args.variant, display: args.state == 'disabled'),
  ),
);

int _start(String variant) => switch (variant) {
  'empty' => 0,
  'full' => 5,
  _ => 3,
};

class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.display});

  final String variant;
  final bool display;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late int _value = _start(widget.variant);

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = _start(widget.variant);
  }

  @override
  Widget build(BuildContext context) {
    final bool display = widget.display || widget.variant == 'display';
    return AuraRating(
      value: _value,
      starSize: 40,
      onChanged: display ? null : (int v) => setState(() => _value = v),
      groupLabel: 'Rating',
      valueLabel: (int v) => v == 1 ? '1 star' : '$v stars',
    );
  }
}
