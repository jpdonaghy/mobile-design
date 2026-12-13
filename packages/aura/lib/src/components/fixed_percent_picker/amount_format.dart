// The arithmetic and the words of an AuraFixedPercentPicker's amount (fixed-percent-picker.md,
// Layout & behaviour: Data rules; States). Not exported.
//
// The package has no locale database. Money is written by the big number's tables (the currency
// symbol, its minor-unit places, and the locale's money pattern), so one currency code reads the
// same everywhere in the system. The number facts below (decimal and grouping separators, the
// percent pattern) are the CLDR facts for the same locales: English (every region, and every
// language not listed), German, French, Spanish, Italian, Dutch, Portuguese, Japanese, Chinese.
import 'dart:ui' show Locale;

import 'package:flutter/foundation.dart' show immutable;

import '../big_number/money_format.dart';

/// What an entry may be once canonical (fixed-percent-picker.md, Data rules).
final RegExp entryPattern = RegExp(r'^-?\d*\.?\d*$');

/// The zero of each run of decimal digits a keyboard may type, mapped to `0-9` on entry: ASCII,
/// Arabic-Indic, Extended Arabic-Indic, NKo, the Indic scripts, Thai, Lao, Tibetan, Myanmar,
/// Khmer, Mongolian and fullwidth.
const List<int> _digitZeros = <int>[
  0x0030, 0x0660, 0x06F0, 0x07C0, 0x0966, 0x09E6, 0x0A66, 0x0AE6, 0x0B66, 0x0BE6, 0x0C66, //
  0x0CE6, 0x0D66, 0x0E50, 0x0ED0, 0x0F20, 0x1040, 0x17E0, 0x1810, 0xFF10,
];

/// Signs read as a minus: hyphen-minus, the true minus, small and fullwidth hyphen-minus, and the
/// two hyphens.
const Set<int> _minuses = <int>{0x002D, 0x2212, 0xFE63, 0xFF0D, 0x2010, 0x2011};

/// Percent signs: ASCII, Arabic and fullwidth.
const Set<int> _percents = <int>{0x0025, 0x066A, 0xFF05};

/// Directional marks, embeddings, overrides and isolates; zero-width space and the byte-order
/// mark.
bool _isMark(int r) =>
    r == 0x200E || r == 0x200F || r == 0x061C || (r >= 0x202A && r <= 0x202E) || (r >= 0x2066 && r <= 0x2069) ||
    r == 0x200B || r == 0xFEFF;

/// An entry once canonical, with where the selection falls in it.
@immutable
class AmountEntry {
  const AmountEntry(this.text, this.base, this.extent);

  /// Digits, at most one `.`, at most one leading `-`; not yet checked against [entryPattern].
  final String text;
  final int base;
  final int extent;
}

/// A decimal number written out exactly, so rounding is done on its digits and never on a
/// binary fraction: 1.005 at two places is 1.01.
@immutable
class AmountDecimal {
  const AmountDecimal(this.negative, this.whole, this.fraction);

  /// [text] as canonical entry (`-12.5`, `.5`, `12.`), or null when it holds no digit.
  static AmountDecimal? tryParse(String text) {
    if (!entryPattern.hasMatch(text) || !text.contains(RegExp('[0-9]'))) return null;
    final bool negative = text.startsWith('-');
    final String body = negative ? text.substring(1) : text;
    final int dot = body.indexOf('.');
    return AmountDecimal(
      negative,
      dot < 0 ? body : body.substring(0, dot),
      dot < 0 ? '' : body.substring(dot + 1),
    );
  }

  /// [value]'s shortest exact decimal, as Dart writes a number (`1.005`, `1e-7`, `1.5e+21`).
  factory AmountDecimal.of(num value) {
    assert(value.isFinite, 'an amount must be finite');
    final String written = value.abs().toString().toLowerCase();
    final int e = written.indexOf('e');
    final String mantissa = e < 0 ? written : written.substring(0, e);
    final int exponent = e < 0 ? 0 : int.parse(written.substring(e + 1));
    final int dot = mantissa.indexOf('.');
    final String digits = mantissa.replaceAll('.', '');
    final int point = (dot < 0 ? mantissa.length : dot) + exponent;
    final String whole, fraction;
    if (point >= digits.length) {
      whole = digits.padRight(point, '0');
      fraction = '';
    } else if (point <= 0) {
      whole = '0';
      fraction = '${'0' * -point}$digits';
    } else {
      whole = digits.substring(0, point);
      fraction = digits.substring(point);
    }
    return AmountDecimal(value < 0, whole, fraction).trimmed;
  }

  final bool negative;

  /// The whole units' digits, ungrouped; may be empty for an entry such as `.5`.
  final String whole;

  /// The digits after the separator, as many as were written.
  final String fraction;

