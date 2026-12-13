import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// Two and three sections from the start edge, four that fit, six that scroll, six with one near
/// the end chosen, and counts after labels. Taps move the bar. The gallery holds `hovered`,
/// `pressed` and `focused` itself, on the chosen section.
final Specimen specimen = Specimen(
  id: 'tabs',
  variants: const <String>['two', 'three', 'four', 'six', 'end-chosen', 'counts'],
  labels: const <String, String>{
    'two': 'Two sections',
    'three': 'Three sections',
    'four': 'Four sections',
    'six': 'Six sections',
    'end-chosen': 'Chosen near the end',
    'counts': 'With counts',
  },
  captions: const <String, String>{
    'two': 'Two sections start from the left.',
    'three': 'Three sections, each its own width.',
    'four': 'All the sections fit, so nothing scrolls.',
    'six': 'More sections than fit. Slide to see the rest.',
    'end-chosen': 'The chosen section moves to the middle.',
    'counts': 'A count sits after the label.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front: the rail, the fading viewport over it, each section with its wash, outline,
  // label and count, then the bar on top.
  parts: const <SpecimenPart>[
    (id: 'rail-surface', label: 'Rail'),
    (id: 'edge-fades', label: 'Edge fades'),
    (id: 'scroll-viewport', label: 'Viewport'),
    (id: 'item', label: 'Tab'),
    (id: 'press-layer', label: 'Press wash'),
    (id: 'focus-ring', label: 'Focus outline'),
    (id: 'label', label: 'Label'),
    (id: 'count', label: 'Count'),
    (id: 'bar', label: 'Bar'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'rail-height',
      label: 'Height',
      part: 'rail-surface',
      token: 'affordance.standardTapTarget',
    ),
    // The row rests at its start in these; the last one scrolls to its chosen section.
    const SpecimenMeasure.inset(
      id: 'gutter',
      label: 'Gutter',
      part: 'item',
      within: 'rail-surface',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
      variants: <String>['two', 'three', 'four', 'six', 'counts'],
    ),
    const SpecimenMeasure.inset(
      id: 'tab-padding',
      label: 'Side padding',
      part: 'label',
      within: 'item',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    const SpecimenMeasure.gap(
      id: 'count-gap',
      label: 'Count gap',
      from: 'label',
      to: 'count',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.height(id: 'bar', label: 'Bar', part: 'bar', token: 'spacing.tabsBarThickness'),
    SpecimenMeasure.corner(
      id: 'bar-corner',
      label: 'Bar corner',
      part: 'bar',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.spacing.tabsBarThickness,
      token: 'spacing.tabsBarThickness',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'focus-ring',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.sm,
      token: 'radius.sm',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _Demo(variant: args.variant),
);

const List<AuraTabsItem> _two = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'activity', label: 'Activity'),
];

const List<AuraTabsItem> _three = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'team', label: 'Team'),
  AuraTabsItem(id: 'billing', label: 'Billing history'),
];

const List<AuraTabsItem> _four = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'activity', label: 'Activity'),
  AuraTabsItem(id: 'files', label: 'Files'),
  AuraTabsItem(id: 'team', label: 'Team'),
];

const List<AuraTabsItem> _six = <AuraTabsItem>[
  AuraTabsItem(id: 'overview', label: 'Overview'),
  AuraTabsItem(id: 'activity', label: 'Activity'),
  AuraTabsItem(id: 'documents', label: 'Documents'),
  AuraTabsItem(id: 'team', label: 'Team members'),
  AuraTabsItem(id: 'billing', label: 'Billing history'),
  AuraTabsItem(id: 'settings', label: 'Settings'),
];

/// The first tab carries a count, so the gallery measures its gap; twelve reads "9+".
const List<AuraTabsItem> _counts = <AuraTabsItem>[
  AuraTabsItem(id: 'requests', label: 'Requests', count: 3),
  AuraTabsItem(id: 'messages', label: 'Messages', count: 12),
  AuraTabsItem(id: 'files', label: 'Files'),
];

List<AuraTabsItem> _items(String variant) => switch (variant) {
  'two' => _two,
  'three' => _three,
  'four' => _four,
  'counts' => _counts,
  _ => _six,
};

String _start(String variant) => switch (variant) {
  'end-chosen' => 'billing',
  'counts' => 'requests',
  _ => 'overview',
};

/// A phone-wide strip, since the tabs span their parent and pad themselves.
const double _width = 390;

/// Holds the chosen section so a tap in the gallery moves the bar.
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
    width: _width,
    child: AuraTabs(
      items: _items(widget.variant),
      value: _value,
      onChange: (String id) => setState(() => _value = id),
      semanticLabel: 'Workspace sections',
    ),
  );
}
