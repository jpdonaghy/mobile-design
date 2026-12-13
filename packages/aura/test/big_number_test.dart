import 'package:aura/src/components/big_number/money_format.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/aura_tester.dart';

const Locale _us = Locale('en', 'US'), _de = Locale('de', 'DE'), _fr = Locale('fr', 'FR');
const Locale _es = Locale('es', 'ES'), _nl = Locale('nl', 'NL');

/// A phone's content width.
const double _width = 342;

/// The spec's example: label, money, change with trend line, percent with its label, note.
AuraBigNumber _pay({bool hidden = false, num amount = 3737, bool tween = true}) => AuraBigNumber(
  kicker: 'Take-home pay',
  currencyValue: amount,
  currencyCode: 'USD',
  tween: tween,
  delta: r'$184.25 more than last pay',
  deltaPos: true,
  pct: 5.2,
  pctEyebrow: 'vs last pay',
  trail: 'May 12 deposit',
  obfuscated: hidden,
  obfuscatedSemanticLabel: 'Take-home pay, hidden',
);

/// The specimen's forms, and the few the spec draws apart that it does not show on their own.
List<Widget> _variants({required bool hidden}) => <Widget>[
  _pay(hidden: hidden),
  AuraBigNumber(
    kicker: 'Taxes this year',
    currencyValue: 8412.50,
    currencyCode: 'USD',
    metric: AuraBigNumberMetric.cost,
    delta: r'$312.40 more than last year',
    deltaPos: true,
    pct: 3.9,
    pctEyebrow: 'vs last year',
    trail: 'Through June 30',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  AuraBigNumber(
    kicker: 'Saved this month',
    currencyValue: 248.60,
    currencyCode: 'USD',
    currencyKind: AuraBigCurrencyKind.delta,
    trail: 'Since June 1',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  AuraBigNumber(
    kicker: 'Spent over budget',
    currencyValue: -126.40,
    currencyCode: 'USD',
    currencyKind: AuraBigCurrencyKind.delta,
    trail: 'Since June 1',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  AuraBigNumber(
    kicker: 'Savings balance',
    currencyValue: 12480,
    currencyCode: 'USD',
    delta: r'$548.20 more than last month',
    deltaPos: true,
    pct: 4.6,
    pctPlacement: AuraBigNumberPctPlacement.topRight,
    trail: 'Updated today',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  AuraBigNumber(
    currencyValue: -1284.10,
    currencyCode: 'USD',
    delta: r'$90.00 less than last week',
    deltaPos: false,
    pct: -6.6,
    pctPlacement: AuraBigNumberPctPlacement.topRight,
    trail: 'Card balance',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  AuraBigNumber(
    kicker: 'Savings rate',
    unit: AuraBigNumberUnit.percent,
    value: '18.5',
    delta: '2.1 points higher than May',
    deltaPos: true,
    trail: 'Share of pay put aside',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  AuraBigNumber(
    kicker: 'Steps today',
    unit: AuraBigNumberUnit.plain,
    value: '9,482',
    delta: 'About the same as yesterday',
    pct: 0.05,
    trail: 'Goal 10,000',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
  Localizations(
    locale: _de,
    delegates: const <LocalizationsDelegate<Object?>>[DefaultWidgetsLocalizations.delegate],
    child: AuraBigNumber(
      kicker: 'Nettolohn',
      currencyValue: 3737,
      currencyCode: 'EUR',
      delta: '184,25 € mehr als im Vormonat',
      deltaPos: true,
      pct: 5.2,
      pctEyebrow: 'zum Vormonat',
      trail: 'Gutschrift am 12. Mai',
      obfuscated: hidden,
      obfuscatedSemanticLabel: 'hidden',
    ),
  ),
  AuraBigNumber(
    kicker: 'Net worth',
    currencyValue: 86240.15,
    currencyCode: 'USD',
    size: 56,
    delta: r'$1,920.40 more than last quarter',
    deltaPos: true,
    deltaSparkline: false,
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'hidden',
  ),
];

/// Pumps [number] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget number, {
  double width = _width,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
  Brightness brightness = Brightness.light,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: width, child: number),
    textScale: textScale,
    direction: direction,
    reduceMotion: reduceMotion,
    brightness: brightness,
    size: const Size(640, 640),
  );
}

/// The colour [text]'s first letter is drawn in, as its spans resolve it.
Color _ink(WidgetTester tester, String text) {
  Color? walk(InlineSpan span, Color? inherited) {
    final Color? ink = span.style?.color ?? inherited;
    if (span is! TextSpan) return null;
    if ((span.text ?? '').isNotEmpty) return ink;
    for (final InlineSpan child in span.children ?? const <InlineSpan>[]) {
      final Color? found = walk(child, ink);
      if (found != null) return found;
    }
    return null;
  }

  return walk(tester.renderObject<RenderParagraph>(find.text(text)).text, null)!;
}

AuraColors get _light => AuraThemeData.compose().colors;

void main() {
  goldens('big_number', () {
    final List<Widget> rest = _variants(hidden: false), hidden = _variants(hidden: true);
    Widget box(Widget w) => SizedBox(width: _width, child: w);
    // Two forms a row, each at rest and hidden.
    return sheet(<List<Widget>>[
      for (int i = 0; i < rest.length; i += 2)
        <Widget>[
          for (int j = i; j < i + 2 && j < rest.length; j++) ...<Widget>[box(rest[j]), box(hidden[j])],
        ],
    ]);
  }, size: const Size(1488, 960));

  group('dimensions', () {
    testWidgets('label row, value, change line and note stack 8 apart', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _pay());
      expect(parts['hero-value'].top - parts['kicker-row'].bottom, 8);
      expect(parts['delta-line'].top - parts['hero-value'].bottom, 8);
      expect(parts['trail-line'].top - parts['delta-line'].bottom, 8);
      expect(parts['trail-line'].height, 20, reason: 'note 14/20');
    });

    testWidgets('money: figure 44 tall, symbol 4 down, cents 2 down, symbol 2 from the figure', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _pay());
      final Rect hero = parts['hero-value'], symbol = parts['symbol'], figure = parts['figure'];
      final Rect cents = parts['decimals'];
      expect(figure.height, 44, reason: 'heroFigure 40/44');
      expect(symbol.height, 24, reason: 'heroUnit 20/24');
      expect(cents.height, 24);
      expect(figure.top, hero.top);
      expect(symbol.top - hero.top, 4);
      expect(cents.top - hero.top, 2);
      expect(figure.left - symbol.right, 2);
      expect(cents.left, figure.right);
      expect(symbol.left, hero.left);
    });

    testWidgets('size scales figure, unit, drops and gap together', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraBigNumber(currencyValue: 3737, currencyCode: 'USD', size: 60),
      );
      final Rect hero = parts['hero-value'], symbol = parts['symbol'], figure = parts['figure'];
      expect(figure.height, closeTo(66, 0.01));
      expect(symbol.height, closeTo(36, 0.01));
      expect(symbol.top - hero.top, closeTo(6, 0.01));
      expect(parts['decimals'].top - hero.top, closeTo(3, 0.01));
      expect(figure.left - symbol.right, closeTo(3, 0.01));
    });

    testWidgets('a signed change: an 18 glyph, 7.2 down, 4 before the symbol', (WidgetTester tester) async {
      for (final double amount in <double>[248.60, -126.40]) {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraBigNumber(currencyValue: amount, currencyCode: 'USD', currencyKind: AuraBigCurrencyKind.delta),
        );
        final Rect sign = parts['sign'];
        expect(sign.size, const Size.square(18));
        expect(sign.top - parts['hero-value'].top, closeTo(7.2, 0.01));
        expect(parts['symbol'].left - sign.right, 4);
      }
    });

    testWidgets('percent: the sign drops 18', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraBigNumber(unit: AuraBigNumberUnit.percent, value: '18.5'),
      );
      expect(parts['symbol'].top - parts['hero-value'].top, 18);
      expect(parts['symbol'].left, parts['figure'].right);
      expect(parts['figure'].height, 44);
    });

    testWidgets('change line: 20 x 10 trend line, 6, change 18 tall, 12, label, 6, percent', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _pay());
      final Rect spark = parts['sparkline'], delta = parts['delta'];
      final Rect eyebrow = parts['eyebrow'], percent = parts['percent'];
      expect(spark.size, const Size(20, 10));
      expect(delta.left - spark.right, 6);
      expect(delta.height, 18, reason: 'body at 12, line height 1.5');
      expect(eyebrow.left - delta.right, 12);
      expect(percent.left - eyebrow.right, 6);
      expect(percent.height, 16, reason: 'metadata 12/16');
      expect(spark.center.dy, closeTo(delta.center.dy, 0.01));
    });

    testWidgets('the chip ends the label row, 12 after the label; with no label it still ends it', (
      WidgetTester tester,
    ) async {
      AuraBigNumber chip({String? kicker}) => AuraBigNumber(
        kicker: kicker,
        currencyValue: 12480,
        currencyCode: 'USD',
        pct: 4.6,
        pctPlacement: AuraBigNumberPctPlacement.topRight,
      );
      AuraPartRegistry parts = await _pump(tester, chip(kicker: 'Savings balance'));
      final Rect box = tester.getRect(find.byType(AuraBigNumber));
      expect(parts['percent-pill'].right, box.right);
      expect(parts['percent-pill'].left - parts['kicker'].right, 12);
      expect(parts['kicker'].left, box.left);
      expect(parts.rectOf('percent'), isNull, reason: 'no inline percent as well');

      parts = await _pump(tester, chip());
      expect(parts['percent-pill'].right, box.right);
      expect(parts.rectOf('kicker'), isNull);
    });

    testWidgets('a long amount shrinks to the width and never grows', (WidgetTester tester) async {
      AuraPartRegistry parts = await _pump(
        tester,
        const AuraBigNumber(currencyValue: 98765432.10, currencyCode: 'USD'),
        width: 160,
      );
      expect(parts['hero-value'].width, lessThanOrEqualTo(160));
      expect(parts['figure'].height, lessThan(44));
      expect(tester.takeException(), isNull);

      parts = await _pump(tester, const AuraBigNumber(currencyValue: 12, currencyCode: 'USD'));
      expect(parts['figure'].height, 44);
    });

    testWidgets('at 200% text nothing clips or overlaps', (WidgetTester tester) async {
      for (final double width in <double>[_width, 240]) {
        final AuraPartRegistry parts = await _pump(tester, _pay(), width: width, textScale: 2);
        final Rect box = tester.getRect(find.byType(AuraBigNumber));
        expect(tester.takeException(), isNull);
        expect(parts['kicker-row'].bottom, lessThanOrEqualTo(parts['hero-value'].top));
        expect(parts['hero-value'].bottom, lessThanOrEqualTo(parts['delta-line'].top));
        expect(parts['delta-line'].bottom, lessThanOrEqualTo(parts['trail-line'].top));
        expect(
          parts['delta'].bottom,
          lessThanOrEqualTo(parts['eyebrow'].top),
          reason: 'the percent moves under',
        );
        for (final String id in <String>[
          'kicker',
          'hero-value',
          'delta',
          'eyebrow',
          'percent',
          'trail-line',
        ]) {
          expect(parts[id].left, greaterThanOrEqualTo(box.left), reason: id);
          expect(parts[id].right, lessThanOrEqualTo(box.right + 0.01), reason: id);
        }
        for (final RenderParagraph p in tester.renderObjectList<RenderParagraph>(find.byType(RichText))) {
          expect(p.didExceedMaxLines, isFalse);
        }
      }
    });

    testWidgets('right to left: start is the right; the amount still reads left to right', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _pay(), direction: TextDirection.rtl);
      final Rect box = tester.getRect(find.byType(AuraBigNumber));
      expect(parts['kicker'].right, box.right);
      expect(parts['hero-value'].right, box.right);
      expect(parts['figure'].left - parts['symbol'].right, 2);
      expect(parts['decimals'].left, parts['figure'].right);
      expect(parts['decimals'].right, box.right);
      expect(parts['sparkline'].right, box.right);
      expect(parts['sparkline'].left - parts['delta'].right, 6);
      expect(parts['trail-line'].right, box.right);
    });
  });

  group('money as the locale writes it', () {
    test('English: symbol first, comma groups, two places', () {
      final MoneyParts p = moneyParts(3737, 'USD', _us);
      expect((p.symbol, p.symbolFirst, p.whole, p.fraction), (r'$', true, '3,737', '.00'));
      expect(p.written, r'$3,737.00');
      expect(moneyParts(-3737, 'USD', _us).written, r'-$3,737.00');
      expect(moneyParts(1234567.891, 'USD', _us).written, r'$1,234,567.89');
      expect(moneyParts(12.5, 'GBP', _us).written, '£12.50');
    });

    test('German and French put the symbol after; Dutch before, spaced', () {
      expect(moneyParts(3737, 'EUR', _de).written, '3.737,00 €');
      expect(moneyParts(3737, 'EUR', _de).symbolFirst, isFalse);
      expect(moneyParts(3737, 'EUR', _fr).written, '3 737,00 €');
      expect(moneyParts(3737, 'EUR', _nl).written, '€ 3.737,00');
    });

    test('Spanish groups only from five digits', () {
      expect(moneyParts(3737, 'EUR', _es).whole, '3737');
      expect(moneyParts(12480, 'EUR', _es).whole, '12.480');
    });

    test('places follow the currency; an unknown code is its own symbol, spaced', () {
      expect(moneyParts(3737.4, 'JPY', _us).written, '¥3,737');
      expect(moneyParts(3737.4, 'JPY', _us).fraction, '');
      expect(moneyParts(1.5, 'KWD', _us).written, 'KWD\u00A01.500');
      expect(moneyParts(10, 'chf', _us).written, 'CHF 10.00');
      expect(moneyParts(10, 'EUR', _de).written, '10,00 €');
    });

    test('the sign is read after rounding', () {
      expect(moneyParts(-0.001, 'USD', _us).sign, 0);
      expect(moneyParts(0, 'USD', _us).sign, 0);
      expect(moneyParts(-0.01, 'USD', _us).sign, -1);
      expect(moneyParts(0.01, 'USD', _us).sign, 1);
    });

    test('hidden: the digits of 1111.11 as X', () {
      expect(moneyParts(moneyMaskSeed, 'USD', _us).masked.written, r'$X,XXX.XX');
      expect(moneyParts(moneyMaskSeed, 'EUR', _de).masked.written, 'X.XXX,XX €');
      expect(moneyParts(moneyMaskSeed, 'JPY', _us).masked.written, '¥X,XXX');
    });
  });

  group('colour', () {
    testWidgets('the change: quiet with no direction, else good or bad by metric', (
      WidgetTester tester,
    ) async {
      final AuraColors c = _light;
      final Map<(AuraBigNumberMetric, bool?), Color> table = <(AuraBigNumberMetric, bool?), Color>{
        (AuraBigNumberMetric.gain, true): c.positive.color,
        (AuraBigNumberMetric.gain, false): c.negative.color,
        (AuraBigNumberMetric.cost, true): c.negative.color,
        (AuraBigNumberMetric.cost, false): c.positive.color,
        (AuraBigNumberMetric.gain, null): c.ink.secondary,
        (AuraBigNumberMetric.cost, null): c.ink.secondary,
      };
      for (final MapEntry<(AuraBigNumberMetric, bool?), Color> row in table.entries) {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraBigNumber(
            currencyValue: 100,
            currencyCode: 'USD',
            metric: row.key.$1,
            delta: 'Change',
            deltaPos: row.key.$2,
          ),
        );
        expect(_ink(tester, 'Change'), row.value, reason: '${row.key}');
        expect(
          parts.rectOf('sparkline') != null,
          row.key.$2 != null,
          reason: 'trend line only with a direction',
        );
      }
    });

    testWidgets('an amount: figure primary, symbol, cents and minus secondary', (WidgetTester tester) async {
      final AuraColors c = _light;
      await _pump(tester, const AuraBigNumber(currencyValue: -3737, currencyCode: 'USD'));
      expect(_ink(tester, '3,737'), c.ink.primary);
      expect(_ink(tester, r'$'), c.ink.secondary);
      expect(_ink(tester, '.00'), c.ink.secondary);
      expect(_ink(tester, moneyMinus), c.ink.secondary);
    });

    testWidgets('a signed change: the whole figure by sign, with its glyph; zero is plain', (
      WidgetTester tester,
    ) async {
      final AuraColors c = _light;
      for (final (double amount, Color ink, AuraIconName? glyph) in <(double, Color, AuraIconName?)>[
        (248.60, c.positive.color, AuraIconName.plus),
        (-248.60, c.negative.color, AuraIconName.minus),
        (0, c.ink.primary, null),
      ]) {
        await _pump(
          tester,
          AuraBigNumber(
            currencyValue: amount,
            currencyCode: 'USD',
            currencyKind: AuraBigCurrencyKind.delta,
            tween: false,
          ),
        );
        final String whole = amount == 0 ? '0' : '248';
        expect(_ink(tester, whole), ink);
        expect(_ink(tester, r'$'), ink);
        expect(find.text(moneyMinus), findsNothing, reason: 'the glyph replaces the minus');
        if (glyph == null) {
          expect(find.byType(AuraIcon), findsNothing);
        } else {
          final AuraIcon icon = tester.widget<AuraIcon>(find.byType(AuraIcon));
          expect((icon.name, icon.color), (glyph, ink));
        }
      }
    });
  });

  group('hidden', () {
    testWidgets('X for every digit; no change, no percent, no colour; the note stays', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _pay(hidden: true));
      expect(find.text('X,XXX'), findsOneWidget);
      expect(find.text('.XX'), findsOneWidget);
      expect(find.text('3,737'), findsNothing);
      for (final String id in <String>['delta-line', 'delta', 'percent', 'percent-pill', 'sign']) {
        expect(parts.rectOf(id), isNull, reason: id);
      }
      expect(parts.rectOf('trail-line'), isNotNull);
      expect(parts.rectOf('kicker'), isNotNull);

      await _pump(
        tester,
        const AuraBigNumber(
          currencyValue: -248.6,
          currencyCode: 'USD',
          currencyKind: AuraBigCurrencyKind.delta,
          pct: 4,
          pctPlacement: AuraBigNumberPctPlacement.topRight,
          obfuscated: true,
          obfuscatedSemanticLabel: 'Hidden',
        ),
      );
      expect(_ink(tester, 'X,XXX'), _light.ink.primary);
      expect(find.byType(AuraIcon), findsNothing);
      expect(find.byType(AuraPercent), findsNothing);
    });

    testWidgets('a percent or plain value masks its own digits', (WidgetTester tester) async {
      await _pump(
        tester,
        const AuraBigNumber(
          unit: AuraBigNumberUnit.percent,
          value: '18.5',
          obfuscated: true,
          obfuscatedSemanticLabel: 'Hidden',
        ),
      );
      expect(find.text('XX.X'), findsOneWidget);
    });
  });

  group('what assistive tech hears', () {
    Future<String> label(WidgetTester tester, Widget number) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(tester, number);
      final String said = tester.getSemantics(find.byType(AuraBigNumber)).label;
      handle.dispose();
      return said;
    }

    testWidgets('one line: label, value, change, percent, note', (WidgetTester tester) async {
      expect(
        await label(tester, _pay()),
        r'Take-home pay, $3,737.00, $184.25 more than last pay, 5.2%, May 12 deposit',
      );
      expect(
        await label(
          tester,
          const AuraBigNumber(
            currencyValue: -12.5,
            currencyCode: 'USD',
            currencyKind: AuraBigCurrencyKind.delta,
            pct: -12.4,
          ),
        ),
        r'-$12.50, 12%',
      );
      expect(
        await label(
          tester,
          const AuraBigNumber(kicker: 'Savings rate', unit: AuraBigNumberUnit.percent, value: '18.5'),
        ),
        'Savings rate, 18.5%',
      );
      expect(
        await label(
          tester,
          const AuraBigNumber(unit: AuraBigNumberUnit.plain, value: '9,482', trail: 'Goal 10,000'),
        ),
        '9,482, Goal 10,000',
      );
    });

    testWidgets('hidden: the given label alone', (WidgetTester tester) async {
      expect(await label(tester, _pay(hidden: true)), 'Take-home pay, hidden');
    });

    testWidgets('one node: nothing inside is read on its own', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(tester, _pay());
      expect(find.bySemanticsLabel('Take-home pay'), findsNothing);
      expect(find.bySemanticsLabel(RegExp('positive')), findsNothing);
      handle.dispose();
    });
  });

  group('the count', () {
    testWidgets('counts from what is shown to the new amount in 280 ms', (WidgetTester tester) async {
      await _pump(tester, _pay(amount: 1000));
      expect(find.text('1,000'), findsOneWidget, reason: 'the first value shows at once');
      await _pump(tester, _pay(amount: 2000));
      await tester.pump(const Duration(milliseconds: 100));
      final String mid = tester
          .widget<Text>(find.descendant(of: find.byType(AuraTweenNumber).first, matching: find.byType(Text)))
          .textSpan!
          .toPlainText();
      expect(mid, isNot(anyOf('1,000', '2,000')));
      await tester.pump(const Duration(milliseconds: 180));
      expect(find.text('2,000'), findsOneWidget);
    });

    testWidgets('snaps under reduced motion, with tween off, and while hidden', (WidgetTester tester) async {
      for (final (bool reduce, bool tween) in <(bool, bool)>[(true, true), (false, false)]) {
        await _pump(tester, _pay(amount: 1000, tween: tween), reduceMotion: reduce);
        await _pump(tester, _pay(amount: 2000, tween: tween), reduceMotion: reduce);
        expect(find.text('2,000'), findsOneWidget, reason: 'reduce $reduce, tween $tween');
      }
      await _pump(tester, _pay(amount: 1000, hidden: true));
      await _pump(tester, _pay(amount: 2000, hidden: true));
      expect(tester.hasRunningAnimations, isFalse);
    });
  });
}
