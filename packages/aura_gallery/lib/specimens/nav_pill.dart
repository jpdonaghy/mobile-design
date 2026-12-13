import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The bar with five workspaces and the settings circle, with three, with one, hugging its icons
/// on a wide screen, over a solid edge, and its two opaque forms. Taps and drags move the
/// selector. The gallery holds `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'nav-pill',
  variants: const <String>['workspaces', 'three', 'one', 'wide', 'hard-edge', 'solid', 'high-contrast'],
  captions: const <String, String>{
    'workspaces': 'Five workspaces and the button that sets them up.',
    'three': 'Three workspaces and no settings button.',
    'one': 'Just one workspace.',
    'wide': 'On a wide screen it is only as wide as its icons.',
    'hard-edge': 'A solid band with a line on top.',
    'solid': 'For people who turn off see-through effects.',
    'high-contrast': 'For people who turn on higher contrast.',
  },
  states: const <SpecimenState>[(id: 'pressed', label: 'Pressed'), (id: 'focused', label: 'Focused')],
  // Back to front: the fade, the capsule, the selector behind the icons, the settings circle, then
  // the clear layer of tap areas with their focus rings.
  parts: const <SpecimenPart>[
    (id: 'scroll-edge-backdrop', label: 'Fade'),
    (id: 'destination-capsule', label: 'Capsule'),
    (id: 'selection-indicator', label: 'Selector'),
    (id: 'destination-icon', label: 'Icon'),
    (id: 'badge-dot', label: 'Dot'),
    (id: 'config-satellite', label: 'Settings'),
    (id: 'semantics-hit-overlay', label: 'Tap areas'),
    (id: 'focus-ring', label: 'Focus ring'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'destination-capsule'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'destination-capsule',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => 30,
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'config-satellite',
      to: 'destination-capsule',
      axis: Axis.horizontal,
    ),
    const SpecimenMeasure.inset(
      id: 'side-inset',
      label: 'Side inset',
      part: 'config-satellite',
      within: 'scroll-edge-backdrop',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.inset(
      id: 'selector-inset',
      label: 'Inset',
      part: 'selection-indicator',
      within: 'destination-capsule',
      edge: MeasureEdge.top,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'icon', label: 'Icon', part: 'destination-icon'),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'semantics-hit-overlay'),
    const SpecimenMeasure.height(id: 'dock', label: 'Dock', part: 'scroll-edge-backdrop'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _Demo(variant: args.variant),
);

const List<AuraNavDestination> _workspaces = <AuraNavDestination>[
  AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
  AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
  AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
  AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
  AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
];

/// Holds the open workspace so a tap or a drag in the gallery moves the selector.
class _Demo extends StatefulWidget {
  const _Demo({required this.variant});

  final String variant;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  String _active = 'home';

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if (old.variant != widget.variant) _active = 'home';
  }

  void _open(String key) => setState(() => _active = key);

  @override
  Widget build(BuildContext context) {
    final String v = widget.variant;
    final bool satellite = v != 'three' && v != 'one';
    final Widget bar = AuraNavPill(
      destinations: switch (v) {
        'three' => _workspaces.sublist(0, 3),
        'one' => _workspaces.sublist(0, 1),
        _ => _workspaces,
      },
      active: _active,
      onSelect: _open,
      onConfigTap: satellite ? () {} : null,
      configBadgeLabel: v == 'wide' ? 'A new workspace to pin' : null,
      badges: v == 'workspaces' ? const <String, String>{'pay': 'New payslip'} : const <String, String>{},
      scrollEdgeEffect: v == 'hard-edge' ? AuraNavScrollEdgeEffect.hard : AuraNavScrollEdgeEffect.soft,
      fluid: v == 'wide',
    );
    final Widget sized = SizedBox(width: v == 'wide' ? 640 : 390, child: bar);
    return switch (v) {
      'solid' => AuraReduceTransparency(enabled: true, child: sized),
      'high-contrast' => MediaQuery(data: MediaQuery.of(context).copyWith(highContrast: true), child: sized),
      _ => sized,
    };
  }
}
