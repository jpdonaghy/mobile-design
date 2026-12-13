import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The in-card action pill: plain, with an icon, and with a live value. `disabled` shows each
/// outlined; the gallery holds `pressed` itself.
final Specimen specimen = Specimen(
  id: 'inline-fab',
  variants: const <String>['pill', 'pill-with-icon', 'pill-with-timer'],
  labels: const <String, String>{'pill-with-timer': 'Pill with timer'},
  captions: const <String, String>{
    'pill': 'A short word for the action the card is about.',
    'pill-with-icon': 'An icon before the word.',
    'pill-with-timer': 'A live value after the word.',
  },
  states: const <SpecimenState>[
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
    (id: 'label', label: 'Label'),
    (id: 'detail', label: 'Detail'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'surface', token: 'spacing.controlH'),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'hit-area'),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'leading', token: 'spacing.s5'),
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
    final Color ink = AuraInlineFab.foregroundOf(context);
    final double glyph = AuraInlineFab.glyphOf(context);
    return switch (args.variant) {
      'pill-with-icon' => AuraInlineFab(
        leading: AuraIcon(name: AuraIconName.clock, size: glyph, color: ink),
        label: 'Clock in',
        onPressed: onPressed,
      ),
      'pill-with-timer' => AuraInlineFab(
        leading: SizedBox.square(
          dimension: glyph,
          child: Center(
            child: DecoratedBox(
              decoration: BoxDecoration(color: context.aura.colors.contrast.positive, shape: BoxShape.circle),
              child: SizedBox.square(dimension: context.aura.spacing.s3),
            ),
          ),
        ),
        label: 'Clocked in',
        detail: '2:41:08',
        onPressed: onPressed,
      ),
      _ => AuraInlineFab(label: 'Clock in', onPressed: onPressed),
    };
  },
);
