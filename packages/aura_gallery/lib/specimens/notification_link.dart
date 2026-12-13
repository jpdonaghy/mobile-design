import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The link in a short, a two word and a three word label. Pressed and hovered are held by the
/// gallery; the link has no disabled or loading form.
final Specimen specimen = Specimen(
  id: 'notification-link',
  variants: const <String>['short', 'two-words', 'three-words'],
  captions: const <String, String>{
    'short': 'One word is enough.',
    'two-words': 'Says what happens next.',
    'three-words': 'The longest it should be.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
  ],
  // Back to front: the label sits on the pressable's wash.
  parts: const <SpecimenPart>[
    (id: 'pressable-wrapper', label: 'Pressable wrapper'),
    (id: 'label', label: 'Label'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'pressable-wrapper', token: 'spacing.s6'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Wash corner',
      part: 'pressable-wrapper',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.sm,
      token: 'radius.sm',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => AuraNotificationLink(
    label: switch (args.variant) {
      'two-words' => 'Try again',
      'three-words' => 'Review your details',
      _ => 'View',
    },
    onTap: () {},
  ),
);
