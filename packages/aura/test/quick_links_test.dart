import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

AuraQuickLink _link(
  String label,
  AuraIconName icon, {
  int count = 0,
  AuraQuickLinkCountTone tone = AuraQuickLinkCountTone.neutral,
  bool unread = false,
  bool iconOnly = false,
  String? spoken,
  VoidCallback onTap = noop,
}) => AuraQuickLink(
  label: label,
  icon: icon,
  onTap: onTap,
  count: count,
  countTone: tone,
  unread: unread,
  iconOnly: iconOnly,
  semanticLabel: spoken,
);

AuraQuickLink _documents() => _link('Documents', AuraIconName.doc, count: 3, spoken: 'Documents, 3 new');

AuraQuickLink _tax() =>
    _link('Tax withholding', AuraIconName.tax, unread: true, spoken: 'Tax withholding, updated');

/// The specimen's variants, in its order.
List<Widget> _variants() => <Widget>[
  _link('Direct deposit', AuraIconName.bank),
  _documents(),
  _link(
    'Timecards',
    AuraIconName.scheduleClock,
    count: 2,
    tone: AuraQuickLinkCountTone.warning,
    spoken: 'Timecards, 2 to review',
  ),
  _link(
    'Missing times',
    AuraIconName.punchClock,
    count: 12,
    tone: AuraQuickLinkCountTone.danger,
    spoken: 'Missing times, 12 to fix',
  ),
  _link('Messages', AuraIconName.bell, count: 128, spoken: 'Messages, 128 new'),
  _tax(),
  _link('Search', AuraIconName.search, iconOnly: true),
  _link('Retirement and savings plans', AuraIconName.wallet),
];

Widget _rail() => SizedBox(
  width: 390,
  child: AuraQuickLinks(
    semanticLabel: 'Pay shortcuts',
    links: <AuraQuickLink>[
      _documents(),
      _link('Direct deposit', AuraIconName.bank),
      _tax(),
      _link('Earnings report', AuraIconName.chart),
    ],
  ),
);

