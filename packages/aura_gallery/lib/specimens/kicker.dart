import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The kicker in its two inks, above a title and above a number.
final Specimen specimen = Specimen(
  id: 'kicker',
  variants: const <String>['muted', 'brand', 'above-a-title', 'above-a-number'],
  captions: const <String, String>{
    'muted': 'The quiet label above anything.',
    'brand': 'A label that carries the brand ink.',
    'above-a-title': 'Says what the title is about.',
    'above-a-number': 'Names the figure below it.',
  },
  parts: const <SpecimenPart>[(id: 'text', label: 'Text')],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'height', label: 'Height', part: 'text'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final aura = context.aura;
    return switch (args.variant) {
      'brand' => const AuraKicker(text: 'Net pay', color: AuraKickerColor.brand),
      'above-a-title' => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const AuraKicker(text: 'Recommended'),
          SizedBox(height: aura.spacing.s2),
          Text('Plan your week', style: aura.typography.title(color: aura.colors.ink.primary)),
        ],
      ),
      'above-a-number' => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          const AuraKicker(text: 'Today'),
          SizedBox(height: aura.spacing.s2),
          Text('1,284', style: aura.typography.title(color: aura.colors.ink.primary)),
        ],
      ),
      _ => const AuraKicker(text: 'Try asking'),
    };
  },
);
