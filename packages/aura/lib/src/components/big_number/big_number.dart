import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../kicker/kicker.dart';
import '../part/part.dart';
import '../value_primitives/value_primitives.dart';
import 'big_currency.dart';
import 'money_format.dart';
import 'sparkline.dart';

/// The change text's size: the `body` role at 12, its line height ratio kept (18)
/// (big-number.md, Variants: "Delta text"). No token holds it.
const double _deltaSize = 12;

/// The percent sign's drop below the figure's top at 40 (big-number.md, Variants: `percent`,
/// "top padding 18"). It scales with the figure's drawn size.
const double _percentSignTop = 18;

/// The trend line's gap to the change text, past `s1`: 6 in all (big-number.md, Variants:
/// "gap 6 (`s1 + 2`)").
const double _sparklineGapPastS1 = 2;

/// The gap between the percent's label and the percent (big-number.md, Variants: `inline`,
/// "6 gap").
const double _eyebrowGap = 6;

final RegExp _digit = RegExp('[0-9]');

/// How the hero amount is read (big-number.md, Variants).
enum AuraBigCurrencyKind {
  /// An amount: whole units in `ink.primary`, a leading minus when below zero.
  amount,

  /// A signed change: coloured by sign, led by a plus or minus glyph.
  delta,
}

/// What the hero value is (big-number.md, Variants).
enum AuraBigNumberUnit {
  /// Money, from [AuraBigNumber.currencyValue] and [AuraBigNumber.currencyCode].
  currency,

  /// A caller-formatted percent; the sign is drawn small beside it.
  percent,

  /// Any other caller-formatted number.
  plain,
}

/// Which way is good for the change (big-number.md, Variants: "Delta polarity").
enum AuraBigNumberMetric {
  /// Up is good.
  gain,

  /// Up is bad: taxes, costs, spending.
  cost,
}

/// Where the percent goes (big-number.md, Variants: "Percent placement").
enum AuraBigNumberPctPlacement {
  /// After the change, on its line.
  inline,

  /// In a chip at the end of the label row.
  topRight,
}

/// The big headline number on a dashboard, with its label, change and date note
/// (big-number.md).
///
/// Top to bottom: an optional label (with the percent in a chip at its end, for
/// [AuraBigNumberPctPlacement.topRight]), the value, the change line and a note. Say whether up
/// is good with [metric]; the change turns green or red to match. A money value counts to each
/// new amount. Assistive tech hears one line: label, value, change, percent, note.
class AuraBigNumber extends StatelessWidget {
  const AuraBigNumber({
    super.key,
    this.kicker,
    this.value = '',
    this.currencyValue,
    this.currencyCode,
    this.currencyKind = AuraBigCurrencyKind.amount,
    this.tween = true,
    this.unit = AuraBigNumberUnit.currency,
    this.size,
    this.metric = AuraBigNumberMetric.gain,
    this.delta,
    this.deltaPos,
    this.deltaSparkline = true,
    this.pct,
    this.pctEyebrow,
    this.pctKind = AuraPercentKind.delta,
    this.pctPlacement = AuraBigNumberPctPlacement.inline,
    this.trail,
    this.obfuscated = false,
    this.obfuscatedSemanticLabel,
  }) : assert(
         unit != AuraBigNumberUnit.currency || (currencyValue != null && currencyCode != null),
         'a currency value needs currencyValue and currencyCode',
       ),
       assert(unit == AuraBigNumberUnit.currency || value != '', 'a percent or plain value needs value'),
       assert(!obfuscated || obfuscatedSemanticLabel != null, 'a hidden value needs obfuscatedSemanticLabel'),
       assert(size == null || size > 0, 'size must be positive');

  /// The label above. Leave it out when a heading above already says what the number is.
  final String? kicker;

  /// The value for [AuraBigNumberUnit.percent] and [AuraBigNumberUnit.plain], formatted by the
  /// caller, without the percent sign.
  final String value;

  /// The amount for [AuraBigNumberUnit.currency].
  final num? currencyValue;

  /// The ISO 4217 code for [AuraBigNumberUnit.currency]. The amount is written as the locale
  /// writes this currency.
  final String? currencyCode;

  final AuraBigCurrencyKind currencyKind;

