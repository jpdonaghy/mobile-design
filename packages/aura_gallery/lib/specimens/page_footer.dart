import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The footer at phone width, holding one action or one step. It has no states of its own; the
/// button inside owns them.
final Specimen specimen = Specimen(
  id: 'page-footer',
  variants: const <String>['approve', 'next-step'],
  captions: const <String, String>{
    'approve': 'One action that stays in view.',
    'next-step': 'The next step of a flow.',
  },
  states: const <SpecimenState>[],
  // Back to front: the padding box lies on the surface, the child inside it.
  parts: const <SpecimenPart>[
    (id: 'foot-surface', label: 'Foot surface'),
    (id: 'safe-area-padding', label: 'Safe-area padding'),
    (id: 'child', label: 'Child'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'foot-surface'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'child',
      within: 'foot-surface',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Top padding',
      part: 'child',
      within: 'foot-surface',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'bottom-padding',
      label: 'Bottom padding',
      part: 'child',
      within: 'foot-surface',
      edge: MeasureEdge.bottom,
      token: 'spacing.s6 + spacing.s1',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 390,
    child: AuraPageFooter(
      child: args.variant == 'next-step'
          ? AuraButton(label: 'Continue', icon: AuraIconName.arrowRight, full: true, onPressed: () {})
          : AuraButton(label: 'Approve', full: true, onPressed: () {}),
    ),
  ),
);
