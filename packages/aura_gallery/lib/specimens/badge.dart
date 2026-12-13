import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The badge as a soft pill, solid, outlined, dot only, with an icon, live, as a count and as a
/// reaction count. `data-state` has none: a badge is inert.
final Specimen specimen = Specimen(
  id: 'badge',
  variants: const <String>[
    'soft',
    'solid',
    'outline',
    'dot-only',
    'with-icon',
    'live',
    'count',
    'impressions',
  ],
  captions: const <String, String>{
    'soft': 'A quiet label for a status.',
    'solid': 'The strongest look. Use one per row.',
    'outline': 'A status with an edge and no fill.',
    'dot-only': 'A status where there is no room for words.',
    'with-icon': 'An icon helps tell the status at a glance.',
    'live': 'The dot pulses while something is happening now.',
    'count': 'A number that stops at 9+.',
    'impressions': 'How many people liked a post.',
  },
  // Back to front: the container holds the rest.
  parts: const <SpecimenPart>[
    (id: 'container', label: 'Pill'),
    (id: 'dot', label: 'Dot'),
    (id: 'icon', label: 'Icon'),
    (id: 'label', label: 'Label'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'container'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'container',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'icon',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'dot-gap',
      label: 'Dot gap',
      from: 'dot',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.badgeGap',
    ),
    const SpecimenMeasure.width(id: 'dot-size', label: 'Dot', part: 'dot'),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'icon'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.pill,
      token: 'radius.pill',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => switch (args.variant) {
    'solid' => const AuraBadge(label: 'Overdue', tone: AuraBadgeTone.danger, variant: AuraBadgeVariant.solid),
    'outline' => const AuraBadge(
      label: 'Review',
      tone: AuraBadgeTone.info,
      variant: AuraBadgeVariant.outline,
    ),
    'dot-only' => const AuraBadge(
      label: '',
      semanticLabel: 'Online',
      tone: AuraBadgeTone.success,
      variant: AuraBadgeVariant.dot,
      size: AuraBadgeSize.xs,
    ),
    'with-icon' => const AuraBadge(
      label: 'Paid',
      tone: AuraBadgeTone.success,
      icon: AuraIconName.check,
      size: AuraBadgeSize.md,
    ),
    'live' => const AuraBadge(
      label: 'Live',
      tone: AuraBadgeTone.danger,
      dot: true,
      pulse: true,
      size: AuraBadgeSize.md,
    ),
    'count' => const AuraBadge.count(count: 12, tone: AuraBadgeTone.brand, variant: AuraBadgeVariant.solid),
    'impressions' => const AuraBadge.impressions(
      count: 1234,
      mine: true,
      semanticLabel: '1,234 hearts, including yours',
      size: AuraBadgeSize.md,
    ),
    _ => const AuraBadge(label: 'Success', tone: AuraBadgeTone.success),
  },
);
