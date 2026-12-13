import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The avatar in its four tones and the five sizes the spec names. Inert, so no states.
final Specimen specimen = Specimen(
  id: 'avatar',
  variants: const <String>['neutral', 'brand', 'positive', 'warning', 'small', 'medium', 'large', 'xlarge'],
  captions: const <String, String>{
    'neutral': 'A soft colour picked from the initials.',
    'brand': 'For the product itself.',
    'positive': 'A light sign of good news.',
    'warning': 'A light sign that something needs a look.',
    'small': 'Where room is tight.',
    'medium': 'The size for lists.',
    'large': 'The size for chat.',
    'xlarge': 'For a profile.',
  },
  states: const <SpecimenState>[],
  parts: const <SpecimenPart>[
    (id: 'circle', label: 'Circle'),
    (id: 'initials', label: 'Initials'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.width(id: 'diameter', label: 'Diameter', part: 'circle'),
    const SpecimenMeasure.height(id: 'initials-height', label: 'Initials', part: 'initials'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => switch (args.variant) {
    'brand' => const AuraAvatar(semanticLabel: 'Sam Brook', initials: 'SB', tone: AuraAvatarTone.brand),
    'positive' => const AuraAvatar(semanticLabel: 'Eli Kent', initials: 'EK', tone: AuraAvatarTone.pos),
    'warning' => const AuraAvatar(semanticLabel: 'Dana Ruiz', initials: 'DR', tone: AuraAvatarTone.warn),
    'small' => const AuraAvatar(semanticLabel: 'Jo Dean', initials: 'JD', size: 24),
    'medium' => const AuraAvatar(semanticLabel: 'Chris Bell', initials: 'CB', size: 40),
    'large' => const AuraAvatar(semanticLabel: 'Olive Kerr', initials: 'OK', size: 56),
    'xlarge' => const AuraAvatar(semanticLabel: 'Alex Lee', initials: 'AL', size: 80),
    _ => const AuraAvatar(semanticLabel: 'Jess Moore', initials: 'JM'),
  },
);
