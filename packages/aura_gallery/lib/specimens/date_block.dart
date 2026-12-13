import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The date block in each tense, with the warning dot, and small. It has no states.
final Specimen specimen = Specimen(
  id: 'date-block',
  variants: const <String>['past', 'today', 'future', 'attention', 'small'],
  captions: const <String, String>{
    'past': 'A day that has gone.',
    'today': 'The day it is now.',
    'future': 'A day still to come.',
    'attention': 'A dot says the record needs a look.',
    'small': 'For the head of a day card.',
  },
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'well', label: 'Well'),
    (id: 'outline', label: 'Outline'),
    (id: 'dow', label: 'Weekday'),
    (id: 'date', label: 'Number'),
    (id: 'attention-dot', label: 'Dot'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.width(id: 'width', label: 'Width', part: 'well'),
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'well'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'well',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
    ),
    const SpecimenMeasure.width(id: 'dot-size', label: 'Dot', part: 'attention-dot'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => switch (args.variant) {
    'today' => const AuraDateBlock(dow: 'Wed', date: 17, time: AuraDateBlockTime.today),
    'future' => const AuraDateBlock(dow: 'Tue', date: 23, time: AuraDateBlockTime.future),
    'attention' => const AuraDateBlock(
      dow: 'Fri',
      date: 12,
      time: AuraDateBlockTime.future,
      attention: true,
    ),
    'small' => const AuraDateBlock(dow: 'Mon', date: 8, size: AuraDateBlockSize.sm),
    _ => const AuraDateBlock(dow: 'Mon', date: 14),
  },
);
