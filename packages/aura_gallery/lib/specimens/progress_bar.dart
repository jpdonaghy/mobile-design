import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The bar's width in the gallery: it fills its parent, so the specimen gives it a room.
const double _room = 280;

/// The bar at a few amounts, and with no amount.
final Specimen specimen = Specimen(
  id: 'progress-bar',
  variants: const <String>[
    'header', 'above-fill', 'half', 'thin', 'thick', 'neutral',
    'warning', 'over-limit', 'positive', 'one-percent', 'unknown-label',
  ],
  labels: const <String, String>{
    'header': 'With its words',
    'above-fill': 'Percent over the fill',
    'half': 'On its own',
    'thin': 'Thin',
    'thick': 'Thick',
    'neutral': 'Neutral',
    'warning': 'Near the limit',
    'over-limit': 'Over the limit',
    'positive': 'Done',
    'one-percent': 'One percent',
    'unknown-label': 'Unknown amount',
  },
  captions: const <String, String>{
    'header': 'The name and the amount sit above the bar.',
    'above-fill': 'The percent rides over the end of the fill.',
    'half': 'Halfway through.',
    'thin': 'Slim, for rows and cards.',
    'thick': 'Tall, for a headline read.',
    'neutral': 'An amount with no good or bad side.',
    'warning': 'Close to the limit.',
    'over-limit': 'More than the limit, and it says by how much.',
    'positive': 'Done, and that is good news.',
    'one-percent': 'A little done still shows.',
    'unknown-label': 'A name, while the amount is unknown.',
  },
  parts: const <SpecimenPart>[
    (id: 'label', label: 'Label'),
    (id: 'value-text', label: 'Value text'),
    (id: 'tip', label: 'Tip'),
    (id: 'track', label: 'Track'),
    (id: 'fill', label: 'Fill'),
    (id: 'band', label: 'Band'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'height', label: 'Height', part: 'track'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: _room,
    child: switch (args.variant) {
      'half' => const AuraProgressBar(value: 0.5, determinateSemanticLabel: 'Uploading photos'),
      'thin' => const AuraProgressBar(
        value: 0.33,
        size: AuraProgressBarSize.thin,
        label: 'Vacation',
        valueText: '40 of 120 hrs',
      ),
      'thick' => const AuraProgressBar(
        value: 0.33,
        size: AuraProgressBarSize.thick,
        label: 'Vacation',
        valueText: '40 of 120 hrs',
      ),
      'neutral' => const AuraProgressBar(
        value: 0.4,
        tone: AuraProgressTone.neutral,
        label: 'Storage',
        valueText: '4 of 10 GB',
      ),
      'warning' => const AuraProgressBar(
        value: 0.88,
        tone: AuraProgressTone.warning,
        label: 'Vacation',
        valueText: 'Close to the limit',
      ),
      'over-limit' => const AuraProgressBar(
        value: 1,
        overflowValue: 1.1,
        tone: AuraProgressTone.negative,
        label: 'Personal time',
        valueText: '18 of 16 hrs, 2 hrs over',
      ),
      'positive' => const AuraProgressBar(
        value: 1,
        tone: AuraProgressTone.positive,
        label: 'Goal',
        valueText: 'Complete',
      ),
      'above-fill' => const AuraProgressBar(
        value: 0.62,
        label: 'Uploading',
        labelPosition: AuraProgressLabelPosition.aboveFill,
      ),
      'one-percent' => const AuraProgressBar(value: 0.01, label: 'Sick days'),
      'unknown-label' => const AuraProgressBar(label: 'Syncing your hours', semanticLabel: 'Syncing'),
      _ => const AuraProgressBar(value: 0.33, label: 'Vacation', valueText: '40 of 120 hrs'),
    },
  ),
);
