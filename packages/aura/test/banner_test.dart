import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants() => <Widget>[
  const AuraBanner(title: 'New terms from March 1', message: 'Read what changes before you continue.'),
  const AuraBanner(
    tone: AuraBannerTone.success,
    title: 'Payments are back',
    message: 'Everything is running as usual.',
  ),
  const AuraBanner(
    tone: AuraBannerTone.warning,
    title: 'Planned work tonight',
    message: 'Some pages may be slow between 10 and 11.',
  ),
  const AuraBanner(
    tone: AuraBannerTone.danger,
    title: 'Payment failed',
    message: 'Your card was declined.',
    onDismiss: noop,
  ),
  const AuraBanner(
    tone: AuraBannerTone.neutral,
    title: 'Viewing as Maria Lopez',
    message: 'Changes you make are saved to her account.',
  ),
  const AuraBanner(
    title: 'You are offline',
    message: 'Changes are saved on this device for now.',
    actionLabel: 'Switch back',
    onAction: noop,
  ),
  const AuraBanner(
    tone: AuraBannerTone.danger,
    level: AuraBannerLevel.high,
    icon: AuraIconName.alert,
    title: 'Earthquake reported nearby',
    updated: 'Updated 2 min ago',
    message: 'Are you safe? Follow local guidance and check in with your manager.',
    actionLabel: 'Check in',
    onAction: noop,
    onDismiss: noop,
  ),
  const AuraBanner.sheetBody(
    tone: AuraBannerTone.danger,
    message: 'The request could not be loaded. Try again later.',
    onDismiss: noop,
    dismissSemanticLabel: 'Dismiss',
  ),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget banner, {
  double width = 420,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  AuraDensity density = auraDefaultDensity,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    SizedBox(width: width, child: banner),
    textScale: textScale,
    direction: direction,
    density: density,
  );
  await tester.pumpAndSettle();
  return parts;
}

void main() {
  // The entrance has run before the sheet is drawn.
  for (final Brightness brightness in Brightness.values) {
    testWidgets('banner golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        await pumpAura(
          tester,
          SizedBox(
            width: 440,
            child: sheet(<List<Widget>>[
              for (final Widget b in _variants()) <Widget>[SizedBox(width: 400, child: b)],
            ], gap: 16),
          ),
          brightness: brightness,
          size: const Size(480, 920),
        );
        await tester.pumpAndSettle();
        await expectGolden('banner', brightness);
      });
    });
  }

  for (final AuraDensity density in AuraDensity.values) {
    testWidgets('dimensions, ${density.name}', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraBanner(
          title: 'Payment failed',
          message: 'Your card was declined.',
          actionLabel: 'Fix it',
          onAction: noop,
          onDismiss: noop,
        ),
        density: density,
      );
      final Rect box = parts['container'], icon = parts['leading-icon'], column = parts['text-column'];
      expect(box.width, 420);
      expect(icon.size, const Size.square(22));
      expect(icon.left - box.left, 14, reason: 'start padding');
      expect(icon.top - box.top, 14, reason: 'top padding');
      expect(column.left - icon.right, 10, reason: 'icon to text');
      expect(parts['message'].top - parts['title'].bottom, 2);
      expect(parts['action-link'].top - parts['message'].bottom, 4);
      expect(parts['action-link'].height, greaterThanOrEqualTo(24));
      expect(box.bottom - parts['action-link'].bottom, 14, reason: 'bottom padding');
      final Rect dismiss = parts['dismiss-button'];
      expect(dismiss.size, const Size.square(48));
      expect(dismiss.top - box.top, 8, reason: 'shifted up by 6');
      expect(box.right - dismiss.right, 4);
      expect(dismiss.left - column.right, 4, reason: 'text to dismiss');
    });
  }

  testWidgets('without a dismiss the end padding is 14', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraBanner(title: 'Offline', message: 'Saved here.'),
    );
    expect(parts['container'].right - parts['text-column'].right, 14);
    expect(parts.rectOf('dismiss-button'), isNull);
  });

  testWidgets('a lone message is the headline and an empty title draws nothing', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraBanner(title: '', message: 'You are offline.'),
    );
    expect(parts.rectOf('title'), isNull);
    expect(parts['message'].height, 20, reason: 'labelSmall line height');
  });

  testWidgets('right to left: the icon and the dismiss swap sides', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraBanner(title: 'Offline', message: 'Saved here.', onDismiss: noop),
      direction: TextDirection.rtl,
    );
    final Rect box = parts['container'];
    expect(box.right - parts['leading-icon'].right, 14);
    expect(parts['dismiss-button'].left - box.left, 4);
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraBanner(
        title: 'Earthquake reported nearby',
        updated: 'Updated 2 min ago',
        message: 'Are you safe? Follow local guidance and check in with your manager.',
        actionLabel: 'Check in',
        onAction: noop,
        onDismiss: noop,
      ),
      width: 320,
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    final Rect box = parts['container'];
    expect(box.contains(parts['action-link'].bottomLeft - const Offset(0, 1)), isTrue);
    expect(parts['title'].bottom, lessThanOrEqualTo(parts['updated'].top));
    expect(parts['updated'].bottom, lessThanOrEqualTo(parts['message'].top));
  });

  testWidgets('one live label joins title, updated and message', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(
      tester,
      const AuraBanner(
        title: 'Payment failed',
        updated: 'Updated 2 min ago',
        message: 'Card declined.',
        onDismiss: noop,
      ),
    );
    expect(
      tester.getSemantics(find.bySemanticsLabel('Payment failed. Updated 2 min ago. Card declined.')),
      matchesSemantics(label: 'Payment failed. Updated 2 min ago. Card declined.', isLiveRegion: true),
    );
    expect(find.bySemanticsLabel('Dismiss'), findsOneWidget);
    handle.dispose();
  });

  test('a dismissible sheet body needs its label', () {
    expect(() => AuraBanner.sheetBody(message: 'Failed.', onDismiss: noop), throwsAssertionError);
  });
}
