import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The card at rest, with media, as one tap target, as a long-press target and at three shadow
/// depths. `hovered` and `pressed` are held by the gallery and show on the tappable forms.
final Specimen specimen = Specimen(
  id: 'card',
  variants: const <String>[
    'plain',
    'with-media',
    'tappable',
    'tappable-media',
    'long-press',
    'flat',
    'raised',
    'floating',
  ],
  captions: const <String, String>{
    'plain': 'A shell for one record.',
    'with-media': 'A picture runs edge to edge above the text.',
    'tappable': 'The whole card opens the record.',
    'tappable-media': 'A picture and a tap target together.',
    'long-press': 'A press and hold, with no arrow.',
    'flat': 'No shadow, only the edge.',
    'raised': 'A deeper shadow for this card alone.',
    'floating': 'The deepest shadow.',
  },
  parts: const <SpecimenPart>[
    (id: 'surface', label: 'Surface'),
    (id: 'clip', label: 'Clip'),
    (id: 'media', label: 'Media'),
    (id: 'body', label: 'Body'),
    (id: 'chevron', label: 'Chevron'),
    (id: 'press-layer', label: 'Press layer'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'padding',
      label: 'Padding',
      part: 'chevron',
      within: 'surface',
      edge: MeasureEdge.end,
      token: 'spacing.padCard',
      variants: <String>['tappable', 'tappable-media'],
    ),
    const SpecimenMeasure.width(id: 'chevron-size', label: 'Arrow', part: 'chevron'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
  ],
  states: const <SpecimenState>[(id: 'hovered', label: 'Hover'), (id: 'pressed', label: 'Pressed')],
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: 320, child: _card(context, args.variant)),
);

Widget _card(BuildContext context, String variant) {
  const String label = 'Open the Tuesday morning shift';
  return switch (variant) {
    'with-media' => AuraCard(media: _media(context), child: _text(context)),
    'tappable' => AuraCard(semanticLabel: label, onTap: noop, child: _text(context)),
    'tappable-media' => AuraCard(
      media: _media(context),
      semanticLabel: label,
      onTap: noop,
      child: _text(context),
    ),
    'long-press' => AuraCard(semanticLabel: label, onLongPress: noop, child: _text(context)),
    'flat' => AuraCard(elevation: AuraCardElevation.level0, child: _text(context)),
    'raised' => AuraCard(elevation: AuraCardElevation.level2, child: _text(context)),
    'floating' => AuraCard(elevation: AuraCardElevation.level3, child: _text(context)),
    _ => AuraCard(child: _text(context)),
  };
}

Widget _text(BuildContext context) {
  final AuraThemeData aura = context.aura;
  return Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: aura.spacing.s1,
    children: <Widget>[
      Text('Tuesday morning shift', style: aura.typography.label(color: aura.colors.ink.primary)),
      Text('8:00 to 16:30, front desk', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
    ],
  );
}

Widget _media(BuildContext context) {
  final AuraThemeData aura = context.aura;
  return ColoredBox(
    color: aura.colors.brand.soft,
    child: SizedBox(
      height: 120,
      child: Center(
        child: AuraIcon(name: AuraIconName.calendar, size: 48, color: aura.colors.brand.primary),
      ),
    ),
  );
}
