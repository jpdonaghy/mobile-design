// The theme's rules (theming.md), plus a few values straight from the spec tables so a parser
// regression in tools/tokens.mjs is caught.
import 'package:aura/src/theme/theme.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

typedef P = AuraPalette;
typedef D = AuraDensity;
typedef R = AuraRadiusScale;
const light = Brightness.light, dark = Brightness.dark;

AuraThemeData compose({
  Brightness b = light,
  P p = P.cool,
  D d = D.comfortable,
  R r = R.soft,
  AuraCardStyle? c,
}) => AuraThemeData.compose(brightness: b, palette: p, density: d, radius: r, card: c ?? AuraCardStyle.soft);

void main() {
  test('axes are independent', () {
    final base = compose();
    for (final t in [compose(p: P.black), compose(b: dark), compose(p: P.black, b: dark)]) {
      expect([t.spacing, t.radii], [base.spacing, base.radii]);
    }
    for (final t in [compose(d: D.compact), compose(r: R.pill), compose(c: AuraCardStyle.flat)]) {
      expect(t.colors, base.colors);
    }
    expect(compose(d: D.spacious).radii, base.radii);
    expect(compose(r: R.sharp).spacing, base.spacing);
    // Material changes no token value, and is still another theme.
    final glass = AuraThemeData.compose(material: AuraMaterial.glass);
    expect([glass.colors, glass.spacing, glass.radii], [base.colors, base.spacing, base.radii]);
    expect(glass, isNot(base));
  });

  test('unknown palette ids resolve to cool', () {
    expect(AuraThemeData.paletteFromId('black'), P.black);
    expect(AuraThemeData.paletteFromId('sepia'), P.cool);
    expect(AuraThemeData.paletteFromId(null), P.cool);
  });

  test('equal inputs give equal themes', () {
    AuraThemeData make([List<String>? fallback]) =>
        AuraThemeData.compose(palette: P.black, fontFamily: 'X', fontFamilyFallback: fallback);
    expect(make(['Y']), make(['Y']));
    expect(make(['Y']).hashCode, make(['Y']).hashCode);
    expect(make(['Y']), isNot(make()));
  });

  test('lerp snaps colours and ids at the halfway point and interpolates numerics', () {
    final a = compose(d: D.compact, r: R.sharp);
    final b = compose(p: P.black, b: dark, d: D.spacious, r: R.soft);
    final early = AuraThemeData.lerp(a, b, 0.49), late = AuraThemeData.lerp(a, b, 0.5);
    expect([early.colors, early.palette, early.density], [a.colors, P.cool, D.compact]);
    expect([late.colors, late.palette, late.density], [b.colors, P.black, D.spacious]);
    expect(late.spacing.padCard, (a.spacing.padCard + b.spacing.padCard) / 2);
    expect(late.radii.lg, (a.radii.lg + b.radii.lg) / 2);
    expect(early.spacing.s1, a.spacing.s1);
  });

  test('spot values from the spec tables', () {
    final primaries = [
      for (final p in P.values)
        for (final b in [light, dark]) compose(p: p, b: b).colors.brand.primary,
    ];
    expect(primaries, const [Color(0xFF26293D), Color(0xFFF0F2F6), Color(0xFF000000), Color(0xFFFFFFFF)]);
    expect(compose().colors.hairlines.grid, const Color(0x0F121524)); // `#121524` @ 5.88%
    expect([for (final d in D.values) compose(d: d).spacing.padCard], [14, 20, 24]);
    expect([for (final r in R.values) compose(r: r).radii.lg], [8, 20, 28]);
    expect(compose().typography.display.height, 44 / 40);
    expect(compose().typography.display.letterSpacing, closeTo(-0.8, 1e-9));
  });

  test('Cool light keeps primary text and keyboard focus one step darker than actions', () {
    final colors = compose().colors;
    const action = Color(0xFF26293D);
    const text = Color(0xFF121524);
    expect(colors.brand.primary, action);
    expect(colors.brand.press, const Color(0xFF393D50));
    expect(colors.selection.indicator, action);
    expect(colors.selection.onContainer, action);
    expect(colors.selection.outline, action);
    expect(colors.selection.onRange, action);
    expect(colors.selection.range, const Color(0x2E26293D));
    expect(colors.wayfinding.active, action);
    expect(colors.contrast.fill, action);
    expect(colors.ink.primary, text);
    expect(colors.wayfinding.focus, text);
    expect(colors.surfaces.inverse, text);
    expect(colors.surfaces.scrim, text);
  });

  test('the page dim: the scrim at 48% in light, 62% in dark, half of it under glass', () {
    for (final (Brightness b, double dim) in [(light, 0.48), (dark, 0.62)]) {
      final theme = compose(b: b);
      final scrim = theme.colors.surfaces.scrim;
      expect(theme.pageDim(), scrim.withValues(alpha: dim), reason: b.name);
      expect(theme.pageDim(glass: true), scrim.withValues(alpha: dim / 2), reason: b.name);
    }
  });

  test('the type family: unset is the bundled face, a supplied one wins', () {
    const bundled = 'packages/aura/Figtree';
    expect([compose().fontFamily, compose().typography.body.fontFamily], [bundled, bundled]);
    final host = AuraThemeData.compose(fontFamily: 'Host', fontFamilyFallback: ['F']).typography.label;
    expect(host.fontFamily, 'Host');
    expect(host.fontFamilyFallback, ['F']);
  });

  testWidgets('with no theme registered: the default composition, ambient brightness', (tester) async {
    tester.platformDispatcher.platformBrightnessTestValue = dark;
    addTearDown(tester.platformDispatcher.clearPlatformBrightnessTestValue);
    await tester.pumpWidget(const SizedBox());
    expect(tester.element(find.byType(SizedBox)).aura, AuraThemeData.compose(brightness: dark));
  });
}
