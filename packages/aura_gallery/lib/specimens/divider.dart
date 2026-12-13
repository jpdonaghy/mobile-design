import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The rule in its solid and dashed forms, and with no margin. A divider fills its parent's
/// width, so the specimen gives it a fixed one.
final Specimen specimen = Specimen(
  id: 'divider',
  variants: const <String>['solid', 'dashed', 'tight'],
  captions: const <String, String>{
    'solid': 'Separates rows in a list.',
    'dashed': 'A lighter break inside a section.',
    'tight': 'No space above or below.',
  },
  states: const <SpecimenState>[],
  parts: const <SpecimenPart>[(id: 'line', label: 'Line')],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'thickness', label: 'Thickness', part: 'line'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 280,
    child: switch (args.variant) {
      'dashed' => const AuraDivider(dashed: true),
      'tight' => const AuraDivider(y: 0),
      _ => const AuraDivider(),
    },
  ),
);
