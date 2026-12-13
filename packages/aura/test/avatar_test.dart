import 'package:aura/src/components/avatar/avatar_hue.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/aura_tester.dart';

const List<double> _sizes = <double>[24, 32, 36, 40, 56, 80];

List<Widget> _variants() => <Widget>[
  const AuraAvatar(semanticLabel: 'Jess Moore'),
  const AuraAvatar(semanticLabel: 'Sam Brook', initials: 'SB', tone: AuraAvatarTone.brand),
  const AuraAvatar(semanticLabel: 'Eli Kent', initials: 'EK', tone: AuraAvatarTone.pos),
  const AuraAvatar(semanticLabel: 'Dana Ruiz', initials: 'DR', tone: AuraAvatarTone.warn),
];

void main() {
  goldens('avatar', () {
    const List<String> names = <String>['SB', 'CB', 'EK', 'JD', 'OK', 'AL', 'DR'];
    return sheet(<List<Widget>>[
      _variants(),
      <Widget>[for (final String n in names) AuraAvatar(semanticLabel: n, initials: n, size: 40)],
      <Widget>[for (final double s in _sizes) AuraAvatar(semanticLabel: 'JM', size: s)],
    ]);
  }, size: const Size(480, 300));

  group('hue picking', () {
    test('the spec\'s verification table', () {
      const Map<String, int> expected = <String, int>{
        'SB': 0, 'CB': 1, 'EK': 2, 'JD': 3, 'OK': 4, 'AL': 5, 'DR': 6, 'JM': 5,
      };
      expected.forEach((String k, int i) => expect(avatarHueIndex(k), i, reason: k));
    });

    test('case does not matter and long strings are cut to two', () {
      expect(avatarHueIndex('sb'), avatarHueIndex('SB'));
      expect(avatarHueIndex('SBX'), avatarHueIndex('SB'));
      expect(avatarKey('abc'), 'AB');
      expect(avatarKey('a'), 'A');
      expect(avatarKey(''), '');
    });

    test('the hash wraps to 32 bits', () {
      expect(avatarHueIndex('￿￿'), ((0xFFFF * 31 + 0xFFFF) & 0xFFFFFFFF) % 7);
    });
  });

  for (final double size in _sizes) {
    testWidgets('size $size: circle, initials at 36%', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, AuraAvatar(semanticLabel: 'Jess Moore', size: size));
      expect(parts.rectOf('circle')!.size, Size.square(size));
      expect(parts.rectOf('initials')!.center.dx, closeTo(parts.rectOf('circle')!.center.dx, 0.5));
      expect(parts.rectOf('initials')!.center.dy, closeTo(parts.rectOf('circle')!.center.dy, 1));
      final RenderParagraph text = tester.renderObject(find.text('JM'));
      expect(text.text.style!.fontSize, closeTo(size * 0.36, 1e-9));
    });
  }

  testWidgets('text scale does not change the initials', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraAvatar(semanticLabel: 'Jess Moore'),
      textScale: 2,
    );
    expect(parts.rectOf('circle')!.size, const Size.square(36));
    final RenderParagraph text = tester.renderObject(find.text('JM'));
    expect(text.textScaler, TextScaler.noScaling);
  });

  testWidgets('with a label: one node, initials not read', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, const AuraAvatar(semanticLabel: 'Jess Moore'));
    expect(find.bySemanticsLabel('Jess Moore'), findsOneWidget);
    expect(find.bySemanticsLabel('JM'), findsNothing);
    handle.dispose();
  });

  testWidgets('with a null label: hidden from semantics', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, const AuraAvatar(semanticLabel: null));
    expect(find.bySemanticsLabel('JM'), findsNothing);
    handle.dispose();
  });
}
