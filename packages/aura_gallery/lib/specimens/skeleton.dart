import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The placeholder as a line of text, a block, a round avatar and a still block. The shimmer is
/// the default; `data-state` of `still` holds it flat.
final Specimen specimen = Specimen(
  id: 'skeleton',
  variants: const <String>['line', 'block', 'avatar', 'still', 'card'],
  captions: const <String, String>{
    'line': 'Stands in for a line of text.',
    'block': 'Stands in for a picture or a card.',
    'avatar': 'Stands in for a round photo.',
    'still': 'A flat placeholder that does not move.',
    'card': 'A group of blocks that stands in for a small card.',
  },
  states: const <SpecimenState>[(id: 'still', label: 'Still')],
  parts: const <SpecimenPart>[(id: 'container', label: 'Container')],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'container'),
    const SpecimenMeasure.width(id: 'width', label: 'Width', part: 'container'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.sm,
      token: 'radius.sm',
      // A line is too short for the full radius; it draws half its height.
      variants: const <String>['block', 'still'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final bool animated = args.state != 'still' && args.variant != 'still';
    return switch (args.variant) {
      'block' => AuraSkeleton(width: 280, height: 56, animated: animated),
      'avatar' => AuraSkeleton(
        width: 48,
        height: 48,
        radius: const BorderRadius.all(Radius.circular(24)),
        animated: animated,
      ),
      'card' => AuraSkeletonGroup(
        semanticLabel: 'Loading pay statement',
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            AuraSkeleton(
              width: 48,
              height: 48,
              radius: const BorderRadius.all(Radius.circular(24)),
              animated: animated,
            ),
            const SizedBox(width: 12),
            Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                AuraSkeleton(width: 160, height: 16, textScaled: true, animated: animated),
                const SizedBox(height: 8),
                AuraSkeleton(width: 112, height: 16, textScaled: true, animated: animated),
              ],
            ),
          ],
        ),
      ),
      'still' => const AuraSkeleton(width: 280, height: 56, animated: false),
      _ => AuraSkeleton(width: 200, height: 16, animated: animated),
    };
  },
);
