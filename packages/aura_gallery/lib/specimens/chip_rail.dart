import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

const List<AuraChipRailItem> _prompts = <AuraChipRailItem>[
  AuraChipRailItem(label: 'Why is my pay lower?', icon: AuraIconName.spark),
  AuraChipRailItem(label: 'Set up direct deposit', icon: AuraIconName.spark),
  AuraChipRailItem(label: 'Show last month', icon: AuraIconName.spark),
  AuraChipRailItem(label: 'Download my statement', icon: AuraIconName.spark),
];

/// The rail with its label, without one, in the brand tint, and as plain text.
final Specimen specimen = Specimen(
  id: 'chip-rail',
  variants: const <String>['with-kicker', 'no-kicker', 'prompt', 'display-only'],
  captions: const <String, String>{
    'with-kicker': 'A label above the prompts.',
    'no-kicker': 'The prompts on their own.',
    'prompt': 'For suggested questions.',
    'display-only': 'Without a tap handler the chips only show.',
  },
  states: const <SpecimenState>[],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'outer-padding', label: 'Outer padding'),
    (id: 'kicker', label: 'Kicker'),
    (id: 'chips', label: 'Chips'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'kicker',
      within: 'outer-padding',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Label to chips',
      from: 'kicker',
      to: 'chips',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: AuraChipRail(
      kicker: args.variant == 'no-kicker' ? null : 'Try asking',
      items: _prompts,
      variant: args.variant == 'prompt' ? AuraChipVariant.prompt : AuraChipVariant.defaultStyle,
      onTap: args.variant == 'display-only' ? null : (AuraChipRailItem item) {},
    ),
  ),
);
