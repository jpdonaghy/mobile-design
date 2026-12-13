import 'support/aura_tester.dart';

List<Widget> _variants() => <Widget>[
  const AuraInlineAlert(message: 'Use the name on your card.'),
  const AuraInlineAlert(tone: AuraBannerTone.success, message: 'Email address confirmed.'),
  const AuraInlineAlert(tone: AuraBannerTone.warning, message: 'Changes take effect on Monday.'),
  const AuraInlineAlert(tone: AuraBannerTone.danger, message: 'Enter a number from 1 to 40.'),
  const AuraInlineAlert(tone: AuraBannerTone.neutral, message: 'Only you can see this.'),
  const AuraInlineAlert(
    tone: AuraBannerTone.warning,
    message: "2 timecards couldn't load.",
    actionLabel: 'Retry',
    onAction: noop,
  ),
  const AuraInlineAlert(
    tone: AuraBannerTone.danger,
    message: "The list couldn't load. Check your connection.",
    actionLabel: 'Try again',
    onAction: noop,
  ),
  const AuraInlineAlert(
    variant: AuraInlineAlertVariant.snapshot,
    tone: AuraBannerTone.warning,
    message: 'Time-off request pending',
  ),
];

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget alert, {
  double width = 320,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    SizedBox(width: width, child: alert),
    textScale: textScale,
    direction: direction,
  );
  await tester.pumpAndSettle();
  return parts;
}

void main() {
  goldens(
    'inline-alert',
    () => sheet(<List<Widget>>[
      for (final Widget a in _variants()) <Widget>[SizedBox(width: 320, child: a)],
    ], gap: 16),
    size: const Size(400, 480),
  );

  test('the inline rule', () {
    expect(AuraInlineAlert.linkFitsInline(messageWidth: 100, linkWidth: 30, available: 134, gap: 4), isTrue);
    expect(AuraInlineAlert.linkFitsInline(messageWidth: 100, linkWidth: 30, available: 133, gap: 4), isFalse);
    expect(AuraInlineAlert.iconInset(16, 18), 0);
    expect(AuraInlineAlert.textInset(16, 18), 1);
    expect(AuraInlineAlert.iconInset(24, 18), 3);
    expect(AuraInlineAlert.textInset(24, 18), 0);
  });

  testWidgets('field and snapshot dimensions', (WidgetTester tester) async {
    var parts = await _pump(tester, const AuraInlineAlert(message: 'Use the name.'));
    expect(parts['icon'].size, const Size.square(18));
    expect(parts['message'].left - parts['icon'].right, 8);
    expect(parts['message'].top - parts['icon'].top, 1);
    parts = await _pump(
      tester,
      const AuraInlineAlert(variant: AuraInlineAlertVariant.snapshot, message: 'Pending.'),
    );
    expect(parts['icon'].size, const Size.square(17));
    expect(parts['message'].left - parts['icon'].right, 6);
    expect(parts['message'].top - parts['icon'].top, 0.5);
  });

  testWidgets('a short link sits inline, a long message pushes it below', (WidgetTester tester) async {
    var parts = await _pump(
      tester,
      const AuraInlineAlert(message: 'Could not load.', actionLabel: 'Retry', onAction: noop),
    );
    expect(parts['link'].left - parts['message'].right, 4);
    expect(parts['link'].height, greaterThanOrEqualTo(24));
    expect((parts['link'].center.dy - parts['message'].center.dy).abs(), lessThan(1));
    parts = await _pump(
      tester,
      const AuraInlineAlert(
        message: 'The list could not load because the connection dropped.',
        actionLabel: 'Try again',
        onAction: noop,
      ),
    );
    expect(parts['link'].top, greaterThanOrEqualTo(parts['message'].bottom));
    expect(parts['link'].left, parts['message'].left);
  });

  testWidgets('right to left puts the icon at the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraInlineAlert(message: 'Saved.'),
      direction: TextDirection.rtl,
    );
    expect(parts['icon'].left, greaterThan(parts['message'].left));
  });

  testWidgets('at 200% text nothing overlaps', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraInlineAlert(message: 'Enter a number from 1 to 40.', actionLabel: 'Retry', onAction: noop),
      width: 240,
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    expect(parts['link'].top, greaterThanOrEqualTo(parts['message'].bottom));
  });

  testWidgets('the message is one polite live region', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await _pump(tester, const AuraInlineAlert(message: 'Enter a number.'));
    expect(
      tester.getSemantics(find.bySemanticsLabel('Enter a number.')),
      matchesSemantics(label: 'Enter a number.', isLiveRegion: true),
    );
    handle.dispose();
  });

  test('brand is not allowed', () {
    expect(() => AuraInlineAlert(tone: AuraBannerTone.brand, message: 'x'), throwsAssertionError);
  });
}
