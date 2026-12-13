import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The big value for a time span, a duration, a status and no value.
final Specimen specimen = Specimen(
  id: 'big-value',
  variants: const <String>['time-span', 'duration', 'status', 'no-value'],
  captions: const <String, String>{
    'time-span': 'A shift from start to end.',
    'duration': 'How long something took.',
    'status': 'Where a request stands.',
    'no-value': 'A dash when nothing was recorded.',
  },
  parts: const <SpecimenPart>[(id: 'text', label: 'Text')],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'height', label: 'Line height', part: 'text'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final AuraSemanticValue value = switch (args.variant) {
      'duration' => const AuraSemanticValue(
        visibleText: '8h 30m',
        spokenText: '8 hours 30 minutes',
        direction: AuraSemanticValueDirection.isolated,
        kind: AuraSemanticValueKind.temporal,
      ),
      'status' => const AuraSemanticValue(
        visibleText: 'Approved',
        spokenText: 'Approved',
        direction: AuraSemanticValueDirection.contextual,
        kind: AuraSemanticValueKind.status,
      ),
      'no-value' => const AuraSemanticValue(
        visibleText: '—',
        spokenText: 'No recorded hours',
        direction: AuraSemanticValueDirection.isolated,
        kind: AuraSemanticValueKind.absence,
      ),
      _ => const AuraSemanticValue(
        visibleText: '14:00–22:30',
        spokenText: '2 PM to 10:30 PM',
        direction: AuraSemanticValueDirection.isolated,
        kind: AuraSemanticValueKind.temporal,
        isolatedTextDirection: TextDirection.ltr,
      ),
    };
    return AuraBigValue(value: value);
  },
);
