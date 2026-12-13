// Money written for a locale, cut into the pieces the big number draws (big-number.md, Variants:
// `currency`; Layout & behaviour: "locale-correct from `currencyCode`"). Not exported.
//
// The package has no locale database, so this holds the CLDR facts for the locales it carries:
// English (every region, and every language not listed), German, French, Spanish, Italian,
// Dutch, Portuguese (as in Brazil), Japanese and Chinese. A fuller source can replace the tables
// without touching the cutting.
import 'dart:ui' show Locale;

import 'package:flutter/foundation.dart' show immutable;

/// U+2212, the true minus. A hyphen is never a sign on screen.
const String moneyMinus = '−';

/// The amount whose digits, as X, stand in for a hidden one (big-number.md, States:
/// `obfuscated`, "format of 1111.11 with digits -> X").
const double moneyMaskSeed = 1111.11;

final RegExp _digit = RegExp('[0-9]');
final RegExp _letter = RegExp(r'\p{L}', unicode: true);

/// An amount of money in the pieces the hero draws: `−`, `$`, `3,737`, `.00`.
@immutable
class MoneyParts {
  const MoneyParts({
    required this.sign,
    required this.symbol,
    required this.symbolFirst,
    required this.whole,
    required this.fraction,
    required this.space,
  });

  /// -1, 0 or 1, once rounded to the currency's places: `-0.001` dollars is zero.
  final int sign;

  /// The currency's simple symbol (`$`, `€`), or its code when it has none.
  final String symbol;

  /// The symbol before the number (`$3,737.00`), or after it (`3.737,00 €`).
  final bool symbolFirst;

  /// The whole units, grouped: `3,737`.
  final String whole;

  /// The decimal separator and the minor units, `.00`; empty for a currency without them.
  final String fraction;

  /// What the locale writes between symbol and number: nothing, or a no-break space.
  final String space;

  bool get negative => sign < 0;

  /// The amount in the locale's simple currency format, signed with a hyphen as assistive tech
  /// reads it: `-$3,737.00`, `-3.737,00 €`.
  String get written {
    final String number = '$whole$fraction';
    final String body = symbolFirst ? '$symbol$space$number' : '$number$space$symbol';
    return negative ? '-$body' : body;
  }

  /// The same pieces with every digit as X: `$X,XXX.XX`.
  MoneyParts get masked => MoneyParts(
    sign: 0,
    symbol: symbol,
    symbolFirst: symbolFirst,
    whole: whole.replaceAll(_digit, 'X'),
    fraction: fraction.replaceAll(_digit, 'X'),
    space: space,
  );

  @override
  bool operator ==(Object other) =>
      other is MoneyParts &&
      other.sign == sign &&
      other.symbol == symbol &&
      other.symbolFirst == symbolFirst &&
      other.whole == whole &&
      other.fraction == fraction &&
      other.space == space;

  @override
  int get hashCode => Object.hash(sign, symbol, symbolFirst, whole, fraction, space);

  @override
  String toString() => 'MoneyParts($written)';
}

/// [value] in [currencyCode] (ISO 4217) as [locale] writes it. An unknown code is its own
/// symbol, with two decimals.
MoneyParts moneyParts(num value, String currencyCode, Locale locale) {
  assert(value.isFinite, 'a money amount must be finite');
  final String code = currencyCode.toUpperCase();
  final _MoneyStyle style = _MoneyStyle.of(locale);
  final int places = _places[code] ?? 2;
  final String digits = value.abs().toStringAsFixed(places);
  final int dot = digits.indexOf('.');
  final String whole = dot < 0 ? digits : digits.substring(0, dot);
  final String minor = dot < 0 ? '' : digits.substring(dot + 1);
  final bool zero = !digits.contains(RegExp('[1-9]'));
  final String symbol = _symbols[code] ?? code;
  // CLDR currency spacing: a symbol ending in a letter does not touch the digits.
  final String touching = String.fromCharCode(style.symbolFirst ? symbol.runes.last : symbol.runes.first);
  final String space = style.space.isEmpty && _letter.hasMatch(touching) ? ' ' : style.space;
  return MoneyParts(
    sign: zero ? 0 : (value < 0 ? -1 : 1),
    symbol: symbol,
    symbolFirst: style.symbolFirst,
    whole: _group(whole, style),
    fraction: minor.isEmpty ? '' : '${style.decimal}$minor',
    space: space,
  );
}

