import 'package:aura/src/components/action_row/artwork.dart' show ActionRowScene;
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/services.dart' show LogicalKeyboardKey;

import 'support/aura_tester.dart';

const double _width = 400;

/// The specimen's variants, in its order, at rest, working or failed.
List<Widget> _variants({bool busy = false, bool error = false}) {
  final String? failed = error ? 'That did not go through. Check your connection.' : null;
  return <Widget>[
    AuraActionRow(
      kicker: 'Recommended',
      title: 'Raise your savings by 1%',
      sub: failed ?? 'About 40 more set aside each month.',
      subLoading: busy,
      cta: error ? 'Try again' : 'Review',
      onPressed: noop,
    ),
    AuraActionRow(
      kicker: 'Done',
      title: 'Savings raised to 6%',
      sub: failed ?? 'Starts with your next pay.',
      subLoading: busy,
      cta: error ? 'Try again' : 'Undo',
      tone: AuraActionRowTone.settled,
      actionStyle: AuraActionRowActionStyle.text,
      onPressed: noop,
    ),
    AuraActionRow(
      kicker: 'Time off',
      title: 'Plan your summer break',
      sub: failed ?? 'You have 12 days left this year.',
      cta: busy ? 'Sending' : (error ? 'Try again' : 'Request'),
      icon: AuraIconName.calendar,
      art: AuraActionRowArt.calendar,
      variant: AuraActionRowVariant.card,
      busy: busy,
      error: error,
      onPressed: noop,
    ),
    AuraActionRow(
      kicker: 'Receipts',
      title: 'Add a receipt',
      sub: failed ?? 'Snap a photo or pick a file.',
      cta: busy ? 'Adding' : (error ? 'Try again' : 'Add'),
      art: AuraActionRowArt.document,
      variant: AuraActionRowVariant.compact,
      busy: busy,
      error: error,
      onPressed: noop,
    ),
    AuraActionRow.value(
      kicker: 'Period total',
      kickerDetail: 'Aug 10 – 23',
      value: '38:00',
      sub: failed ?? 'Approved · You · today',
      subLoading: busy,
      cta: error ? 'Try again' : 'Unapprove',
      tone: AuraActionRowTone.settled,
      actionStyle: AuraActionRowActionStyle.text,
      detailSemanticLabel: 'Period total, 38 hours, view details',
      onOpen: noop,
      onPressed: noop,
    ),
    AuraActionRow.value(
      kicker: 'Expenses',
      kickerDetail: 'This month',
      value: r'$248.60',
      sub: failed ?? 'Three receipts are ready to send.',
      cta: busy ? 'Sending' : (error ? 'Try again' : 'Send'),
      art: AuraActionRowArt.expense,
      variant: AuraActionRowVariant.card,
      detailSemanticLabel: r'Expenses this month, $248.60, view details',
      busy: busy,
      error: error,
      onOpen: noop,
      onPressed: noop,
    ),
    AuraActionRow.value(
      kicker: 'Period total',
      kickerDetail: 'Oct 27 – Nov 9',
      value: '79:00',
      sub: 'Closed',
      subLoading: busy,
      tone: AuraActionRowTone.neutral,
      variant: AuraActionRowVariant.card,
      condensed: true,
      detailSemanticLabel: 'Period total, 79 hours, view details',
      onOpen: noop,
    ),
    AuraActionRow(
      kicker: 'Suggestions',
      title: 'Nothing to review',
      sub: 'We will let you know when something comes up.',
      subLoading: busy,
      cta: null,
      tone: AuraActionRowTone.neutral,
    ),
  ];
}

/// The other scenes, settled, and the icon disc, on cards: every drawing the art slot makes.
List<Widget> _art() => <Widget>[
  for (final AuraActionRowArt art in AuraActionRowArt.values)
    AuraActionRow(
      title: art.name,
      cta: null,
      art: art,
      variant: AuraActionRowVariant.compact,
    ),
  const AuraActionRow(
    title: 'Approved',
    cta: null,
    tone: AuraActionRowTone.settled,
    variant: AuraActionRowVariant.compact,
  ),
  const AuraActionRow(title: 'No art', cta: null, variant: AuraActionRowVariant.compact),
];

Widget _sized(Widget row, {double width = _width}) => SizedBox(width: width, child: row);