  bool get isZero => !'$whole$fraction'.contains(RegExp('[1-9]'));

  /// No leading zeros in [whole] (one `0` is kept) and no trailing zeros in [fraction].
  AmountDecimal get trimmed {
    String w = whole.replaceFirst(RegExp('^0+'), '');
    if (w.isEmpty) w = '0';
    final String f = fraction.replaceFirst(RegExp(r'0+$'), '');
    return AmountDecimal(negative && !(w == '0' && f.isEmpty), w, f);
  }

  /// Rounded half away from zero to [places]; unchanged when it has no more than that. The
  /// result has exactly [places] fraction digits.
  AmountDecimal round(int places) {
    if (fraction.length <= places) return this;
    final bool up = fraction.codeUnitAt(places) >= 0x35; // '5'
    String digits = '${whole.isEmpty ? '0' : whole}${fraction.substring(0, places)}';
    if (up) {
      final List<int> units = digits.codeUnits.toList();
      int i = units.length - 1;
      while (i >= 0 && units[i] == 0x39) {
        units[i] = 0x30;
        i--;
      }
      if (i < 0) {
        units.insert(0, 0x31);
      } else {
        units[i]++;
      }
      digits = String.fromCharCodes(units);
    }
    final int cut = digits.length - places;
    final AmountDecimal rounded = AmountDecimal(negative, digits.substring(0, cut), digits.substring(cut));
    // A rounded zero has no sign: -0.001 at two places is 0.00.
    return rounded.isZero ? AmountDecimal(false, rounded.whole, rounded.fraction) : rounded;
  }

  /// The number: an int when it is whole, else a double; zero is the int 0.
  num toNum() {
    final AmountDecimal t = trimmed;
    if (t.isZero) return 0;
    return num.parse('${t.negative ? '-' : ''}${t.whole}${t.fraction.isEmpty ? '' : '.${t.fraction}'}');
  }

  /// As typed while editing: a hyphen for a minus, [decimal] for the separator, no grouping, and
  /// every fraction digit kept.
  String entryText(String decimal) =>
      '${negative ? '-' : ''}${whole.isEmpty ? '0' : whole}${fraction.isEmpty ? '' : '$decimal$fraction'}';
}

/// [value] rounded half away from zero to [places], in exact decimal arithmetic.
num roundAmount(num value, int places) => AmountDecimal.of(value).round(places).toNum();

/// The minor-unit places of [currencyCode]: 2 for USD, 0 for JPY, 3 for KWD; 2 for a code the
/// tables do not know.
int currencyPlaces(String currencyCode) {
  final String fraction = moneyParts(0, currencyCode, const Locale('en')).fraction;
  return fraction.isEmpty ? 0 : fraction.length - 1;
}

/// How one locale writes the amount of one currency: the words the picker draws, and the way
/// typed text is read back.
@immutable
class AmountWords {
  AmountWords(this.locale, this.currencyCode)
    : _style = _NumberStyle.of(locale),
      currencySymbol = moneyParts(0, currencyCode, locale).symbol;

  final Locale locale;
  final String currencyCode;
  final _NumberStyle _style;

  /// The currency's symbol as the locale writes it (`$`, `€`), or its code when it has none.
  final String currencySymbol;

  /// The locale's percent symbol.
  String get percentSign => '%';

  /// The locale's decimal separator.
  String get decimal => _style.decimal;

  /// The zero at [places]: `0.00`, `0,00`, `0`.
  String placeholder(int places) => places == 0 ? '0' : '0${_style.decimal}${'0' * places}';

  /// The editing format of [amount]: the locale's separator, no grouping, no symbol, the true
  /// value's digits only (`1234.5`). Empty for no amount.
  String editing(num? amount, int places) {
    if (amount == null) return '';
    final AmountDecimal d = AmountDecimal.of(amount).round(places).trimmed;
    return d.entryText(_style.decimal);
  }

  /// The resting format of [amount] in money: symbol, grouping and the currency's places, signed
  /// with a true minus (`−$1,234.50`, `1.234,50 €`). Empty for no amount.
  String money(num? amount) {
    if (amount == null) return '';
    final MoneyParts parts = moneyParts(amount, currencyCode, locale);
    final String number = '${parts.whole}${parts.fraction}';
    final String body = parts.symbolFirst
        ? '${parts.symbol}${parts.space}$number'
        : '$number${parts.space}${parts.symbol}';
    return parts.negative ? '$moneyMinus$body' : body;
  }