void main() {
  goldens(
    'quick-links',
    () => sheet(<List<Widget>>[
      _variants(),
      <Widget>[_rail()],
    ]),
    size: const Size(1000, 440),
  );

  group('measures', () {
    for (final TextDirection dir in TextDirection.values) {
      final bool ltr = dir == TextDirection.ltr;
      // Distance from the edge at the logical start, and at the logical end.
      double fromStart(Rect outer, Rect inner) => ltr ? inner.left - outer.left : outer.right - inner.right;
      double fromEnd(Rect outer, Rect inner) => ltr ? outer.right - inner.right : inner.left - outer.left;

      testWidgets('a link with a count, $dir', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(tester, _documents(), direction: dir);
        final Rect target = parts['touch-target-padding'], pill = parts['pill'];
        final Rect icon = parts['icon'], label = parts['label'], count = parts['count'];
        expect(target.height, 48);
        expect(pill.height, 44);
        expect(pill.center, target.center);
        expect(fromStart(pill, icon), 17);
        expect(fromEnd(pill, count), 17);
        expect(icon.size, const Size.square(20));
        expect(ltr ? label.left - icon.right : icon.left - label.right, 8);
        expect(ltr ? count.left - label.right : label.left - count.right, 8);
        expect(count.height, 24);
        expect(count.width, greaterThanOrEqualTo(24));
        final Rect digits = tester.getRect(find.text('3'));
        expect(fromStart(count, digits), greaterThanOrEqualTo(8));
        expect(count.center.dx, closeTo(digits.center.dx, 0.5));
        expect(target.width, pill.width);
      });

      testWidgets('the unread dot, $dir', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(tester, _tax(), direction: dir);
        final Rect icon = parts['icon'], dot = parts['unread-dot'], pill = parts['pill'];
        expect(dot.size, const Size.square(8));
        expect(icon.top - dot.top, 2);
        // Its end edge is 3 past the icon's: 15 from the icon's start.
        expect(fromEnd(icon, dot), -3);
        expect(fromStart(icon, dot), 15);
        expect(fromStart(pill, icon), 17);
      });

      testWidgets('a plain link ends 17 from the far edge, $dir', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(
          tester,
          _link('Direct deposit', AuraIconName.bank),
          direction: dir,
        );
        expect(fromEnd(parts['pill'], parts['label']), 17);
        expect(parts.rectOf('count'), isNull);
      });

      testWidgets('the rail, $dir', (WidgetTester tester) async {
        final AuraPartRegistry parts = await pumpAuraParts(tester, _rail(), direction: dir);
        final Rect rail = parts['rail'];
        expect(rail.height, 64);
        final List<Rect> targets = tester.widgetList(find.byType(AuraQuickLink)).map((Widget w) {
          return tester.getRect(find.byWidget(w));
        }).toList();
        expect(fromStart(rail, targets.first), 20);
        expect(targets.first.top - rail.top, 4);
        expect(rail.bottom - targets.first.bottom, 12);
        for (int i = 1; i < targets.length && i < 3; i++) {
          final double gap = ltr
              ? targets[i].left - targets[i - 1].right
              : targets[i - 1].left - targets[i].right;
          expect(gap, 8);
        }
      });
    }

    testWidgets('an icon-only link is 54 wide', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _link('Search', AuraIconName.search, iconOnly: true),
      );
      expect(parts['pill'].width, 54);
      expect(parts.rectOf('label'), isNull);
    });

    testWidgets('a count of zero leaves no gap; above 99 reads 99+', (WidgetTester tester) async {
      final AuraPartRegistry plain = await pumpAuraParts(tester, _link('Documents', AuraIconName.doc));
      final double plainWidth = plain['pill'].width;
      expect(plain.rectOf('count'), isNull);
      await pumpAuraParts(
        tester,
        _link('Messages', AuraIconName.bell, count: 128, spoken: 'Messages, 128 new'),
      );
      expect(find.text('99+'), findsOneWidget);
      expect(plainWidth, greaterThan(0));
    });

    testWidgets('a long label stays on one line and makes a long pill', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        _link('Retirement and savings plans', AuraIconName.wallet),
      );
      expect(parts['label'].height, 16);
      expect(parts['pill'].width, greaterThan(200));
    });

    testWidgets('at 200% the pill grows taller, stays one line, and nothing overflows', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await pumpAuraParts(tester, _documents(), textScale: 2);
      expect(tester.takeException(), isNull);
      expect(parts['pill'].height, greaterThan(44));
      expect(parts['label'].height, 32);
      expect(parts['count'].height, 40);
    });
  });

  group('logic', () {
    test('countLabel', () {
      expect(AuraQuickLink.countLabel(0), isNull);
      expect(AuraQuickLink.countLabel(1), '1');
      expect(AuraQuickLink.countLabel(99), '99');
      expect(AuraQuickLink.countLabel(100), '99+');
    });

    test('ordered is a stable partition on a count above zero', () {
      final AuraQuickLink a = _link('A', AuraIconName.doc);
      final AuraQuickLink b = _link('B', AuraIconName.doc, count: 1, spoken: 'B, 1');
      final AuraQuickLink c = _link('C', AuraIconName.doc);
      final AuraQuickLink d = _link('D', AuraIconName.doc, count: 5, spoken: 'D, 5');
      expect(AuraQuickLinks.ordered(<AuraQuickLink>[a, b, c, d]), <AuraQuickLink>[b, d, a, c]);
      final AuraQuickLink bBack = _link('B', AuraIconName.doc);
      expect(AuraQuickLinks.ordered(<AuraQuickLink>[a, bBack, c, d]), <AuraQuickLink>[d, a, bBack, c]);
    });

    testWidgets('the rail draws the counted link first', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        AuraQuickLinks(
          semanticLabel: 'Shortcuts',
          links: <AuraQuickLink>[
            _link('Schedule', AuraIconName.calendar),
            _link('Missing times', AuraIconName.punchClock, count: 2, spoken: 'Missing times, 2'),
          ],
        ),
      );
      expect(parts, isNotNull);
      expect(
        tester.getTopLeft(find.text('Missing times')).dx,
        lessThan(tester.getTopLeft(find.text('Schedule')).dx),
      );
    });

    test('the asserts that fire in the constructor', () {
      expect(() => _link('A', AuraIconName.doc, count: -1, spoken: 'A'), throwsAssertionError);
      expect(() => _link('A', AuraIconName.doc, count: 2), throwsAssertionError);
      expect(() => _link('A', AuraIconName.doc, unread: true), throwsAssertionError);
    });

    testWidgets('the asserts that fire when built', (WidgetTester tester) async {
      await pumpAura(tester, _link('A', AuraIconName.doc, spoken: 'Other'));
      expect(tester.takeException(), isAssertionError);
      await pumpAura(tester, const AuraQuickLinks(semanticLabel: 'x', links: <AuraQuickLink>[]));
      expect(tester.takeException(), isAssertionError);
    });
  });

  group('behaviour', () {
    testWidgets('semantics: one list, each link one button named by the caller', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAuraParts(tester, _rail());
      expect(find.bySemanticsLabel('Pay shortcuts'), findsOneWidget);
      expect(find.bySemanticsLabel('Documents, 3 new'), findsOneWidget);
      expect(find.bySemanticsLabel('Direct deposit'), findsOneWidget);
      expect(find.bySemanticsLabel('Documents'), findsNothing);
      expect(find.bySemanticsLabel('3'), findsNothing);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Direct deposit')),
        matchesSemantics(
          label: 'Direct deposit',
          isButton: true,
          isEnabled: true,
          hasEnabledState: true,
          hasTapAction: true,
          isFocusable: true,
          hasFocusAction: true,
        ),
      );
      handle.dispose();
    });

    testWidgets('a tap calls onTap once; Enter and Space open it from focus', (WidgetTester tester) async {
      int taps = 0;
      await pumpAura(tester, _link('Documents', AuraIconName.doc, onTap: () => taps++));
      await tester.tap(find.text('Documents'));
      expect(taps, 1);
      Focus.of(tester.element(find.text('Documents'))).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      expect(taps, 3);
    });

    testWidgets('focus brings a cut link in with room for its ring, and leaves a seen one alone', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        SizedBox(
          width: 300,
          child: AuraQuickLinks(
            semanticLabel: 'Shortcuts',
            links: <AuraQuickLink>[
              _link('Documents', AuraIconName.doc),
              _link('Direct deposit', AuraIconName.bank),
              _link('Earnings report', AuraIconName.chart),
            ],
          ),
        ),
      );
      final double room = AuraThemeData.compose(brightness: Brightness.light).spacing.s1;
      final Rect rail = parts['rail'];
      Future<void> focus(String text) async {
        Focus.of(tester.element(find.text(text))).requestFocus();
        await tester.pumpAndSettle();
      }

      final Rect before = tester.getRect(find.text('Documents'));
      await focus('Documents');
      expect(tester.getRect(find.text('Documents')), before, reason: 'already in view: no scroll');

      await focus('Earnings report');
      final Rect pill = tester.getRect(find.byType(AuraQuickLink).last);
      expect(rail.right - pill.right, greaterThanOrEqualTo(room));
    });

    testWidgets('the dot pulses, and holds still under reduced motion', (WidgetTester tester) async {
      await pumpAuraParts(tester, _tax());
      expect(tester.hasRunningAnimations, isTrue);
      await pumpAuraParts(tester, _tax(), reduceMotion: true);
      expect(tester.hasRunningAnimations, isFalse);
    });
  });
}