/// Pumps [row] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget row, {
  double width = _width,
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = const Size(800, 600),
}) async {
  return pumpAuraParts(
    tester,
    _sized(row, width: width),
    density: density,
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

const AuraActionRow _proposition = AuraActionRow(
  kicker: 'Recommended',
  title: 'Raise your savings by 1%',
  sub: 'About 40 more set aside each month.',
  cta: 'Review',
  onPressed: noop,
);

const AuraActionRow _card = AuraActionRow(
  kicker: 'Time off',
  title: 'Plan your summer break',
  sub: 'You have 12 days left this year.',
  cta: 'Request',
  art: AuraActionRowArt.calendar,
  variant: AuraActionRowVariant.card,
  onPressed: noop,
);

const AuraActionRow _compact = AuraActionRow(
  title: 'Add a receipt',
  sub: 'Snap a photo or pick a file.',
  cta: 'Add',
  art: AuraActionRowArt.document,
  variant: AuraActionRowVariant.compact,
  onPressed: noop,
);

void main() {
  goldens('action-row', () {
    Widget focused(Widget row) => AuraShownState(focused: true, child: row);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget row in _variants()) focused(row)],
      _variants(busy: true),
      _variants(error: true),
    ];
    // One row per variant: at rest, focused, working, failed. Then every drawing of the art slot.
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++)
        <Widget>[for (final List<Widget> c in columns) _sized(c[v])],
      <Widget>[for (final Widget row in _art()) _sized(row, width: 200)],
    ]);
  }, size: const Size(1720, 1480));

  group('strip', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('padding, disc, gaps and action, ${density.name}', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(tester, _proposition, density: density);
        final Rect surface = parts['surface'], disc = parts['leading-icon-disc'], content = parts['content-column'];
        final Rect action = parts['action-slot'];
        expect(surface.width, _width);
        expect(disc.left - surface.left, spacing.padScreen, reason: 'start padding');
        expect(surface.right - action.right, spacing.padScreen, reason: 'end padding');
        expect(disc.size, const Size.square(40));
        expect(parts['icon'].size, const Size.square(20));
        expect(content.left - disc.right, 20, reason: 'disc to content');
        expect(action.left - content.right, 8, reason: 'action slot start padding');
        // Kicker 20 + 4 + title 24 + 4 + support 20 is the tallest piece: 12 above and below.
        expect(content.top - surface.top, 12);
        expect(surface.bottom - content.bottom, 12);
        expect(parts['title'].top - parts['kicker'].bottom, 4);
        expect(parts['support'].top - parts['title'].bottom, 4);
        expect(disc.center.dy, surface.center.dy, reason: 'vertically centred');
        // The solid action is a md button: controlH tall, in a 48 tap area.
        expect(action.height, spacing.controlH < 48 ? 48 : spacing.controlH);
      });
    }

    testWidgets('a condensed card takes padCard, radius.lg and the value as its trailing button', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraActionRow.value(
          kicker: 'Period total',
          value: '79:00',
          sub: 'Closed',
          variant: AuraActionRowVariant.card,
          condensed: true,
          detailSemanticLabel: 'Period total, 79 hours, view details',
          onOpen: noop,
        ),
        density: AuraDensity.compact,
      );
      final Rect surface = parts['surface'], slot = parts['action-slot'];
      expect(parts['leading-icon-disc'].left - surface.left, 14);
      expect(slot.left - parts['content-column'].right, 8);
      expect(slot.height, greaterThanOrEqualTo(48), reason: 'a 48 target');
      expect(parts['value'].right, lessThan(parts['chevron'].left));
      expect(parts['chevron'].left - parts['value'].right, 8);
      expect(parts['chevron'].size, const Size.square(20));
    });

    testWidgets('a value block is at least controlH tall', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraActionRow.value(
          kicker: 'Balance',
          value: '12',
          detailSemanticLabel: 'Balance, 12 days, view details',
          onOpen: noop,
        ),
        density: AuraDensity.spacious,
      );
      expect(parts['content-column'].height, greaterThanOrEqualTo(52));
    });

    testWidgets('right to left: the disc at the right, the action at the left', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _proposition, direction: TextDirection.rtl);
      final Rect surface = parts['surface'];
      expect(surface.right - parts['leading-icon-disc'].right, 20);
      expect(parts['action-slot'].left - surface.left, 20);
      expect(parts['leading-icon-disc'].left - parts['content-column'].right, 20);
    });
  });

  group('card', () {
    testWidgets('wide: inset 18, lane 92, header and body rhythm', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _card);
      final Rect surface = parts['surface'], art = parts['artwork'], lane = parts['action-lane'];
      expect(art.size, const Size.square(40));
      expect(art.left - surface.left, 18);
      expect(art.top - surface.top, 20);
      expect(parts['kicker'].left - art.right, 10);
      expect(parts['title'].top - art.bottom, 12);
      expect(parts['support'].top - parts['title'].bottom, 6);
      expect(surface.bottom - parts['support'].bottom, 22);
      expect(lane.width, 92);
      expect(lane.right, surface.right);
      expect((lane.top, lane.bottom), (surface.top, surface.bottom), reason: 'the lane is full height');
      expect(parts['face'].right, lane.left);
      expect(parts['lane-glyph'].size, const Size.square(24));
      expect(parts['lane-label'].top - parts['lane-glyph'].bottom, 14);
      expect(parts['lane-glyph'].center.dx, closeTo(lane.center.dx + 0.5, 0.01), reason: 'centred right of the seam');
    });

    testWidgets('narrow at 340: inset 14 and lane 80; at 341 wide again', (WidgetTester tester) async {
      AuraPartRegistry parts = await _pump(tester, _card, width: 340);
      expect(parts['artwork'].left - parts['surface'].left, 14);
      expect(parts['action-lane'].width, 80);
      parts = await _pump(tester, _card, width: 341);
      expect(parts['artwork'].left - parts['surface'].left, 18);
      expect(parts['action-lane'].width, 92);
    });

    testWidgets('compact: one row, 16 above and below, art gap 12, lane gap 8', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _compact);
      final Rect surface = parts['surface'], art = parts['artwork'];
      expect(art.left - surface.left, 18);
      expect(parts['title'].left - art.right, 12);
      expect(parts['title'].top - surface.top, 16);
      expect(surface.bottom - parts['support'].bottom, 16);
      expect(art.center.dy, closeTo(parts['face'].center.dy, 0.01));
      expect(parts['lane-label'].top - parts['lane-glyph'].bottom, 8);
      expect(parts['lane-glyph'].top - parts['action-lane'].top, greaterThanOrEqualTo(12));
      expect(parts.rectOf('kicker'), isNull, reason: 'compact draws no kicker');
    });

    testWidgets('at 200% text the lane is a footer, at least 64 tall', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _card, textScale: 2, size: const Size(800, 900));
      final Rect surface = parts['surface'], lane = parts['action-lane'];
      expect(lane.width, surface.width);
      expect(lane.top, parts['face'].bottom);
      expect(lane.bottom, surface.bottom);
      expect(lane.height, greaterThanOrEqualTo(64));
      expect(parts['lane-glyph'].left - parts['lane-label'].right, 14, reason: 'label, gap, glyph');
      expect(tester.takeException(), isNull);
    });

    testWidgets('right to left: the lane at the left, its seam at its right', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _card, direction: TextDirection.rtl);
      final Rect surface = parts['surface'];
      expect(parts['action-lane'].left, surface.left);
      expect(surface.right - parts['artwork'].right, 18);
    });

    testWidgets('a value: a 44 tall button with the value and its chevron', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraActionRow.value(
          kicker: 'Expenses',
          value: r'$248.60',
          detailSemanticLabel: 'Expenses, view details',
          variant: AuraActionRowVariant.card,
          onOpen: noop,
        ),
      );
      expect(parts['press-layer'].height, 44);
      expect(parts['chevron'].left - parts['value'].right, 8);
      expect(parts.rectOf('action-lane'), isNull, reason: 'no cta, no lane');
      expect(parts['face'].width, parts['surface'].width);
    });
  });

  group('logic', () {
    testWidgets('the footer rule: the widest word against the lane with 12, then 4', (WidgetTester tester) async {
      await pumpAura(tester, const SizedBox.shrink());
      double wordWidth(String word) {
        final TextPainter p = TextPainter(
          text: TextSpan(text: word, style: AuraThemeData.compose().typography.label),
          textDirection: TextDirection.ltr,
        )..layout();
        final double w = p.width;
        p.dispose();
        return w;
      }

      for (final String cta in <String>['Go', 'Approve', 'Unapprove', 'Resubmission', 'Reconciliation']) {
        final double word = wordWidth(cta);
        final bool footer = word > 92 - 2 * 4 - 1;
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraActionRow(title: 'Timecard', cta: cta, variant: AuraActionRowVariant.card, onPressed: noop),
        );
        expect(parts['action-lane'].width, footer ? _width : 92, reason: '"$cta" is $word wide');
        if (!footer) {
          expect(tester.renderObject<RenderParagraph>(find.text(cta)).didExceedMaxLines, isFalse);
          expect(parts['lane-label'].width, lessThanOrEqualTo(92 - 1 - (word > 92 - 24 - 1 ? 8 : 24)));
        }
      }
    });

    testWidgets('the art slot: error, then busy, then settled, then art, then the icon', (
      WidgetTester tester,
    ) async {
      Future<void> expectScene(Object shown, {bool busy = false, bool error = false, bool settled = false, bool art = true}) async {
        await pumpAura(
          tester,
          _sized(
            AuraActionRow(
              title: 'Timecard',
              icon: AuraIconName.chart,
              art: art ? AuraActionRowArt.clock : null,
              tone: settled ? AuraActionRowTone.settled : AuraActionRowTone.brand,
              variant: AuraActionRowVariant.card,
              busy: busy,
              error: error,
              onPressed: noop,
            ),
          ),
        );
        expect(find.byKey(ValueKey<Object>(shown)), findsOneWidget, reason: '$shown');
      }

      await expectScene(ActionRowScene.error, busy: true, error: true, settled: true);
      await expectScene(ActionRowScene.working, busy: true, settled: true);
      await expectScene(ActionRowScene.check, settled: true);
      await expectScene(ActionRowScene.clock);
      await expectScene(AuraIconName.chart, art: false);
    });

    testWidgets('the strip draws no busy, error or art', (WidgetTester tester) async {
      await pumpAura(
        tester,
        _sized(const AuraActionRow(title: 'Timecard', art: AuraActionRowArt.clock, busy: true, error: true, onPressed: noop)),
      );
      expect(find.byKey(const ValueKey<Object>(ActionRowScene.error)), findsNothing);
      expect(find.byType(AuraButton), findsOneWidget, reason: 'the action stays');
    });

    testWidgets('the glyph by tone and content', (WidgetTester tester) async {
      Future<AuraIconName> glyph(AuraActionRow row) async {
        await pumpAura(tester, _sized(row));
        // Past the previous glyph's cross-fade; then the disc's glyph comes first in the row.
        await tester.pumpAndSettle();
        return tester.widget<AuraIcon>(find.byType(AuraIcon).first).name;
      }

      AuraActionRow value(AuraActionRowTone tone, {AuraIconName? icon}) => AuraActionRow.value(
        kicker: 'Total',
        value: '1',
        tone: tone,
        icon: icon,
        detailSemanticLabel: 'Total',
        onOpen: noop,
      );
      expect(await glyph(const AuraActionRow(title: 'A', cta: null)), AuraIconName.spark);
      expect(await glyph(value(AuraActionRowTone.brand)), AuraIconName.doc);
      expect(await glyph(value(AuraActionRowTone.neutral)), AuraIconName.calendar);
      expect(await glyph(const AuraActionRow(title: 'A', cta: null, tone: AuraActionRowTone.neutral)), AuraIconName.spark);
      expect(
        await glyph(const AuraActionRow(title: 'A', cta: null, icon: AuraIconName.bank, tone: AuraActionRowTone.settled)),
        AuraIconName.check,
        reason: 'settled always draws the check',
      );
      expect(await glyph(const AuraActionRow(title: 'A', cta: null, icon: AuraIconName.bank)), AuraIconName.bank);
    });

    testWidgets('no cta or no callback: no action, never a disabled one', (WidgetTester tester) async {
      for (final AuraActionRow row in <AuraActionRow>[
        const AuraActionRow(title: 'Timecard', cta: null, onPressed: noop),
        const AuraActionRow(title: 'Timecard'),
        const AuraActionRow(title: 'Timecard', cta: null, variant: AuraActionRowVariant.card, onPressed: noop),
        const AuraActionRow(title: 'Timecard', variant: AuraActionRowVariant.card),
      ]) {
        final AuraPartRegistry parts = await _pump(tester, row);
        expect(parts.rectOf('action-slot'), isNull);
        expect(parts.rectOf('action-lane'), isNull);
      }
      // Busy keeps the lane even without a callback.
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraActionRow(title: 'Timecard', cta: 'Sending', variant: AuraActionRowVariant.card, busy: true),
      );
      expect(parts.rectOf('action-lane'), isNotNull);
    });

    testWidgets('a busy lane ignores taps and keys; an idle one takes both', (WidgetTester tester) async {
      int taps = 0;
      Widget row({required bool busy}) => _sized(
        AuraActionRow(
          title: 'Timecard',
          cta: 'Approve',
          variant: AuraActionRowVariant.card,
          busy: busy,
          onPressed: () => taps++,
        ),
      );
      await pumpAura(tester, row(busy: true));
      await tester.tap(find.text('Approve'));
      expect(taps, 0);
      await pumpAura(tester, row(busy: false));
      await tester.tap(find.text('Approve'));
      expect(taps, 1);
      Focus.of(tester.element(find.text('Approve'))).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      expect(taps, 2);
    });

    testWidgets('semantics: a strip text row', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(
        tester,
        _sized(
          const AuraActionRow(
            kicker: '  ',
            title: 'Raise your savings by 1%',
            sub: 'About 40 more set aside each month.',
            subMaxLines: 1,
            cta: 'Review',
            onPressed: noop,
          ),
        ),
      );
      expect(find.bySemanticsLabel('Raise your savings by 1%, About 40 more set aside each month.'), findsOneWidget);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Review, Raise your savings by 1%')),
        matchesSemantics(label: 'Review, Raise your savings by 1%', isButton: true, hasEnabledState: true, isEnabled: true, hasTapAction: true),
      );
      handle.dispose();
    });

    testWidgets('semantics: a strip value row, plain and condensed', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(
        tester,
        _sized(
          AuraActionRow.value(
            kicker: 'Period total',
            value: '38:00',
            sub: 'Approved',
            cta: 'Unapprove',
            actionStyle: AuraActionRowActionStyle.text,
            detailSemanticLabel: 'Period total, 38 hours, view details',
            onOpen: noop,
            onPressed: noop,
          ),
        ),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Period total, 38 hours, view details')),
        matchesSemantics(
          label: 'Period total, 38 hours, view details',
          isButton: true,
          hasEnabledState: true,
          isEnabled: true,
          hasTapAction: true,
          isFocusable: true,
          hasFocusAction: true,
        ),
      );
      expect(find.bySemanticsLabel('Unapprove, Period total'), findsOneWidget);

      await pumpAura(
        tester,
        _sized(
          AuraActionRow.value(
            kicker: 'Period total',
            value: '38:00',
            sub: 'Closed',
            condensed: true,
            detailSemanticLabel: 'Period total, 38 hours, view details',
            onOpen: noop,
          ),
        ),
      );
      // Past the slot's cross-fade from the old action.
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Period total, Closed'), findsOneWidget);
      expect(find.bySemanticsLabel('Period total, 38 hours, view details'), findsOneWidget);
      handle.dispose();
    });

    testWidgets('semantics: a ribbon reads as one, live while busy; the busy lane is disabled', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(
        tester,
        _sized(
          const AuraActionRow(
            kicker: 'Timecard',
            title: 'Approve your hours',
            sub: 'Due Friday',
            cta: 'Approving',
            variant: AuraActionRowVariant.compact,
            busy: true,
            onPressed: noop,
          ),
        ),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Timecard, Approve your hours, Due Friday')),
        matchesSemantics(label: 'Timecard, Approve your hours, Due Friday', isLiveRegion: true),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Approving, Approve your hours')),
        matchesSemantics(label: 'Approving, Approve your hours', isButton: true, hasEnabledState: true, isEnabled: false),
      );
      handle.dispose();
    });

    test('a value row is never compact, and a condensed one takes no cta', () {
      expect(
        () => AuraActionRow.value(
          kicker: 'Total',
          value: '1',
          detailSemanticLabel: 'Total',
          onOpen: noop,
          variant: AuraActionRowVariant.compact,
        ),
        throwsAssertionError,
      );
      expect(
        () => AuraActionRow.value(
          kicker: 'Total',
          value: '1',
          detailSemanticLabel: 'Total',
          onOpen: noop,
          cta: 'Open',
          condensed: true,
        ),
        throwsAssertionError,
      );
    });
  });

  testWidgets('at 200% text nothing overflows', (WidgetTester tester) async {
    for (final double width in <double>[400, 320]) {
      for (final Widget row in _variants()) {
        await pumpAura(tester, _sized(row, width: width), textScale: 2, size: const Size(800, 1000));
        expect(tester.takeException(), isNull);
      }
    }
  });
}
