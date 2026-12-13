import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// One figure as a tile, with a status line, as a button, empty, flat and centred. The gallery
/// holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'stat',
  variants: const <String>['tile', 'with-sub', 'tappable', 'empty', 'flat', 'divider', 'centered'],
  captions: const <String, String>{
    'tile': 'A labelled figure in a tinted tile.',
    'with-sub': 'A short comparison under the figure.',
    'tappable': 'The whole tile opens something.',
    'empty': 'A dash where there is no figure yet.',
    'flat': 'No tile, for a row of figures.',
    'divider': 'A thin line at the start.',
    'centered': 'Everything on the centre line.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front: the press layer's wash lies over the container and the content.
  parts: const <SpecimenPart>[
    (id: 'container', label: 'Container'),
    (id: 'label', label: 'Label'),
    (id: 'value', label: 'Value'),
    (id: 'sub', label: 'Sub line'),
    (id: 'chevron', label: 'Chevron'),
    (id: 'press-layer', label: 'Press layer'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'container',
      edge: MeasureEdge.start,
      token: 'spacing.s3',
      variants: <String>['tile', 'with-sub', 'tappable', 'empty'],
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Top padding',
      part: 'label',
      within: 'container',
      edge: MeasureEdge.top,
      variants: <String>['tile', 'with-sub', 'tappable', 'empty'],
    ),
    const SpecimenMeasure.gap(
      id: 'label-gap',
      label: 'Label to value',
      from: 'label',
      to: 'value',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'sub-gap',
      label: 'Value to sub',
      from: 'value',
      to: 'sub',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'chevron-size', label: 'Chevron', part: 'chevron'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
      variants: const <String>['tile', 'with-sub', 'tappable', 'empty'],
    ),
  ],
  // A stat takes its width from its grid cell, so the specimen gives it one.
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: 176, child: _stat(context, args.variant)),
);

Widget _stat(BuildContext context, String variant) {
  final Color gain = context.aura.colors.positive.color;
  return switch (variant) {
    'with-sub' => AuraStat(label: 'Gross', value: r'$5,210', sub: '+11.7% vs last', tint: gain),
    'tappable' => AuraStat(label: 'Orders', value: '1,284', sub: '38 new today', onTap: () {}),
    'empty' => const AuraStat(label: 'Refunds'),
    'flat' => const AuraStat(label: 'Visits', value: '18,402', variant: AuraStatVariant.flat),
    'divider' => const AuraStat(
      label: 'Visits',
      value: '18,402',
      variant: AuraStatVariant.flat,
      divider: true,
    ),
    'centered' => const AuraStat(
      label: 'Returning',
      value: '42%',
      sub: 'of all buyers',
      variant: AuraStatVariant.flat,
      alignment: AuraStatAlignment.center,
    ),
    _ => const AuraStat(label: 'Customers', value: '3,906'),
  };
}
