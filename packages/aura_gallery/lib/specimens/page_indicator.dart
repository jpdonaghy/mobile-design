import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The indicator under three pages and under five, in both densities, with the current page
/// first, in the middle and last; choosing a mark goes to its page. `data-state` of `disabled`
/// disables every target; the gallery holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'page-indicator',
  variants: const <String>['first', 'middle', 'last', 'five', 'compact', 'two'],
  captions: const <String, String>{
    'first': 'The first of three pages.',
    'middle': 'The middle page is the longer mark.',
    'last': 'The last of three pages.',
    'five': 'Five pages is about the most it should show.',
    'compact': 'Closer together when room is tight.',
    'two': 'Two pages need only two marks.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the focus fill lies over the target and holds the mark.
  parts: const <SpecimenPart>[
    (id: 'row', label: 'Row'),
    (id: 'target', label: 'Target'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'mark', label: 'Mark'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'target-size',
      label: 'Target',
      part: 'target',
      token: 'affordance.standardTapTarget',
      variants: <String>['first', 'middle', 'last', 'two', 'five'],
    ),
    SpecimenMeasure.height(
      id: 'target-size-compact',
      label: 'Target',
      part: 'target',
      token: 'affordance.touchTarget',
      variants: <String>['compact'],
    ),
    SpecimenMeasure.height(
      id: 'mark-height',
      label: 'Mark',
      part: 'mark',
      token: 'spacing.pageIndicatorMarkExtent',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final int count = switch (args.variant) {
      'five' => 5,
      'two' => 2,
      _ => 3,
    };
    final int current = switch (args.variant) {
      'first' || 'two' => 0,
      'last' => 2,
      'five' => 2,
      _ => 1,
    };
    return _Demo(
      // A new variant starts on its own page again.
      key: ValueKey<String>(args.variant),
      start: current,
      count: count,
      compact: args.variant == 'compact',
      enabled: args.state != 'disabled',
    );
  },
);

/// The indicator with the page it is on: choosing a mark goes to that page.
class _Demo extends StatefulWidget {
  const _Demo({
    super.key,
    required this.start,
    required this.count,
    required this.compact,
    required this.enabled,
  });

  final int start;
  final int count;
  final bool compact;
  final bool enabled;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late int _current = widget.start;

  @override
  Widget build(BuildContext context) => AuraPageIndicator(
    currentIndex: _current,
    itemCount: widget.count,
    density: widget.compact ? AuraPageIndicatorDensity.compact : AuraPageIndicatorDensity.standard,
    enabled: widget.enabled,
    semanticLabelBuilder: (int index, int total) => 'Go to update ${index + 1} of $total',
    onSelected: (int index) => setState(() => _current = index),
  );
}
