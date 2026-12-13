import 'package:aura/src/components/value_primitives/percent_text.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/aura_tester.dart';

const Locale _us = Locale('en', 'US'), _gb = Locale('en', 'GB'), _ja = Locale('ja'), _zh = Locale('zh');

/// `8,412 steps`: a caller's formatter, with words after the digits.
String _steps(num v) {
  final String digits = v.round().toString();
  final StringBuffer out = StringBuffer();
  for (int i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) out.write(',');
    out.write(digits[i]);
  }
  return '$out steps';
}

/// Every colour case of the percent, in one shape and size.
List<Widget> _percents({
  AuraPercentShape shape = AuraPercentShape.inline,
  AuraPercentSize size = AuraPercentSize.md,
}) => <Widget>[
  AuraPercent(value: 11.65, shape: shape, size: size),
  AuraPercent(value: -3.456, shape: shape, size: size),
  AuraPercent(value: 8.2, metric: AuraPercentMetric.cost, shape: shape, size: size),
  AuraPercent(value: -4.1, metric: AuraPercentMetric.cost, shape: shape, size: size),
  AuraPercent(value: 0.05, shape: shape, size: size),
  AuraPercent(value: 42.4, kind: AuraPercentKind.composition, shape: shape, size: size),
  AuraPercent(value: 93, kind: AuraPercentKind.warning, shape: shape, size: size),
  AuraPercent(value: 64, kind: AuraPercentKind.progress, shape: shape, size: size),
  AuraPercent(value: 245, shape: shape, size: size),
  AuraPercent(value: -1200, shape: shape, size: size),
];

/// Pumps [child] under a part scope and returns where its parts landed.
/// The span a component handed to its text.
TextSpan _span(WidgetTester tester, Type of) {
  final RichText rich = tester.widget(find.descendant(of: find.byType(of), matching: find.byType(RichText)));
  return (rich.text as TextSpan).children!.single as TextSpan;
}

String _shown(WidgetTester tester, Type of) => _span(tester, of).toPlainText();

DateTime _d(int y, int m, int d) => DateTime(y, m, d);

