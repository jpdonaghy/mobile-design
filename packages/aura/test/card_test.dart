import 'package:flutter/semantics.dart';

import 'support/aura_tester.dart';

Widget _media(BuildContext context) =>
    SizedBox(height: 120, child: ColoredBox(color: context.aura.colors.brand.soft));

Widget _body(String title) => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.start,
  children: <Widget>[Text(title), const Text('8:00 to 16:30, front desk')],
);

Widget _sized(Widget c) => SizedBox(width: 280, child: c);

/// The specimen's variants, in its order.
List<Widget> _variants() => <Widget>[
  _sized(AuraCard(child: _body('Plain'))),
  _sized(
    Builder(
      builder: (BuildContext c) => AuraCard(media: _media(c), child: _body('With media')),
    ),
  ),
  _sized(AuraCard(semanticLabel: 'Open', onTap: noop, child: _body('Tappable'))),
  _sized(
    Builder(
      builder: (BuildContext c) =>
          AuraCard(media: _media(c), semanticLabel: 'Open', onTap: noop, child: _body('Tappable media')),
    ),
  ),
  _sized(AuraCard(semanticLabel: 'Open', onLongPress: noop, child: _body('Long press'))),
  _sized(AuraCard(elevation: AuraCardElevation.level0, child: _body('Flat'))),
  _sized(AuraCard(elevation: AuraCardElevation.level2, child: _body('Raised'))),
  _sized(AuraCard(elevation: AuraCardElevation.level3, child: _body('Floating'))),
];