/// [whole] with the locale's grouping separator every three digits, once the leading group
/// would hold at least `minGrouping` digits (Spanish leaves `3737` whole).
String _group(String whole, _MoneyStyle style) {
  if (whole.length <= 3 || whole.length - 3 < style.minGrouping) return whole;
  final StringBuffer out = StringBuffer();
  for (int i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 == 0) out.write(style.group);
    out.write(whole[i]);
  }
  return out.toString();
}

/// How one locale writes an amount of money (CLDR `currencyFormat` and number symbols).
class _MoneyStyle {
  const _MoneyStyle({
    required this.group,
    required this.decimal,
    required this.symbolFirst,
    this.space = '',
    this.minGrouping = 1,
  });

  final String group;
  final String decimal;
  final bool symbolFirst;
  final String space;
  final int minGrouping;

  static _MoneyStyle of(Locale locale) => switch (locale.languageCode) {
    'de' => _german,
    'fr' => _french,
    'es' => _spanish,
    'it' => _italian,
    'nl' => _dutch,
    'pt' => _portuguese,
    _ => _english,
  };

  // ¤#,##0.00 (English, and the Japanese and Chinese patterns, which are the same).
  static const _MoneyStyle _english = _MoneyStyle(group: ',', decimal: '.', symbolFirst: true);
  // #,##0.00 ¤
  static const _MoneyStyle _german = _MoneyStyle(group: '.', decimal: ',', symbolFirst: false, space: ' ');
  static const _MoneyStyle _french = _MoneyStyle(group: ' ', decimal: ',', symbolFirst: false, space: ' ');
  static const _MoneyStyle _spanish = _MoneyStyle(
    group: '.',
    decimal: ',',
    symbolFirst: false,
    space: ' ',
    minGrouping: 2,
  );
  static const _MoneyStyle _italian = _MoneyStyle(group: '.', decimal: ',', symbolFirst: false, space: ' ');
  // ¤ #,##0.00
  static const _MoneyStyle _dutch = _MoneyStyle(group: '.', decimal: ',', symbolFirst: true, space: ' ');
  static const _MoneyStyle _portuguese = _MoneyStyle(group: '.', decimal: ',', symbolFirst: true, space: ' ');
}

/// Simple symbols by currency code; a code not here is written as itself.
const Map<String, String> _symbols = <String, String>{
  'USD': r'$',
  'CAD': r'$',
  'AUD': r'$',
  'NZD': r'$',
  'MXN': r'$',
  'HKD': r'$',
  'SGD': r'$',
  'EUR': '€',
  'GBP': '£',
  'JPY': '¥',
  'CNY': '¥',
  'INR': '₹',
  'KRW': '₩',
  'BRL': r'R$',
  'ZAR': 'R',
  'SEK': 'kr',
  'NOK': 'kr',
  'DKK': 'kr',
  'PLN': 'zł',
  'CZK': 'Kč',
  'HUF': 'Ft',
  'ILS': '₪',
  'TRY': '₺',
  'UAH': '₴',
  'PHP': '₱',
  'THB': '฿',
  'VND': '₫',
  'NGN': '₦',
};

/// Minor-unit places where they are not two (ISO 4217).
const Map<String, int> _places = <String, int>{
  'JPY': 0,
  'KRW': 0,
  'VND': 0,
  'CLP': 0,
  'ISK': 0,
  'PYG': 0,
  'UGX': 0,
  'BHD': 3,
  'JOD': 3,
  'KWD': 3,
  'OMR': 3,
  'TND': 3,
};
