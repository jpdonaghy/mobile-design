import 'dart:async';

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The headline number: pay with its change, the same counting live, a cost, a signed change,
/// the percent in a chip, a percent, a plain count, and money as German writes it. The state
/// `obfuscated` hides each value behind X's. It runs the width it is given, so the specimen hands
/// it a phone's content width.
final Specimen specimen = Specimen(
  id: 'big-number',
  variants: const <String>['amount', 'counting', 'cost', 'change', 'chip', 'percent', 'plain', 'german'],
  labels: const <String, String>{
    'amount': 'Money',
    'counting': 'Counting',
    'cost': 'A cost',
    'change': 'Money change',
    'chip': 'Percent in a chip',
    'percent': 'Percent',
    'plain': 'Plain number',
    'german': 'In German',
  },
  captions: const <String, String>{
    'amount': 'An amount, how it moved, and when.',
    'counting': 'Counts to each new amount.',
    'cost': 'For a cost, going up shows in red.',
    'change': 'A gain or a loss, signed and coloured.',
    'chip': 'The percent sits by the label.',
    'percent': 'A rate, with the sign set small.',
    'plain': 'Any other number, as written.',
    'german': 'Money is written the way the language writes it.',
  },
  states: const <SpecimenState>[(id: 'obfuscated', label: 'Hidden')],
  // Back to front, top to bottom.
  parts: const <SpecimenPart>[
    (id: 'kicker', label: 'Label'),
    (id: 'percent-pill', label: 'Percent chip'),
    (id: 'sign', label: 'Sign'),
    (id: 'symbol', label: 'Symbol'),
    (id: 'figure', label: 'Figure'),
    (id: 'decimals', label: 'Cents'),
    (id: 'sparkline', label: 'Trend line'),
    (id: 'delta', label: 'Change'),
    (id: 'eyebrow', label: 'Percent label'),
    (id: 'percent', label: 'Percent'),
    (id: 'trail-line', label: 'Note'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.gap(
      id: 'label-gap',
      label: 'Gap',
      from: 'kicker-row',
      to: 'hero-value',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.gap(
      id: 'change-gap',
      label: 'Gap',
      from: 'hero-value',
      to: 'delta-line',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.gap(
      id: 'note-gap',
      label: 'Gap',
      from: 'delta-line',
      to: 'trail-line',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    SpecimenMeasure.inset(
      id: 'symbol-drop',
      label: 'Symbol drop',
      part: 'symbol',
      within: 'hero-value',
      edge: MeasureEdge.top,
    ),
    SpecimenMeasure.inset(
      id: 'cents-drop',
      label: 'Cents drop',
      part: 'decimals',
      within: 'hero-value',
      edge: MeasureEdge.top,
    ),
    SpecimenMeasure.gap(
      id: 'symbol-gap',
      label: 'Gap',
      from: 'symbol',
      to: 'figure',
      axis: Axis.horizontal,
      variants: <String>['amount', 'counting', 'cost', 'change', 'chip'],
    ),
    SpecimenMeasure.inset(
      id: 'sign-drop',
      label: 'Sign drop',
      part: 'sign',
      within: 'hero-value',
      edge: MeasureEdge.top,
      variants: <String>['change'],
    ),
    SpecimenMeasure.gap(
      id: 'sign-gap',
      label: 'Gap',
      from: 'sign',
      to: 'symbol',
      axis: Axis.horizontal,
      token: 'spacing.s1',
      variants: <String>['change'],
    ),
    SpecimenMeasure.gap(id: 'trend-gap', label: 'Gap', from: 'sparkline', to: 'delta', axis: Axis.horizontal),
    SpecimenMeasure.gap(
      id: 'percent-gap',
      label: 'Gap',
      from: 'delta',
      to: 'eyebrow',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    SpecimenMeasure.gap(
      id: 'percent-label-gap',
      label: 'Gap',
      from: 'eyebrow',
      to: 'percent',
      axis: Axis.horizontal,
    ),
    SpecimenMeasure.gap(
      id: 'chip-gap',
      label: 'Gap',
      from: 'kicker',
      to: 'percent-pill',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: _width,
    child: _number(args.variant, hidden: args.state == 'obfuscated'),
  ),
);

/// A phone's content width: 390 less the screen's side padding.
const double _width = 342;

Widget _number(String variant, {required bool hidden}) => switch (variant) {
  'counting' => _Counting(hidden: hidden),
  'cost' => AuraBigNumber(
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
    obfuscatedSemanticLabel: 'Taxes this year, hidden',
  ),
  'change' => AuraBigNumber(
    kicker: 'Saved this month',
    currencyValue: 248.60,
    currencyCode: 'USD',
    currencyKind: AuraBigCurrencyKind.delta,
    trail: 'Since June 1',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'Saved this month, hidden',
  ),
  'chip' => AuraBigNumber(
    kicker: 'Savings balance',
    currencyValue: 12480,
    currencyCode: 'USD',
    delta: r'$548.20 more than last month',
    deltaPos: true,
    pct: 4.6,
    pctPlacement: AuraBigNumberPctPlacement.topRight,
    trail: 'Updated today',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'Savings balance, hidden',
  ),
  'percent' => AuraBigNumber(
    kicker: 'Savings rate',
    unit: AuraBigNumberUnit.percent,
    value: '18.5',
    delta: '2.1 points higher than May',
    deltaPos: true,
    trail: 'Share of pay put aside',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'Savings rate, hidden',
  ),
  'plain' => AuraBigNumber(
    kicker: 'Steps today',
    unit: AuraBigNumberUnit.plain,
    value: '9,482',
    delta: '1,204 more than yesterday',
    deltaPos: true,
    trail: 'Goal 10,000',
    obfuscated: hidden,
    obfuscatedSemanticLabel: 'Steps today, hidden',
  ),
  'german' => Localizations(
    locale: const Locale('de', 'DE'),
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
      obfuscatedSemanticLabel: 'Nettolohn, verborgen',
    ),
  ),
  _ => _pay(_pays.first, hidden: hidden),
};

/// One pay day: the amount, the change from the one before, and its date.
typedef _Pay = ({double amount, String delta, bool up, double pct, String date});

/// Five pay days in a loop; each change is from the one before, the first from the last.
const List<_Pay> _pays = <_Pay>[
  (amount: 3737.00, delta: r'$184.25 more than last pay', up: true, pct: 5.2, date: 'May 12 deposit'),
  (amount: 3921.25, delta: r'$184.25 more than last pay', up: true, pct: 4.9, date: 'May 26 deposit'),
  (amount: 3604.80, delta: r'$316.45 less than last pay', up: false, pct: -8.1, date: 'June 9 deposit'),
  (amount: 3812.60, delta: r'$207.80 more than last pay', up: true, pct: 5.8, date: 'June 23 deposit'),
  (amount: 3552.75, delta: r'$259.85 less than last pay', up: false, pct: -6.8, date: 'July 7 deposit'),
];

Widget _pay(_Pay pay, {required bool hidden}) => AuraBigNumber(
  kicker: 'Take-home pay',
  currencyValue: pay.amount,
  currencyCode: 'USD',
  delta: pay.delta,
  deltaPos: pay.up,
  pct: pay.pct,
  pctEyebrow: 'vs last pay',
  trail: pay.date,
  obfuscated: hidden,
  obfuscatedSemanticLabel: 'Take-home pay, hidden',
);

/// Pay day after pay day: the amount counts to each new one. Holds still under reduced motion.
class _Counting extends StatefulWidget {
  const _Counting({required this.hidden});

  final bool hidden;

  @override
  State<_Counting> createState() => _CountingState();
}

class _CountingState extends State<_Counting> {
  /// How long each pay day rests before the next arrives.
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
      _timer ??= Timer.periodic(_beat, (Timer _) => setState(() => _at = (_at + 1) % _pays.length));
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _pay(_pays[_at], hidden: widget.hidden);
}