void main() {
  goldens('value_primitives', () {
    final AuraThemeData theme = AuraThemeData.compose();
    return sheet(<List<Widget>>[
      _percents(),
      _percents(shape: AuraPercentShape.pill),
      <Widget>[
        for (final AuraPercentShape shape in AuraPercentShape.values)
          for (final AuraPercentSize size in AuraPercentSize.values)
            AuraPercent(value: 11.65, shape: shape, size: size),
      ],
      <Widget>[
        AuraTweenNumber(value: 8412, formatter: _steps, style: theme.typography.figure),
        AuraTweenNumber(value: 12.5, style: theme.typography.label),
        Text(
          AuraDateRangeFormat.compactVisible(_d(2026, 10, 30), _d(2026, 11, 3), locale: _us),
          style: theme.typography.body,
        ),
        Text(
          AuraDateRangeFormat.compactVisible(_d(2026, 10, 1), _d(2026, 10, 5), locale: _gb),
          style: theme.typography.body,
        ),
      ],
    ]);
  }, size: const Size(760, 300));

  group('percent dimensions', () {
    for (final AuraPercentSize size in AuraPercentSize.values) {
      final double font = switch (size) {
        AuraPercentSize.sm => 10,
        AuraPercentSize.md => 12,
        AuraPercentSize.lg => 16,
      };

      // The engine lays a line out in whole pixels: about 13.3 draws 13, about 21.3 draws 21.
      final double line = (font * 16 / 12).roundToDouble();

      testWidgets('${size.name}: line height 16/12 of $font; pill pads 8 and 2', (WidgetTester tester) async {
        AuraPartRegistry parts = await pumpAuraParts(tester, AuraPercent(value: 11.65, size: size));
        expect(parts['label'].height, line);
        expect(parts.rectOf('container'), isNull, reason: 'inline is text only');
        expect(tester.getSize(find.byType(AuraPercent)), parts['label'].size, reason: 'no padding');

        parts = await pumpAuraParts(tester, AuraPercent(value: 11.65, size: size, shape: AuraPercentShape.pill));
        final Rect pill = parts['container'], label = parts['label'];
        expect(label.left - pill.left, 8);
        expect(pill.right - label.right, 8);
        expect(label.top - pill.top, 2);
        expect(pill.bottom - label.bottom, 2);
        expect(label.height, line);
      });
    }

    testWidgets('a pill at 200% text grows round its text', (WidgetTester tester) async {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        const AuraPercent(value: -1200, size: AuraPercentSize.lg, shape: AuraPercentShape.pill),
        textScale: 2,
      );
      final Rect pill = parts['container'], label = parts['label'];
      expect(label.height, (2 * 16 * 16 / 12).roundToDouble());
      expect(pill.height, label.height + 4);
      expect(pill.width, label.width + 16);
      final RenderParagraph text = tester.renderObject(find.byType(RichText));
      expect(text.didExceedMaxLines, isFalse);
      expect(tester.takeException(), isNull);
    });
  });

  group('percent text', () {
    String text(
      double value, {
      AuraPercentKind kind = AuraPercentKind.delta,
      bool? showSign,
      double flat = 0.1,
      double times = 100,
    }) => percentText(
      value,
      signPositives: showSign ?? kind == AuraPercentKind.delta,
      flatThreshold: flat,
      multiplierThreshold: times,
    );

    test('the spec\'s examples', () {
      expect(text(11.65), '+12%');
      expect(text(-3.456), '\u22123.5%');
      expect(text(0.05), '0%');
      expect(text(245), '+2.5\u00D7');
      expect(text(-1200), '\u221212\u00D7');
      expect(text(42.4, kind: AuraPercentKind.composition), '42%');
      expect(text(7.25, kind: AuraPercentKind.composition), '7.3%');
    });

    test('flat is never signed; the minus is never a hyphen', () {
      expect(text(-0.1), '0%');
      expect(text(0.1), '0%');
      expect(text(0.11), '+0.1%');
      expect(text(-9.5), isNot(contains('-')));
      expect(text(0.4, flat: 0.5), '0%');
    });

    test('signs by kind, and showSign over the kind', () {
      expect(text(64, kind: AuraPercentKind.progress), '64%');
      expect(text(64, kind: AuraPercentKind.progress, showSign: true), '+64%');
      expect(text(12, showSign: false), '12%');
      expect(text(-12, kind: AuraPercentKind.warning), '\u221212%');
    });

    test('times from the threshold; one decimal under 10', () {
      expect(text(99.4), '+99%');
      expect(text(100), '+1.0\u00D7');
      expect(text(1000), '+10\u00D7');
      expect(text(60, times: 50), '+0.6\u00D7');
      expect(text(9.94), '+9.9%');
      expect(text(10), '+10%');
    });

    test('spoken: signs and units as words', () {
      expect(percentSpoken('+12%'), 'positive 12 percent');
      expect(percentSpoken('\u22123.5%'), 'negative 3.5 percent');
      expect(percentSpoken('+2.5\u00D7'), 'positive 2.5 times');
      expect(percentSpoken('0%'), '0 percent');
    });
  });

  group('percent colour and speech', () {
    Future<(Color, Color)> look(
      WidgetTester tester,
      AuraPercent percent, {
      Brightness b = Brightness.light,
    }) async {
      await pumpAura(
        tester,
        AuraPercent(
          value: percent.value,
          kind: percent.kind,
          metric: percent.metric,
          shape: AuraPercentShape.pill,
        ),
        brightness: b,
      );
      final DecoratedBox box = tester.widget(
        find.descendant(of: find.byType(AuraPercent), matching: find.byType(DecoratedBox)),
      );
      return (_span(tester, AuraPercent).style!.color!, (box.decoration as BoxDecoration).color!);
    }

    for (final Brightness b in Brightness.values) {
      testWidgets('each case takes its tokens, ${b.name}', (WidgetTester tester) async {
        final AuraColors c = AuraThemeData.compose(brightness: b).colors;
        final Map<AuraPercent, (Color, Color)> cases = <AuraPercent, (Color, Color)>{
          const AuraPercent(value: 0.05): (c.ink.secondary, c.surfaces.surface2),
          const AuraPercent(value: 0, kind: AuraPercentKind.warning): (c.ink.secondary, c.surfaces.surface2),
          const AuraPercent(value: 5): (c.positive.color, c.positive.soft),
          const AuraPercent(value: -5): (c.negative.color, c.negative.soft),
          const AuraPercent(value: 5, metric: AuraPercentMetric.cost): (c.negative.color, c.negative.soft),
          const AuraPercent(value: -5, metric: AuraPercentMetric.cost): (c.positive.color, c.positive.soft),
          const AuraPercent(value: 42, kind: AuraPercentKind.composition): (
            c.ink.primary,
            c.surfaces.surface2,
          ),
          const AuraPercent(value: 93, kind: AuraPercentKind.warning): (c.warning.color, c.warning.soft),
          const AuraPercent(value: 64, kind: AuraPercentKind.progress): (c.brand.primary, c.brand.soft),
        };
        for (final MapEntry<AuraPercent, (Color, Color)> e in cases.entries) {
          expect(
            await look(tester, e.key, b: b),
            e.value,
            reason: '${e.key.value} ${e.key.kind} ${e.key.metric}',
          );
        }
      });
    }

    testWidgets('one spoken label replaces the text', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(tester, const AuraPercent(value: -3.456, shape: AuraPercentShape.pill));
      expect(find.bySemanticsLabel('negative 3.5 percent'), findsOneWidget);
      expect(find.bySemanticsLabel('\u22123.5%'), findsNothing);
      handle.dispose();
    });
  });

  group('tween number', () {
    final Curve decelerate = const AuraMotion().decelerate;
    String f(num v) => v.toStringAsFixed(3);
    Future<void> show(WidgetTester tester, num value, {bool tween = true, bool reduce = false}) => pumpAura(
      tester,
      AuraTweenNumber(value: value, formatter: f, tween: tween),
      reduceMotion: reduce,
    );
    String shown(WidgetTester tester) => _shown(tester, AuraTweenNumber);

    testWidgets('the first value shows at once; a change counts over 280 ms on decelerate', (
      WidgetTester tester,
    ) async {
      await show(tester, 12);
      expect(shown(tester), '12.000');
      await show(tester, 20);
      expect(shown(tester), '12.000');
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 140));
      final double half = 12 + 8 * decelerate.transform(0.5);
      expect(shown(tester), f(half));

      // A change mid-count starts again from what is on screen.
      await show(tester, 0);
      expect(shown(tester), f(half));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 140));
      expect(shown(tester), f(half + (0 - half) * decelerate.transform(0.5)));
      await tester.pump(const Duration(milliseconds: 140));
      expect(shown(tester), '0.000');
    });

    testWidgets('snaps when tween is off or motion is reduced', (WidgetTester tester) async {
      await show(tester, 12, tween: false);
      await show(tester, 20, tween: false);
      expect(shown(tester), '20.000');
      expect(tester.hasRunningAnimations, isFalse);
      await show(tester, 30, reduce: true);
      expect(shown(tester), '30.000');
      expect(tester.hasRunningAnimations, isFalse);
    });

    testWidgets('reduced motion mid-count jumps to the end', (WidgetTester tester) async {
      await show(tester, 0);
      await show(tester, 100);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 100));
      expect(shown(tester), isNot('100.000'));
      await show(tester, 100, reduce: true);
      expect(shown(tester), '100.000');
    });

    testWidgets('the default formatter: whole as an integer, frames in the target\'s places', (
      WidgetTester tester,
    ) async {
      Future<String> at(num value) async {
        await pumpAura(tester, AuraTweenNumber(value: value));
        return _shown(tester, AuraTweenNumber);
      }

      expect(await at(12), '12');
      await tester.pumpWidget(const SizedBox());
      expect(await at(12.0), '12');
      await tester.pumpWidget(const SizedBox());
      expect(await at(2.5), '2.5');
      await at(12);
      await at(20);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 90));
      expect(_shown(tester, AuraTweenNumber), matches(RegExp(r'^1\d$')));
      await at(20.25);
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 90));
      expect(_shown(tester, AuraTweenNumber), matches(RegExp(r'^\d+\.\d\d$')));
    });

    testWidgets('a semantic label replaces the digits', (WidgetTester tester) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await pumpAura(tester, const AuraTweenNumber(value: 8412, semanticLabel: '8,412 steps today'));
      expect(find.bySemanticsLabel('8,412 steps today'), findsOneWidget);
      handle.dispose();
    });
  });

  group('tabular figures on digits only', () {
    final AuraTypography type = AuraTypography();
    Iterable<String> features(TextStyle? style) =>
        (style?.fontFeatures ?? const <FontFeature>[]).map((FontFeature f) => f.feature);

    test('digit runs carry tnum; everything else is proportional', () {
      final TextSpan span = type.tabularSpan(r'$1,111.11', type.metadata);
      expect(features(span.style), isNot(contains('tnum')));
      final List<TextSpan> runs = span.children!.cast<TextSpan>();
      expect(runs.map((TextSpan r) => r.text), <String>[r'$', '1', ',', '111', '.', '11']);
      for (final TextSpan run in runs) {
        expect(features(run.style).contains('tnum'), RegExp(r'^\d+$').hasMatch(run.text!), reason: run.text);
      }
    });

    test('no digits: proportional; a proportional style: left alone', () {
      final TextSpan words = type.tabularSpan('No change', type.metadata);
      expect(words.children, isNull);
      expect(features(words.style), isNot(contains('tnum')));
      final TextSpan body = type.tabularSpan('4 actions', type.body);
      expect(body.children, isNull);
      expect(body.style, type.body);
    });

    test('a run of bidi marks takes zero letter spacing', () {
      final TextSpan span = type.tabularSpan('\u20681 \u2013 5\u2069', type.figure);
      final List<TextSpan> runs = span.children!.cast<TextSpan>();
      expect(runs.first.text, '\u2068');
      expect(runs.first.style!.letterSpacing, 0);
      expect(runs.last.text, '\u2069');
      expect(runs.last.style!.letterSpacing, 0);
    });
  });

  group('semantic value', () {
    AuraSemanticValue value(AuraSemanticValueDirection direction, [TextDirection? forced]) =>
        AuraSemanticValue(
          visibleText: '14:00\u201322:30',
          spokenText: '2 PM to 10:30 PM',
          direction: direction,
          kind: AuraSemanticValueKind.temporal,
          isolatedTextDirection: forced,
        );

    test('display text isolates only when asked, in the direction asked', () {
      expect(value(AuraSemanticValueDirection.contextual).displayText, '14:00\u201322:30');
      expect(
        value(AuraSemanticValueDirection.isolated, TextDirection.ltr).displayText,
        '\u206614:00\u201322:30\u2069',
      );
      expect(
        value(AuraSemanticValueDirection.isolated, TextDirection.rtl).displayText,
        '\u206714:00\u201322:30\u2069',
      );
      expect(value(AuraSemanticValueDirection.isolated).displayText, '\u206814:00\u201322:30\u2069');
    });

    test('a forced direction needs an isolate', () {
      expect(() => value(AuraSemanticValueDirection.contextual, TextDirection.ltr), throwsAssertionError);
    });
  });

  group('date ranges', () {
    String compact(DateTime a, DateTime b, {Locale locale = _us, bool year = true, bool isolate = false}) =>
        AuraDateRangeFormat.compactVisible(
          a,
          b,
          locale: locale,
          includeYearWithinSameYear: year,
          isolateEndpoints: isolate,
        );

    test('en-US: the spec\'s table', () {
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 1)), 'Oct 1, 2026');
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 5)), 'Oct 1 \u2013 5, 2026');
      expect(compact(_d(2026, 10, 30), _d(2026, 11, 3)), 'Oct 30 \u2013 Nov 3, 2026');
      expect(compact(_d(2026, 12, 30), _d(2027, 1, 3)), 'Dec 30, 2026 \u2013 Jan 3, 2027');
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 1), year: false), 'Oct 1');
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 5), year: false), 'Oct 1 \u2013 5');
      expect(compact(_d(2026, 10, 30), _d(2026, 11, 3), year: false), 'Oct 30 \u2013 Nov 3');
      expect(compact(_d(2026, 12, 30), _d(2027, 1, 3), year: false), 'Dec 30, 2026 \u2013 Jan 3, 2027');
    });

    test('en-GB: day before month, year last', () {
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 5), locale: _gb), '1 \u2013 5 Oct 2026');
      expect(compact(_d(2026, 10, 30), _d(2026, 11, 3), locale: _gb), '30 Oct \u2013 3 Nov 2026');
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 5), locale: _gb, year: false), '1 \u2013 5 Oct');
      expect(compact(_d(2026, 10, 30), _d(2026, 11, 3), locale: _gb, year: false), '30 Oct \u2013 3 Nov');
    });

    test('ja and zh: year first', () {
      for (final Locale l in <Locale>[_ja, _zh]) {
        expect(compact(_d(2026, 10, 1), _d(2026, 10, 5), locale: l), '2026年10月1日 \u2013 5日');
        expect(compact(_d(2026, 10, 30), _d(2026, 11, 3), locale: l), '2026年10月30日 \u2013 11月3日');
      }
    });

    test('isolated endpoints keep their order', () {
      expect(
        compact(_d(2026, 10, 1), _d(2026, 10, 5), isolate: true),
        '\u2068Oct 1\u2069 \u2013 \u20685, 2026\u2069',
      );
      expect(compact(_d(2026, 10, 1), _d(2026, 10, 1), isolate: true), '\u2068Oct 1, 2026\u2069');
    });

    test('full spoken: one endpoint for a day, isolated by default', () {
      expect(
        AuraDateRangeFormat.fullSpoken(
          _d(2026, 10, 1),
          _d(2026, 10, 5),
          rangeSeparator: 'to',
          locale: _us,
          isolateEndpoints: false,
        ),
        'Thursday, October 1, 2026 to Monday, October 5, 2026',
      );
      expect(
        AuraDateRangeFormat.fullSpoken(_d(2026, 10, 1), _d(2026, 10, 1), rangeSeparator: 'to', locale: _us),
        '\u2068Thursday, October 1, 2026\u2069',
      );
      expect(
        AuraDateRangeFormat.fullSpoken(_d(2026, 10, 1), _d(2026, 10, 5), rangeSeparator: 'to', locale: _us),
        '\u2068Thursday, October 1, 2026\u2069 to \u2068Monday, October 5, 2026\u2069',
      );
    });

    test('a start after the end and a blank separator are errors', () {
      expect(
        () => compact(_d(2026, 10, 5), _d(2026, 10, 1)),
        throwsA(
          isA<ArgumentError>().having(
            (ArgumentError e) => e.message,
            'message',
            'start must not be after end',
          ),
        ),
      );
      expect(
        () => AuraDateRangeFormat.fullSpoken(
          _d(2026, 10, 1),
          _d(2026, 10, 5),
          rangeSeparator: ' ',
          locale: _us,
        ),
        throwsArgumentError,
      );
      // Only the calendar date counts: a later hour on the same day is not after.
      expect(compact(DateTime(2026, 10, 1, 18), DateTime(2026, 10, 1, 9)), 'Oct 1, 2026');
    });
  });
}