void main() {
  goldens('card', () {
    Widget held(Widget c) => AuraShownState(pressed: true, child: c);
    final List<Widget> v = _variants();
    return sheet(<List<Widget>>[
      v.sublist(0, 4),
      v.sublist(4),
      <Widget>[held(v[2]), held(v[3])],
    ]);
  }, size: const Size(1280, 760));

  group('dimensions, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('${density.name}: body padding, chevron and gap', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(
          tester,
          _sized(AuraCard(semanticLabel: 'Open', onTap: noop, child: const Text('Shift'))),
          density: density,
        );
        final Rect surface = parts.rectOf('surface')!, body = parts.rectOf('body')!;
        final Rect chevron = parts.rectOf('chevron')!;
        expect(surface.width, 280);
        expect(body, surface);
        expect(surface.right - chevron.right, spacing.padCard, reason: 'end padding');
        expect(chevron.size, const Size.square(22));
        expect(chevron.center.dy, surface.center.dy);
        final Rect text = tester.getRect(find.text('Shift'));
        expect(text.left - surface.left, spacing.padCard, reason: 'start padding');
        expect(surface.height, text.height + 2 * spacing.padCard);
      });
    }
  });

  testWidgets('a static or long-press card has no chevron', (WidgetTester tester) async {
    for (final Widget card in <Widget>[
      _sized(const AuraCard(child: Text('Shift'))),
      _sized(AuraCard(semanticLabel: 'Open', onLongPress: noop, child: const Text('Shift'))),
    ]) {
      final AuraPartRegistry parts = await pumpAuraParts(tester, card);
      expect(parts.rectOf('chevron'), isNull);
    }
  });

  testWidgets('the gap from child to chevron is 12', (WidgetTester tester) async {
    await pumpAura(
      tester,
      _sized(
        AuraCard(
          semanticLabel: 'Open',
          onTap: noop,
          child: const SizedBox(key: Key('child'), height: 10),
        ),
      ),
    );
    final Rect chevron = tester.getRect(find.byType(AuraIcon));
    final Rect child = tester.getRect(find.byKey(const Key('child')));
    expect(chevron.left - child.right, 12);
  });

  testWidgets('media is full width and the body follows it', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _sized(
        Builder(
          builder: (BuildContext c) => AuraCard(media: _media(c), child: const Text('Shift')),
        ),
      ),
    );
    final Rect surface = parts.rectOf('surface')!,
        media = parts.rectOf('media')!,
        body = parts.rectOf('body')!;
    expect(media.left, surface.left);
    expect(media.width, surface.width);
    expect(media.height, 120);
    expect(body.top, media.bottom);
    expect(body.bottom, surface.bottom);
  });

  testWidgets('corner radius is radius.lg', (WidgetTester tester) async {
    for (final AuraRadiusScale scale in AuraRadiusScale.values) {
      await pumpAura(tester, _sized(const AuraCard(child: Text('Shift'))), radius: scale);
      final DecoratedBox box = tester
          .widgetList<DecoratedBox>(find.byType(DecoratedBox))
          .firstWhere((DecoratedBox b) => (b.decoration as BoxDecoration).boxShadow != null);
      final BorderRadius r = (box.decoration as BoxDecoration).borderRadius! as BorderRadius;
      expect(r.topLeft.x, AuraRadii.of(scale).lg);
    }
  });

  testWidgets('elevation replaces only the shadow', (WidgetTester tester) async {
    await pumpAura(
      tester,
      _sized(const AuraCard(elevation: AuraCardElevation.level3, child: Text('Shift'))),
      card: AuraCardStyle.flat,
    );
    final AuraThemeData theme = AuraThemeData.compose(brightness: Brightness.light, card: AuraCardStyle.flat);
    final BoxDecoration d = tester
        .widgetList<DecoratedBox>(find.byType(DecoratedBox))
        .map((DecoratedBox b) => b.decoration)
        .whereType<BoxDecoration>()
        .firstWhere((BoxDecoration b) => (b.boxShadow ?? const <BoxShadow>[]).isNotEmpty);
    expect(d.boxShadow, theme.shadows.level3);
    expect(d.color, theme.card.background);
  });

  testWidgets('fillBody hands slack height to the body', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      SizedBox(
        width: 280,
        height: 300,
        child: Builder(
          builder: (BuildContext c) => AuraCard(
            media: _media(c),
            fillBody: true,
            semanticLabel: 'Open',
            onTap: noop,
            child: const Text('Shift'),
          ),
        ),
      ),
    );
    final Rect surface = parts.rectOf('surface')!, body = parts.rectOf('body')!;
    expect(surface.height, 300);
    expect(body.bottom, surface.bottom);
    expect(body.height, 180);
    expect(parts.rectOf('chevron')!.center.dy, body.center.dy);
  });

  testWidgets('long text wraps and the card grows, at 200% text and right to left', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _sized(
        AuraCard(
          semanticLabel: 'Open',
          onTap: noop,
          child: const Text('A very long title for a record that keeps going and going'),
        ),
      ),
      textScale: 2,
      direction: TextDirection.rtl,
    );
    final Rect surface = parts.rectOf('surface')!, chevron = parts.rectOf('chevron')!;
    expect(surface.height, greaterThan(100));
    expect(
      chevron.left - surface.left,
      AuraSpacing.of(auraDefaultDensity).padCard,
      reason: 'the chevron is at the end',
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('an interactive card is one button named by its label', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    int taps = 0;
    await pumpAura(
      tester,
      _sized(AuraCard(semanticLabel: 'Open pay statement', onTap: () => taps++, child: const Text('Pay'))),
    );
    final SemanticsNode node = tester.getSemantics(find.bySemanticsLabel('Open pay statement'));
    expect(node.getSemanticsData().flagsCollection.isButton, isTrue);
    expect(find.bySemanticsLabel('Pay'), findsNothing, reason: 'descendants are excluded');
    await tester.tap(find.text('Pay'));
    await tester.pump(const Duration(milliseconds: 100));
    expect(taps, 1);
    handle.dispose();
  });

  testWidgets('a focused card rings the whole card, painted outside its clip', (WidgetTester tester) async {
    showKeyboardFocus();
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _sized(AuraCard(semanticLabel: 'Open', onTap: noop, child: _body('Tappable'))),
    );
    final List<FocusNode> stops = FocusScope.of(tester.element(find.byType(AuraCard))).traversalDescendants
        .where((FocusNode node) => node.canRequestFocus && !node.skipTraversal)
        .toList();
    expect(stops, hasLength(1));
    AuraFocusRing ring() => tester.widget(find.byType(AuraFocusRing));
    expect(ring().visible, isFalse);
    stops.single.requestFocus();
    await tester.pump();
    await tester.pump();
    expect(ring().visible, isTrue);
    expect(tester.getRect(find.byType(AuraFocusRing)), parts['surface']);
    expect(parts['focus-ring'], parts['surface']);
    expect(find.ancestor(of: find.byType(AuraFocusRing), matching: find.byType(ClipRRect)), findsNothing);
  });

  testWidgets('a static card adds no button', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAura(tester, _sized(const AuraCard(child: Text('Pay'))));
    expect(find.bySemanticsLabel('Pay'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('the tap beat is skipped under reduced motion', (WidgetTester tester) async {
    int taps = 0;
    await pumpAura(
      tester,
      _sized(AuraCard(semanticLabel: 'Open', onTap: () => taps++, child: const Text('Pay'))),
      reduceMotion: true,
    );
    await tester.tap(find.text('Pay'));
    expect(taps, 1);
  });
}