  /// Count to a new amount. Off under reduced motion and while [obfuscated].
  final bool tween;

  final AuraBigNumberUnit unit;

  /// The money figure's font size; null is 40. Symbol and decimals scale with it.
  final double? size;

  /// Which way is good: decides the change's colour and the percent's.
  final AuraBigNumberMetric metric;

  /// The change, formatted by the caller with words that carry its sign ("$184.25 more than
  /// last pay").
  final String? delta;

  /// Whether the change went up. Null draws the change in the quiet ink and no trend line.
  final bool? deltaPos;

  /// Show the small trend line before the change.
  final bool deltaSparkline;

  /// The percent change, as written: `5.2` is 5.2%.
  final double? pct;

  /// A label before the percent on the change line ("vs last pay").
  final String? pctEyebrow;

  /// The percent's meaning; null is [AuraPercentKind.delta].
  final AuraPercentKind? pctKind;

  final AuraBigNumberPctPlacement pctPlacement;

  /// The note at the bottom ("May 12 deposit").
  final String? trail;

  /// Hide the value behind X's; the change and the percent are left out, the note stays.
  final bool obfuscated;

  /// What assistive tech hears, alone, while [obfuscated]. Required then.
  final String? obfuscatedSemanticLabel;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final double? percent = obfuscated ? null : pct;
    final bool pill = percent != null && pctPlacement == AuraBigNumberPctPlacement.topRight;
    final bool inlinePercent = percent != null && !pill;
    final String? change = obfuscated ? null : delta;
    final Locale locale = Localizations.maybeLocaleOf(context) ?? const Locale('en', 'US');

    final Widget? kickerRow = kicker == null && !pill
        ? null
        : Padding(
            padding: EdgeInsetsDirectional.only(bottom: spacing.s2),
            child: AuraPart.around(
              id: 'kicker-row',
              builder: _drawsNothing,
              child: pill ? _pillRow(aura, percent) : _kicker(),
            ),
          );
    final Widget hero = AuraPart.around(id: 'hero-value', builder: _drawsNothing, child: _hero(context));
    final Widget? deltaLine = change == null && !inlinePercent
        ? null
        : Padding(
            padding: EdgeInsetsDirectional.only(top: spacing.s2),
            child: AuraPart.around(
              id: 'delta-line',
              builder: _drawsNothing,
              child: _deltaLine(aura, change, inlinePercent ? percent : null),
            ),
          );
    final Widget? trailLine = trail == null
        ? null
        : Padding(
            padding: EdgeInsetsDirectional.only(top: spacing.s2),
            child: AuraPart(
              id: 'trail-line',
              child: Text(trail!, style: aura.typography.note(color: aura.colors.ink.secondary)),
            ),
          );

