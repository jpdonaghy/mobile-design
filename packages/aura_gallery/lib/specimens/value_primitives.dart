import 'dart:async';

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The value helpers: a number that counts to each new value, percents in every meaning, size
/// and shape, and a date range written short. No states of their own.
final Specimen specimen = Specimen(
  id: 'value-primitives',
  variants: const <String>['counting', 'change', 'cost', 'pill', 'times', 'sizes', 'meanings', 'date-range'],
  labels: const <String, String>{
    'counting': 'Counting number',
    'change': 'Up and down',
    'cost': 'A cost',
    'pill': 'In a chip',
    'times': 'Large changes',
    'meanings': 'Other meanings',
  },
  captions: const <String, String>{
    'counting': 'Counts its way to each new value.',
    'change': 'A rise in green with a plus. A fall in red with a minus.',
    'cost': 'For a cost, a rise is bad news.',
    'pill': 'In a filled chip, beside a big number.',
    'times': 'Past 100%, a change is counted in times.',
    'sizes': 'Small, medium and large.',
    'meanings': 'A share, a warning, progress, and no change.',
    'date-range': 'A repeated month or year is written once.',
  },
  // Back to front: the chip's fill lies under its text.
  parts: const <SpecimenPart>[
    (id: 'number', label: 'Number'),
    (id: 'container', label: 'Chip'),
    (id: 'label', label: 'Text'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'container',
      edge: MeasureEdge.start,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Top padding',
      part: 'label',
      within: 'container',
      edge: MeasureEdge.top,
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => switch (args.variant) {
    'change' => const _Row(<Widget>[AuraPercent(value: 11.65), AuraPercent(value: -3.456)]),
    'cost' => const _Row(<Widget>[
      AuraPercent(value: 8.2, metric: AuraPercentMetric.cost),
      AuraPercent(value: -4.1, metric: AuraPercentMetric.cost),
    ]),
    'pill' => const AuraPercent(value: 5.2, size: AuraPercentSize.lg, shape: AuraPercentShape.pill),
    'times' => const _Row(<Widget>[
      AuraPercent(value: 245, size: AuraPercentSize.lg, shape: AuraPercentShape.pill),
      AuraPercent(value: -1200, size: AuraPercentSize.lg, shape: AuraPercentShape.pill),
    ]),
    'sizes' => const _Row(<Widget>[
      AuraPercent(value: 4.2, size: AuraPercentSize.sm, shape: AuraPercentShape.pill),
      AuraPercent(value: 4.2, shape: AuraPercentShape.pill),
      AuraPercent(value: 4.2, size: AuraPercentSize.lg, shape: AuraPercentShape.pill),
    ]),
    'meanings' => const _Row(<Widget>[
      AuraPercent(value: 42.4, kind: AuraPercentKind.composition, shape: AuraPercentShape.pill),
      AuraPercent(value: 93, kind: AuraPercentKind.warning, shape: AuraPercentShape.pill),
      AuraPercent(value: 64, kind: AuraPercentKind.progress, shape: AuraPercentShape.pill),
      AuraPercent(value: 0.04, shape: AuraPercentShape.pill),
    ]),
    'date-range' => const _DateRange(),
    _ => const _Counting(),
  },
);

/// A few values side by side, wrapping when the text is large.
class _Row extends StatelessWidget {
  const _Row(this.children);

  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final double gap = context.aura.spacing.s4;
    return Wrap(
      spacing: gap,
      runSpacing: gap,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: children,
    );
  }
}

/// A day's step count, ticking on as the day goes. Holds still under reduced motion.
class _Counting extends StatefulWidget {
  const _Counting();

  @override
  State<_Counting> createState() => _CountingState();
}

class _CountingState extends State<_Counting> {
  static const List<int> _steps = <int>[8412, 9035, 10260, 11487, 12950, 9718];

  /// How long each count rests before the next arrives.
  static const Duration _beat = Duration(milliseconds: 2400);

  Timer? _timer;
  int _at = 0;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.disableAnimationsOf(context)) {
      _timer?.cancel();
      _timer = null;
    } else {
      _timer ??= Timer.periodic(_beat, (Timer _) => setState(() => _at = (_at + 1) % _steps.length));
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final int steps = _steps[_at];
    return AuraTweenNumber(
      value: steps,
      formatter: (num v) => '${_grouped(v.round())} steps',
      style: aura.typography.figure(color: aura.colors.ink.primary),
      semanticLabel: '${_grouped(steps)} steps',
    );
  }
}

/// `12,950`.
String _grouped(int n) {
  final String digits = n.toString();
  final StringBuffer out = StringBuffer();
  for (int i = 0; i < digits.length; i++) {
    if (i > 0 && (digits.length - i) % 3 == 0) out.write(',');
    out.write(digits[i]);
  }
  return out.toString();
}

/// A short trip, written short on screen and in full for assistive tech.
class _DateRange extends StatelessWidget {
  const _DateRange();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    const Locale locale = Locale('en', 'US');
    final DateTime start = DateTime(2026, 10, 30), end = DateTime(2026, 11, 3);
    final AuraSemanticValue range = AuraSemanticValue(
      visibleText: AuraDateRangeFormat.compactVisible(start, end, locale: locale),
      spokenText: AuraDateRangeFormat.fullSpoken(start, end, rangeSeparator: 'to', locale: locale),
      direction: AuraSemanticValueDirection.isolated,
      kind: AuraSemanticValueKind.temporal,
    );
    return Text(
      range.displayText,
      semanticsLabel: range.spokenText,
      style: aura.typography.body(color: aura.colors.ink.primary),
    );
  }
}
