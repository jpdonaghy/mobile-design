import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../value_primitives/value_primitives.dart';
import 'money_format.dart';

// The lockup's proportions, as fractions of the figure's drawn size (big-number.md, Variants:
// `currency` and `currencyKind: delta`). No token holds them.

/// The symbol sits this far below the figure's top: 10% (4 at 40).
const double _symbolTop = 0.10;

/// The decimals sit this far below the figure's top: 5% (2 at 40).
const double _decimalsTop = 0.05;

/// A signed change's plus or minus glyph: 45% of the figure (18 at 40).
const double _signSize = 0.45;

/// The glyph sits this far below the figure's top: 18% (7.2 at 40).
const double _signTop = 0.18;

/// The space between symbol and figure at the default size (big-number.md, Variants: "2 gap").
const double _symbolGap = 2;

/// The big money figure: whole units large, symbol and decimals small and raised
/// (big-number.md, Variants: `currency`). Private to the big number: it has no spec of its own.
///
/// The figures count to a new amount on the value tween; the sign, the glyph and the colour
/// follow the new amount at once. It scales down to fit the width it is given, never up. Its
/// pieces keep the order a number reads in, left to right, in either reading direction.
class BigCurrency extends StatelessWidget {
  const BigCurrency({
    super.key,
    required this.value,
    required this.currencyCode,
    required this.signed,
    required this.size,
    required this.tween,
    required this.masked,
  });

  final num value;
  final String currencyCode;

  /// A signed change: coloured by sign, with a plus or minus glyph in place of the minus.
  final bool signed;

  /// The figure's font size; null is the `heroFigure` role's.
  final double? size;

  final bool tween;

  /// Every digit drawn as X, with no sign and no change colour.
  final bool masked;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors colors = aura.colors;
    final Locale locale = Localizations.maybeLocaleOf(context) ?? const Locale('en', 'US');
    MoneyParts cut(num v) => moneyParts(v, currencyCode, locale);
    final MoneyParts target = masked ? cut(moneyMaskSeed).masked : cut(value);

    // `size` scales figure and unit together (size / 40); text scale moves the offsets with them.
    final TextStyle figureRole = aura.typography.heroFigure, unitRole = aura.typography.heroUnit;
    final double scale = (size ?? figureRole.fontSize!) / figureRole.fontSize!;
    final TextStyle figureStyle = _scaled(figureRole, scale);
    final TextStyle unitStyle = _scaled(unitRole, scale);
    final double drawn = MediaQuery.textScalerOf(context).scale(figureStyle.fontSize!);

    final bool colourBySign = signed && !masked;
    final Color signInk = switch (target.sign) {
      > 0 => colors.positive.color,
      < 0 => colors.negative.color,
      _ => colors.ink.primary,
    };
    final Color figureInk = colourBySign ? signInk : colors.ink.primary;
    final Color unitInk = colourBySign ? signInk : colors.ink.secondary;

    // The figures count; whatever is masked holds still.
    Widget figures(String Function(MoneyParts parts) pick, TextStyle style) => masked
        ? Text(pick(target), style: style)
        : AuraTweenNumber(value: value, formatter: (num v) => pick(cut(v)), style: style, tween: tween);

    final Widget? sign = switch ((colourBySign, target.sign)) {
      (true, 0) => null,
      (true, final int s) => Padding(
        padding: EdgeInsetsDirectional.only(top: drawn * _signTop, end: aura.spacing.s1),
        child: AuraPart(
          id: 'sign',
          child: AuraIcon(
            name: s > 0 ? AuraIconName.plus : AuraIconName.minus,
            size: drawn * _signSize,
            color: signInk,
          ),
        ),
      ),
      (false, < 0) => AuraPart(
        id: 'sign',
        child: Text(moneyMinus, style: figureStyle(color: colors.ink.secondary)),
      ),
      _ => null,
    };
    final Widget symbol = Padding(
      padding: EdgeInsetsDirectional.only(top: drawn * _symbolTop),
      child: AuraPart(
        id: 'symbol',
        child: Text(target.symbol, style: unitStyle(color: unitInk)),
      ),
    );
    final Widget gap = SizedBox(width: _symbolGap * scale);
    final Widget whole = AuraPart(
      id: 'figure',
      child: figures((MoneyParts p) => p.whole, figureStyle(color: figureInk)),
    );
    final Widget? fraction = target.fraction.isEmpty
        ? null
        : Padding(
            padding: EdgeInsetsDirectional.only(top: drawn * _decimalsTop),
            child: AuraPart(
              id: 'decimals',
              child: figures((MoneyParts p) => p.fraction, unitStyle(color: unitInk)),
            ),
          );

    return FittedBox(
      fit: BoxFit.scaleDown,
      alignment: AlignmentDirectional.centerStart,
      // A number reads left to right in every language: in right to left only its place on the
      // line mirrors, never the order of its pieces (`.00` before `3,737` would be another number).
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: Row(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            ?sign,
            if (target.symbolFirst) ...<Widget>[symbol, gap],
            whole,
            ?fraction,
            if (!target.symbolFirst) ...<Widget>[gap, symbol],
          ],
        ),
      ),
    );
  }

  /// [role] at [scale] times its size and tracking; its line height is a ratio and follows.
  static TextStyle _scaled(TextStyle role, double scale) => scale == 1
      ? role
      : role.copyWith(fontSize: role.fontSize! * scale, letterSpacing: (role.letterSpacing ?? 0) * scale);
}