  /// The resting format of [amount] as a percent: grouped as the locale groups, at [places], then
  /// the percent sign as the locale places it (`12.50%`, `12,50 %`). Empty for no amount.
  String percent(num? amount, int places) {
    if (amount == null) return '';
    final AmountDecimal d = AmountDecimal.of(amount).round(places);
    final String fraction = d.fraction.padRight(places, '0');
    final String number = '${_group(d.whole)}${places == 0 ? '' : '${_style.decimal}$fraction'}';
    return '${d.negative ? moneyMinus : ''}$number${_style.percentSpace}$percentSign';
  }

  /// [text] as typed, made canonical: locale digits and minus signs mapped, the locale's decimal
  /// separator as `.`, and the currency symbol and code, percent signs, grouping separators,
  /// white space and directional marks dropped. Null when it holds anything else.
  AmountEntry? canonical(String text, int base, int extent) {
    final StringBuffer out = StringBuffer();
    int? outBase, outExtent;
    final String code = currencyCode.toUpperCase();
    int i = 0;
    while (i < text.length) {
      if (i == base) outBase = out.length;
      if (i == extent) outExtent = out.length;
      final int r = text.codeUnitAt(i);
      // Several code units are skipped at once only for a symbol or code: their own letters.
      int? skip;
      if (code.isNotEmpty && text.length - i >= code.length && text.substring(i, i + code.length).toUpperCase() == code) {
        skip = code.length;
      } else if (currencySymbol.isNotEmpty && text.startsWith(currencySymbol, i)) {
        skip = currencySymbol.length;
      }
      if (skip != null) {
        for (int k = 1; k < skip; k++) {
          if (i + k == base) outBase = out.length;
          if (i + k == extent) outExtent = out.length;
        }
        i += skip;
        continue;
      }
      final int? digit = _digitOf(r);
      if (digit != null) {
        out.writeCharCode(0x30 + digit);
      } else if (text.startsWith(_style.decimal, i) || _alternateDecimals(r)) {
        out.write('.');
      } else if (_minuses.contains(r)) {
        out.write('-');
      } else if (text.startsWith(_style.group, i) ||
          _percents.contains(r) ||
          _isMark(r) ||
          String.fromCharCode(r).trim().isEmpty) {
        // Dropped.
      } else {
        return null;
      }
      i++;
    }
    final String canonical = out.toString();
    return AmountEntry(
      canonical,
      outBase ?? canonical.length,
      outExtent ?? canonical.length,
    );
  }

  /// A fullwidth full stop or comma where it is the locale's separator, as a Japanese or Chinese
  /// keyboard types it.
  bool _alternateDecimals(int r) => (r == 0xFF0E && _style.decimal == '.') || (r == 0xFF0C && _style.decimal == ',');

  /// [whole] with the grouping separator every three digits, once the leading group would hold
  /// at least `minGrouping` digits.
  String _group(String whole) {
    if (whole.length <= 3 || whole.length - 3 < _style.minGrouping) return whole;
    final StringBuffer out = StringBuffer();
    for (int i = 0; i < whole.length; i++) {
      if (i > 0 && (whole.length - i) % 3 == 0) out.write(_style.group);
      out.write(whole[i]);
    }
    return out.toString();
  }

  @override
  bool operator ==(Object other) =>
      other is AmountWords && other.locale == locale && other.currencyCode == currencyCode;

  @override
  int get hashCode => Object.hash(locale, currencyCode);
}

int? _digitOf(int r) {
  for (final int zero in _digitZeros) {
    if (r >= zero && r <= zero + 9) return r - zero;
  }
  return null;
}

/// How one locale writes a plain number and a percent (CLDR number symbols, `percentFormat`).
@immutable
class _NumberStyle {
  const _NumberStyle({required this.decimal, required this.group, this.minGrouping = 1, this.percentSpace = ''});

  final String decimal;
  final String group;
  final int minGrouping;

  /// Between the number and the percent sign: nothing, or a no-break space.
  final String percentSpace;

  static _NumberStyle of(Locale locale) => switch (locale.languageCode) {
    'de' => _german,
    'fr' => _french,
    'es' => _spanish,
    'it' || 'nl' || 'pt' => _commaDecimal,
    _ => _english,
  };

  // #,##0% (English, Japanese, Chinese).
  static const _NumberStyle _english = _NumberStyle(decimal: '.', group: ',');
  // #,##0 %
  static const _NumberStyle _german = _NumberStyle(decimal: ',', group: '.', percentSpace: '\u00A0');
  static const _NumberStyle _french = _NumberStyle(decimal: ',', group: '\u202F', percentSpace: '\u202F');
  static const _NumberStyle _spanish = _NumberStyle(
    decimal: ',',
    group: '.',
    minGrouping: 2,
    percentSpace: '\u00A0',
  );
  // #,##0% with a comma for the decimal (Italian, Dutch, Portuguese).
  static const _NumberStyle _commaDecimal = _NumberStyle(decimal: ',', group: '.');
}
