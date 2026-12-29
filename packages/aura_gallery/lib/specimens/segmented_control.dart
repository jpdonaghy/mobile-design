import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// Two views, three views, and three with the last one chosen. Taps move the thumb. The
/// gallery holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'segmented-control',
  variants: const <String>['two', 'three', 'last-selected'],
  captions: const <String, String>{
    'two': 'Two views of the same content.',
    'three': 'Three views, never more.',
    'last-selected': 'The thumb rests on the chosen view.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front: the track, the thumb on it, then the segments and their labels.
  parts: const <SpecimenPart>[
    (id: 'frame', label: 'Frame'),
    (id: 'track', label: 'Track'),
    (id: 'thumb', label: 'Thumb'),
    (id: 'segment', label: 'Segment'),
    (id: 'label', label: 'Label'),
    (id: 'focus-ring', label: 'Focus ring'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'frame-height', label: 'Frame', part: 'frame'),
    const SpecimenMeasure.height(id: 'track-height', label: 'Track', part: 'track'),
    const SpecimenMeasure.inset(
      id: 'inset',
      label: 'Inset',
      part: 'thumb',
      within: 'track',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.height(id: 'thumb-height', label: 'Thumb', part: 'thumb'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Track corner',
      part: 'track',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.pill,
      token: 'radius.pill',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _Demo(variant: args.variant),
);

const List<AuraSegmentedControlSegment> _two = <AuraSegmentedControlSegment>[
  AuraSegmentedControlSegment(id: 'planned', label: 'Planned'),
  AuraSegmentedControlSegment(id: 'clocked', label: 'Clocked'),
];

const List<AuraSegmentedControlSegment> _three = <AuraSegmentedControlSegment>[
  AuraSegmentedControlSegment(id: 'list', label: 'List'),
  AuraSegmentedControlSegment(id: 'board', label: 'Board'),
  AuraSegmentedControlSegment(id: 'map', label: 'Map'),
];

/// The first view, or the last for `last-selected`.
String _start(String variant) => switch (variant) {
  'two' => 'planned',
  'last-selected' => 'map',
  _ => 'list',
};

/// Holds the chosen id so a tap in the gallery moves the thumb.
class _Demo extends StatefulWidget {
  const _Demo({required this.variant});

  final String variant;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late String _value = _start(widget.variant);

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _value = _start(widget.variant);
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    width: 360,
    child: AuraSegmentedControl(
      segments: widget.variant == 'two' ? _two : _three,
      value: _value,
      onChange: (String id) => setState(() => _value = id),
      semanticLabel: 'Views',
    ),
  );
}
