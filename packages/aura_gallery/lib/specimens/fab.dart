import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The floating button as a pill, a pill with a live value, and a circle. `data-state` of
/// `disabled` shows each outlined; the gallery holds `hovered` and `pressed` itself.
final Specimen specimen = Specimen(
  id: 'fab',
  variants: const <String>['circle', 'pill', 'pill-with-icon', 'pill-with-timer'],
  labels: const <String, String>{'pill-with-timer': 'Pill with timer'},
  captions: const <String, String>{
    'circle': 'One clear icon for the thing people do most.',
    'pill': 'A short word when an icon would not be enough.',
    'pill-with-icon': 'An icon before the word.',
    'pill-with-timer': 'A live value after the word.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'hit-area', label: 'Tap area'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'surface', label: 'Surface'),
    (id: 'face', label: 'Face'),
    (id: 'leading', label: 'Leading'),
    (id: 'icon', label: 'Icon'),
    (id: 'label', label: 'Label'),
    (id: 'detail', label: 'Detail'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'surface', token: 'spacing.s9'),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'hit-area'),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'icon', token: 'spacing.s6'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'leading',
      within: 'surface',
      edge: MeasureEdge.start,
      variants: <String>['pill-with-icon', 'pill-with-timer'],
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'label',
      to: 'detail',
      axis: Axis.horizontal,
      variants: <String>['pill-with-timer'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final VoidCallback? onPressed = args.state == 'disabled' ? null : () {};
    // A button lives in a screen's slot; a preview has none.
    return AuraFabRegistry.specimen(child: _fab(context, args.variant, onPressed));
  },
);

Widget _fab(BuildContext context, String variant, VoidCallback? onPressed) {
  final Color ink = AuraFab.foregroundOf(context);
  final double glyph = AuraFab.glyphOf(context);
  return switch (variant) {
    'pill' => AuraFab.pill(label: 'New request', onPressed: onPressed),
    'pill-with-icon' => AuraFab.pill(
      leading: AuraIcon(name: AuraIconName.plus, size: glyph, color: ink),
      label: 'Add note',
      onPressed: onPressed,
    ),
    // A short word and a short value fit the pill's 2.5 circles with nothing before them.
    'pill-with-timer' => AuraFab.pill(label: 'Break', detail: '0:45', onPressed: onPressed),
    _ => AuraFab.circle(icon: AuraIconName.plus, semanticLabel: 'New request', onPressed: onPressed),
  };
}
