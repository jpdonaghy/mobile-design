import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// An amount that is money or a percentage, inside its Field. Each answer is live: type, switch
/// units, and the Field checks it against a limit, so an error comes and goes. The `error` state
/// starts each one over its limit. The gallery holds `focused` itself.
final Specimen specimen = Specimen(
  id: 'fixed-percent-picker',
  variants: const <String>['currency', 'percent', 'empty', 'no-cents', 'german', 'negative'],
  captions: const <String, String>{
    'currency': 'An amount of money in the currency given.',
    'percent': 'The same box, set to a percentage.',
    'empty': 'Before anything is typed, a zero shows the format.',
    'no-cents': 'A currency without cents keeps whole numbers.',
    'german': 'Written the way the reader\'s language writes it.',
    'negative': 'A minus sign is allowed, for a refund or a cut.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'error', label: 'Error'),
    (id: 'disabled', label: 'Disabled'),
    (id: 'pending', label: 'Waiting'),
  ],
  // Back to front: the Field's label and box, then the picker's pieces, then the Field's foot.
  parts: const <SpecimenPart>[
    (id: 'label', label: 'Label'),
    (id: 'enclosure', label: 'Box'),
    (id: 'tenant', label: 'Control'),
    (id: 'amount-editor', label: 'Amount editor'),
    (id: 'placeholder', label: 'Placeholder'),
    (id: 'amount-text', label: 'Amount'),
    (id: 'unit-toggle', label: 'Unit toggle'),
    (id: 'thumb', label: 'Thumb'),
    (id: 'unit-button', label: 'Unit button'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'unit-label', label: 'Unit label'),
    (id: 'foot', label: 'Help line'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'enclosure'),
    const SpecimenMeasure.inset(
      id: 'row-padding',
      label: 'Top padding',
      part: 'unit-toggle',
      within: 'enclosure',
      edge: MeasureEdge.top,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'amount-editor',
      within: 'enclosure',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    const SpecimenMeasure.height(
      id: 'editor-height',
      label: 'Editor',
      part: 'amount-editor',
      token: 'affordance.standardTapTarget',
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'amount-editor',
      to: 'unit-toggle',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.width(
      id: 'unit-width',
      label: 'Unit button',
      part: 'unit-button',
      token: 'affordance.standardTapTarget',
    ),
    const SpecimenMeasure.inset(
      id: 'thumb-inset',
      label: 'Thumb inset',
      part: 'thumb',
      within: 'unit-toggle',
      edge: MeasureEdge.top,
      token: 'spacing.binaryChoiceInset',
    ),
    SpecimenMeasure.corner(
      id: 'track-corner',
      label: 'Corner',
      part: 'unit-toggle',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
    ),
    SpecimenMeasure.corner(
      id: 'thumb-corner',
      label: 'Thumb corner',
      part: 'thumb',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md - theme.spacing.binaryChoiceInset,
    ),
  ],
  // A Field fills its parent's width; the gallery hands loose constraints, so give it one.
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 320,
    child: _Demo(key: ValueKey<String>(args.variant), variant: args.variant, state: args.state),
  ),
);

/// One variant's question: its words, its currency, a good answer, one over the limit, and the
/// check.
typedef _Question = ({
  String label,
  String help,
  String currency,
  AuraAmountValue good,
  AuraAmountValue over,
  String error,
  bool Function(AuraAmountValue value) fails,
  Locale? locale,
});

bool _overLimit(AuraAmountValue v, {required num money, required num percent}) {
  final num? amount = v.amount;
  if (amount == null) return false;
  return amount > (v.unit == AuraAmountUnit.currency ? money : percent);
}

final Map<String, _Question> _questions = <String, _Question>{
  'currency': (
    label: 'Contribution',
    help: 'Currency: USD',
    currency: 'USD',
    good: const AuraAmountValue(amount: 250),
    over: const AuraAmountValue(amount: 2500),
    error: 'Enter a contribution within your plan limit',
    fails: (AuraAmountValue v) => _overLimit(v, money: 2000, percent: 15),
    locale: null,
  ),
  'percent': (
    label: 'Contribution',
    help: 'Currency: USD',
    currency: 'USD',
    good: const AuraAmountValue(amount: 6, unit: AuraAmountUnit.percent),
    over: const AuraAmountValue(amount: 20, unit: AuraAmountUnit.percent),
    error: 'Enter a contribution within your plan limit',
    fails: (AuraAmountValue v) => _overLimit(v, money: 2000, percent: 15),
    locale: null,
  ),
  'empty': (
    label: 'Contribution',
    help: 'Currency: USD',
    currency: 'USD',
    good: const AuraAmountValue(),
    over: const AuraAmountValue(amount: 2500),
    error: 'Enter a contribution within your plan limit',
    fails: (AuraAmountValue v) => _overLimit(v, money: 2000, percent: 15),
    locale: null,
  ),
  'no-cents': (
    label: 'Gift',
    help: 'Currency: JPY',
    currency: 'JPY',
    good: const AuraAmountValue(amount: 30000),
    over: const AuraAmountValue(amount: 80000),
    error: 'Enter a gift of 50,000 yen or less',
    fails: (AuraAmountValue v) => _overLimit(v, money: 50000, percent: 10),
    locale: null,
  ),
  'german': (
    label: 'Beitrag',
    help: 'Währung: EUR',
    currency: 'EUR',
    good: const AuraAmountValue(amount: 1250),
    over: const AuraAmountValue(amount: 2500),
    error: 'Geben Sie einen Beitrag innerhalb Ihres Limits ein',
    fails: (AuraAmountValue v) => _overLimit(v, money: 2000, percent: 15),
    locale: const Locale('de', 'DE'),
  ),
  'negative': (
    label: 'Adjustment',
    help: 'Taken off the next payment',
    currency: 'USD',
    good: const AuraAmountValue(amount: -40),
    over: const AuraAmountValue(amount: -900),
    error: 'Enter an adjustment of 500 dollars or less',
    fails: (AuraAmountValue v) => (v.amount ?? 0) < -(v.unit == AuraAmountUnit.currency ? 500 : 10),
    locale: null,
  ),
};

/// The answer, kept across states, and checked as it changes.
class _Demo extends StatefulWidget {
  const _Demo({super.key, required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  late AuraAmountValue _value = _seed;

  _Question get _question => _questions[widget.variant] ?? _questions['currency']!;

  AuraAmountValue get _seed => widget.state == 'error' ? _question.over : _question.good;

  @override
  void didUpdateWidget(_Demo old) {
    super.didUpdateWidget(old);
    if ((old.state == 'error') != (widget.state == 'error')) _value = _seed;
  }

  @override
  Widget build(BuildContext context) {
    final _Question q = _question;
    final bool enabled = widget.state != 'disabled';
    final Widget field = AuraField(
      label: q.label,
      helpText: q.help,
      errorText: q.fails(_value) ? q.error : null,
      enabled: enabled,
      dependentPending: widget.state == 'pending',
      child: AuraFixedPercentPicker(
        currencyCode: q.currency,
        value: _value,
        enabled: enabled,
        onChanged: (AuraAmountValue v) => setState(() => _value = v),
      ),
    );
    final Locale? locale = q.locale;
    if (locale == null) return field;
    return Localizations(
      locale: locale,
      delegates: const <LocalizationsDelegate<Object?>>[DefaultWidgetsLocalizations.delegate],
      child: field,
    );
  }
}
