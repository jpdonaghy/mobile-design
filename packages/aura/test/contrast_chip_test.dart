import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
const List<String> _variants = <String>['action', 'working', 'on-break', 'idle'];

/// A chip as the specimen draws it: the chip's fill, a leading glyph or status dot, and a label
/// in the chip's ink.
Widget _chip(String variant) => Builder(
  builder: (BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraContrastChip chip = auraContrastChip(aura);
    final (Color? dot, String label) = switch (variant) {
      'working' => (chip.positive, 'Working 2:14:05'),
      'on-break' => (chip.warning, 'On break 0:12:40'),
      'idle' => (chip.muted, 'Clocked out'),
      _ => (null, 'Clock in'),
    };
    final double lead = aura.spacing.s6;
    return DecoratedBox(
      decoration: BoxDecoration(color: chip.fill, borderRadius: BorderRadius.circular(aura.radii.pill)),
      child: Padding(
        padding: EdgeInsetsDirectional.all(aura.spacing.s4),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          spacing: aura.spacing.s2,
          children: <Widget>[
            if (dot == null)
              AuraIcon(name: AuraIconName.clock, size: lead, color: chip.ink)
            else
              SizedBox.square(
                dimension: lead,
                child: Center(
                  child: DecoratedBox(
                    decoration: BoxDecoration(color: dot, shape: BoxShape.circle),
                    child: SizedBox.square(dimension: aura.spacing.s3),
                  ),
                ),
              ),
            Text(label, style: aura.typography.tabular(aura.typography.label(color: chip.ink))),
          ],
        ),
      ),
    );
  },
);

/// Every variant in [palette], at the sheet's brightness, on that palette's own page.
Widget _palette(AuraPalette palette) => Builder(
  builder: (BuildContext context) {
    final AuraThemeData theme = AuraThemeData.compose(brightness: context.aura.brightness, palette: palette);
    return AuraTheme(
      data: theme,
      child: ColoredBox(
        color: theme.colors.surfaces.paper,
        child: Padding(
          padding: EdgeInsets.all(theme.spacing.s4),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            spacing: theme.spacing.s6,
            children: <Widget>[for (final String v in _variants) _chip(v)],
          ),
        ),
      ),
    );
  },
);

void main() {
  goldens(
    'contrast_chip',
    () => sheet(<List<Widget>>[
      <Widget>[_palette(AuraPalette.cool)],
      <Widget>[_palette(AuraPalette.black)],
    ]),
    size: const Size(860, 280),
  );

  // contrast-chip.md, Resolved values: fill, ink, positive, warning, muted.
  const Map<(AuraPalette, Brightness), List<int>> resolved = <(AuraPalette, Brightness), List<int>>{
    (AuraPalette.cool, Brightness.light): <int>[0xFF121524, 0xFFFFFFFF, 0xFF8BD5AD, 0xFFFFC17B, 0xFFDCDFE9],
    (AuraPalette.cool, Brightness.dark): <int>[0xFFF0F2F6, 0xFF13151D, 0xFF026035, 0xFF772900, 0xFF26293D],
    (AuraPalette.black, Brightness.light): <int>[0xFF000000, 0xFFFFFFFF, 0xFF8BD5AD, 0xFFFFC17B, 0xFFE5E5E5],
    (AuraPalette.black, Brightness.dark): <int>[0xFFFFFFFF, 0xFF121212, 0xFF026035, 0xFF772900, 0xFF262626],
  };
  for (final MapEntry<(AuraPalette, Brightness), List<int>> row in resolved.entries) {
    final (AuraPalette palette, Brightness brightness) = row.key;
    test('${palette.name} ${brightness.name}: the values the spec resolves', () {
      final AuraContrastChip chip = auraContrastChip(
        AuraThemeData.compose(palette: palette, brightness: brightness),
      );
      expect(
        <Color>[chip.fill, chip.ink, chip.positive, chip.warning, chip.muted],
        <Color>[for (final int argb in row.value) Color(argb)],
      );
    });
  }

  // contrast-chip.md, Contract: on every axis, fill and ink are the theme's own; the status
  // colours are the same palette's at the opposite brightness.
  test('the contract holds on every axis', () {
    for (final AuraPalette palette in AuraPalette.values) {
      for (final Brightness brightness in Brightness.values) {
        for (final AuraDensity density in AuraDensity.values) {
          for (final AuraRadiusScale radius in AuraRadiusScale.values) {
            for (final AuraCardStyle card in AuraCardStyle.values) {
              AuraThemeData at(Brightness b) => AuraThemeData.compose(
                brightness: b,
                palette: palette,
                density: density,
                radius: radius,
                card: card,
              );
              final AuraThemeData theme = at(brightness);
              final bool light = brightness == Brightness.light;
              final AuraColors opposite = at(light ? Brightness.dark : Brightness.light).colors;
              final AuraContrastChip chip = auraContrastChip(theme);
              final String where =
                  '${palette.name} ${brightness.name} ${density.name} ${radius.name} ${card.name}';
              expect(
                chip.fill,
                light ? theme.colors.surfaces.inverse : theme.colors.ink.primary,
                reason: where,
              );
              expect(
                chip.ink,
                light ? theme.colors.ink.onInverse : theme.colors.surfaces.paper,
                reason: where,
              );
              expect(chip.positive, opposite.positive.color, reason: where);
              expect(chip.warning, opposite.warning.color, reason: where);
              expect(chip.muted, opposite.ink.secondary, reason: where);
            }
          }
        }
      }
    }
  });
}