    return Semantics(
      container: true,
      label: _semanticLabel(locale),
      excludeSemantics: true,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[?kickerRow, hero, ?deltaLine, ?trailLine],
      ),
    );
  }

  /// The one line assistive tech reads (big-number.md, Accessibility): label, value, change,
  /// percent and note, joined by ", "; while [obfuscated], [obfuscatedSemanticLabel] alone.
  String _semanticLabel(Locale locale) {
    if (obfuscated) return obfuscatedSemanticLabel ?? '';
    final String spokenValue = switch (unit) {
      AuraBigNumberUnit.currency => moneyParts(currencyValue!, currencyCode!, locale).written,
      AuraBigNumberUnit.percent => '$value%',
      AuraBigNumberUnit.plain => value,
    };
    return <String?>[
      kicker,
      spokenValue,
      delta,
      if (pct case final double p) _spokenPercent(p),
      trail,
    ].whereType<String>().where((String s) => s.isNotEmpty).join(', ');
  }

  /// The percent as spoken: its size alone, one decimal under 10, none from 10.
  static String _spokenPercent(double pct) {
    final double a = pct.abs();
    return '${a.toStringAsFixed(a < 10 ? 1 : 0)}%';
  }

  static Widget _drawsNothing(BuildContext context, bool drawn, Widget child) => child;

  Widget _kicker() => AuraPart(
    id: 'kicker',
    child: AuraKicker(text: kicker!),
  );

  /// The label, filling the row, and the percent chip at its end; with no label, the chip alone
  /// at the end.
  Widget _pillRow(AuraThemeData aura, double pct) => Row(
    children: <Widget>[
      if (kicker != null) ...<Widget>[Expanded(child: _kicker()), SizedBox(width: aura.spacing.s3)] else
        const Spacer(),
      AuraPart(
        id: 'percent-pill',
        child: AuraPercent(
          value: pct,
          kind: pctKind ?? AuraPercentKind.delta,
          metric: _percentMetric,
          size: AuraPercentSize.lg,
          shape: AuraPercentShape.pill,
        ),
      ),
    ],
  );

  AuraPercentMetric get _percentMetric =>
      metric == AuraBigNumberMetric.gain ? AuraPercentMetric.gain : AuraPercentMetric.cost;

  Widget _hero(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors colors = aura.colors;
    final String shown = obfuscated ? value.replaceAll(_digit, 'X') : value;
    switch (unit) {
      case AuraBigNumberUnit.currency:
        return BigCurrency(
          value: currencyValue!,
          currencyCode: currencyCode!,
          signed: currencyKind == AuraBigCurrencyKind.delta,
          size: size,
          tween: tween,
          masked: obfuscated,
        );
      case AuraBigNumberUnit.percent:
        final TextStyle figure = aura.typography.heroFigure;
        final double drawn = MediaQuery.textScalerOf(context).scale(figure.fontSize!);
        // The sign follows the number in either reading direction, as `18.5%` reads.
        return Directionality(
          textDirection: TextDirection.ltr,
          child: Row(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Flexible(
                child: AuraPart(
                  id: 'figure',
                  child: Text(shown, style: figure(color: colors.ink.primary)),
                ),
              ),
              Padding(
                padding: EdgeInsets.only(top: drawn * _percentSignTop / figure.fontSize!),
                child: AuraPart(
                  id: 'symbol',
                  child: Text('%', style: aura.typography.heroUnit(color: colors.ink.secondary)),
                ),
              ),
            ],
          ),
        );
      case AuraBigNumberUnit.plain:
        return AuraPart(
          id: 'figure',
          child: Text(shown, style: aura.typography.display(color: colors.ink.primary)),
        );
    }
  }

  /// The change's ink (big-number.md, Variants: "Delta polarity"): quiet with no direction;
  /// otherwise good when up is good and it went up, or up is bad and it went down.
  Color _deltaInk(AuraColors colors) {
    final bool? up = deltaPos;
    if (up == null) return colors.ink.secondary;
    final bool good = (metric == AuraBigNumberMetric.gain) == up;
    return good ? colors.positive.color : colors.negative.color;
  }

  /// The trend line and the change, then the percent's label and the percent. The two halves
  /// sit on one line when they fit; when they do not, the percent moves under the change, so
  /// nothing is squeezed or clipped at large text sizes.
  Widget _deltaLine(AuraThemeData aura, String? change, double? percent) {
    final AuraSpacing spacing = aura.spacing;
    final Color ink = _deltaInk(aura.colors);
    final bool? up = deltaPos;
    return Wrap(
      spacing: spacing.s3,
      runSpacing: spacing.s1,
      crossAxisAlignment: WrapCrossAlignment.center,
      children: <Widget>[
        if (change != null)
          Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (deltaSparkline && up != null) ...<Widget>[
                AuraPart(
                  id: 'sparkline',
                  child: Sparkline(rising: up, color: ink),
                ),
                SizedBox(width: spacing.s1 + _sparklineGapPastS1),
              ],
              Flexible(
                child: AuraPart(
                  id: 'delta',
                  child: Text(
                    change,
                    style: aura.typography.body.copyWith(fontSize: _deltaSize, color: ink),
                  ),
                ),
              ),
            ],
          ),
        if (percent != null)
          Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (pctEyebrow != null) ...<Widget>[
                Flexible(
                  child: AuraPart(
                    id: 'eyebrow',
                    child: AuraKicker(text: pctEyebrow!),
                  ),
                ),
                const SizedBox(width: _eyebrowGap),
              ],
              AuraPart(
                id: 'percent',
                child: AuraPercent(
                  value: percent,
                  kind: pctKind ?? AuraPercentKind.delta,
                  metric: _percentMetric,
                ),
              ),
            ],
          ),
      ],
    );
  }
}
