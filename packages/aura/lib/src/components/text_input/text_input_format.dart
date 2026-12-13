// The entry rules and commit rules behind AuraTextInput's amount and duration types
// (text-input.md, Variants: Amount, Duration). Pure functions on text, so they are tested alone.
import 'package:flutter/services.dart';

final RegExp _digit = RegExp('[0-9]');
final RegExp _amountShape = RegExp(r'^(-?)(\d*)(?:\.(\d*))?$');
final RegExp _decimalHours = RegExp(r'^(\d*)\.(\d*)$');
final RegExp _colonHours = RegExp(r'^(\d+):(\d*)$');
final RegExp _bareDigits = RegExp(r'^\d+$');
final RegExp _fourDigits = RegExp(r'^[0-9]{4}$');
final RegExp _durationCharacter = RegExp('[0-9:.]');

/// Hours and minutes split at the colon, at most this many digits each (Duration: "hours max 2
/// digits, minutes max 2 digits").
const int _durationPart = 2;

/// Bare digits at this count take the colon (Duration: "at exactly four bare digits").
const int _derivedDigits = 4;

/// Minutes in an hour, for decimal hours (Duration: "fraction x 60").
const int _minutesPerHour = 60;

/// One edit: the old text is `prefix + removed + suffix` and the new is `prefix + inserted +
/// suffix`. A one-character insertion is a keystroke; a longer one is a paste.
class _Edit {
  factory _Edit(String before, String after) {
    final int most = before.length < after.length ? before.length : after.length;
    int start = 0;
    while (start < most && before.codeUnitAt(start) == after.codeUnitAt(start)) {
      start++;
    }
    int tail = 0;
    while (tail < most - start &&
        before.codeUnitAt(before.length - 1 - tail) == after.codeUnitAt(after.length - 1 - tail)) {
      tail++;
    }
    return _Edit._(
      start: start,
      removed: before.substring(start, before.length - tail),
      inserted: after.substring(start, after.length - tail),
      prefix: before.substring(0, start),
      suffix: before.substring(before.length - tail),
    );
  }

  const _Edit._({
    required this.start,
    required this.removed,
    required this.inserted,
    required this.prefix,
    required this.suffix,
  });

  final int start;
  final String removed, inserted, prefix, suffix;

  bool get isPaste => inserted.length > 1;
}

/// [value] without the characters at [drop], its selection moved with the text. The composing
/// range is let go: a character it covered may be gone.
TextEditingValue _without(TextEditingValue value, Set<int> drop) {
  if (drop.isEmpty) return value;
  final StringBuffer kept = StringBuffer();
  for (int i = 0; i < value.text.length; i++) {
    if (!drop.contains(i)) kept.writeCharCode(value.text.codeUnitAt(i));
  }
  int moved(int offset) => offset < 0 ? offset : offset - drop.where((int i) => i < offset).length;
  return TextEditingValue(
    text: kept.toString(),
    selection: value.selection.copyWith(
      baseOffset: moved(value.selection.baseOffset),
      extentOffset: moved(value.selection.extentOffset),
    ),
  );
}

/// [text] with its caret after the [digits]-th digit (0: at the start).
TextEditingValue _caretAfterDigits(String text, int digits) {
  int offset = 0;
  int seen = 0;
  while (offset < text.length && seen < digits) {
    if (_digit.hasMatch(text[offset])) seen++;
    offset++;
  }
  return TextEditingValue(
    text: text,
    selection: TextSelection.collapsed(offset: offset),
  );
}

/// How many digits come before [offset] in [text].
int _digitsBefore(String text, int offset) {
  final int end = offset.clamp(0, text.length);
  return _digit.allMatches(text.substring(0, end)).length;
}

/// `0830` as `08:30`: the colon after the second of four digits.
String _derive(String digits) => '${digits.substring(0, _durationPart)}:${digits.substring(_durationPart)}';

/// The amount's keystroke rule (text-input.md, Variants: Amount).
///
/// Digits and one `.`, and with [signed] one `-` as the first character. What the edit brings
/// that breaks this is dropped, so a keystroke that would add a second `.` leaves the value as
/// it was, and a paste keeps what fits.
class AmountEntryFormatter extends TextInputFormatter {
  const AmountEntryFormatter({required this.signed});

  final bool signed;

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    final _Edit edit = _Edit(oldValue.text, newValue.text);
    if (edit.inserted.isEmpty) return newValue;
    bool point = edit.prefix.contains('.') || edit.suffix.contains('.');
    final bool minusAfter = edit.suffix.contains('-');
    final Set<int> drop = <int>{};
    for (int i = 0; i < edit.inserted.length; i++) {
      final String c = edit.inserted[i];
      final int at = edit.start + i;
      final bool kept = switch (c) {
        '.' when !point => point = true,
        '-' => signed && at == 0 && !minusAfter,
        _ => _digit.hasMatch(c),
      };
      if (!kept) drop.add(at);
    }
    final TextEditingValue out = _without(newValue, drop);
    // Nothing of the edit survived: the value, caret included, is as it was.
    return out.text == oldValue.text ? oldValue : out;
  }
}

/// The duration's keystroke rule (text-input.md, Variants: Duration).
///
/// Digits and `:`, a `/` read as `:`. Four bare digits take a colon after the second; fewer stay
/// bare; a typed `H:MM` or `HH:MM` shape is kept. Decimal hours (`8.5`) are kept as typed.
/// Anything else a keystroke brings is rejected; a paste is cleaned to what fits.
class DurationEntryFormatter extends TextInputFormatter {
  const DurationEntryFormatter();

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    TextEditingValue value = newValue.text.contains('/')
        ? newValue.copyWith(text: newValue.text.replaceAll('/', ':'))
        : newValue;
    final _Edit edit = _Edit(oldValue.text, value.text);

    if (edit.inserted.isEmpty) return _afterDelete(oldValue, value, edit);

    // Other characters: a keystroke is rejected, a paste loses them.
    final Set<int> foreign = <int>{
      for (int i = 0; i < edit.inserted.length; i++)
        if (!_durationCharacter.hasMatch(edit.inserted[i])) edit.start + i,
    };
    if (foreign.isNotEmpty) {
      if (!edit.isPaste) return oldValue;
      value = _without(value, foreign);
    }
    final String text = value.text;

    // Decimal hours: digits with exactly one `.`, not reformatted while typing.
    if (text.contains('.')) return _decimalHours.hasMatch(text) ? value : oldValue;

    final int colons = ':'.allMatches(text).length;
    if (colons == 1) {
      final int at = text.indexOf(':');
      final int hours = at, minutes = text.length - at - 1;
      if (hours >= 1 && hours <= _durationPart && minutes <= _durationPart) return value;
    }
    if (colons == 0) {
      if (text.length < _derivedDigits) return value;
      if (text.length == _derivedDigits) {
        return _caretAfterDigits(_derive(text), _digitsBefore(text, value.selection.extentOffset));
      }
    }
    // A shape that does not fit: a keystroke is rejected; a paste keeps its first four digits.
    if (!edit.isPaste) return oldValue;
    final String digits = text.replaceAll(':', '');
    final String four = digits.length > _derivedDigits ? digits.substring(0, _derivedDigits) : digits;
    final int caret = _digitsBefore(text, value.selection.extentOffset).clamp(0, four.length);
    return _caretAfterDigits(four.length == _derivedDigits ? _derive(four) : four, caret);
  }

  TextEditingValue _afterDelete(TextEditingValue oldValue, TextEditingValue value, _Edit edit) {
    String text = value.text;
    if (text.contains('.')) return value;

    // The colon itself went, between four digits: it would come straight back, so the digit
    // beside it goes instead (backspace: before it; forward delete: after it).
    if (edit.removed == ':' && text.replaceAll(':', '').length == _derivedDigits) {
      final bool forward = oldValue.selection.isCollapsed && oldValue.selection.baseOffset == edit.start;
      final int gone = forward ? edit.start : edit.start - 1;
      if (gone >= 0 && gone < text.length) {
        final String digits = text.substring(0, gone) + text.substring(gone + 1);
        return TextEditingValue(
          text: digits,
          selection: TextSelection.collapsed(offset: gone),
        );
      }
    }

    final int at = text.indexOf(':');
    if (at >= 0 && (at == text.length - 1 || at == 0)) {
      // No stranded colon at the end, and none with no hours before it: back to bare digits.
      final int caret = _digitsBefore(text, value.selection.extentOffset);
      text = text.replaceAll(':', '');
      if (text.length == _derivedDigits) text = _derive(text);
      return _caretAfterDigits(text, caret);
    }
    if (at < 0 && text.length == _derivedDigits && _bareDigits.hasMatch(text)) {
      return _caretAfterDigits(_derive(text), _digitsBefore(text, value.selection.extentOffset));
    }
    return value;
  }
}

/// The amount on commit: padded to [fractionDigits] decimals (text-input.md, Variants: Amount).
///
/// `7.5` becomes `7.50` at two; an empty whole part becomes `0`; at zero the point goes. More
/// decimals than allowed are left as typed, for validation to report. Text with no digits, or
/// not of the amount's shape, is left. Null [fractionDigits] leaves everything.
String commitAmount(String text, int? fractionDigits) {
  if (fractionDigits == null) return text;
  final RegExpMatch? m = _amountShape.firstMatch(text);
  if (m == null) return text;
  final String sign = m[1]!, whole = m[2]!, fraction = m[3] ?? '';
  if (whole.isEmpty && fraction.isEmpty) return text;
  if (fraction.length > fractionDigits) return text;
  final String units = whole.isEmpty ? '0' : whole;
  if (fractionDigits == 0) return '$sign$units';
  return '$sign$units.${fraction.padRight(fractionDigits, '0')}';
}

/// The duration on commit, as `H:MM` (text-input.md, Variants: Duration).
///
/// `8` and `85` take `:00`; three or four bare digits split before the last two; a colon with
/// fewer than two minute digits is filled with zeros and more are cut to two; decimal hours turn
/// their fraction into minutes, rounded half up, 60 rolling into the next hour, the whole part's
/// width kept. What cannot be read (a lone `.`, no hours before the colon) is left as typed.
String commitDuration(String text) {
  final RegExpMatch? decimal = _decimalHours.firstMatch(text);
  if (decimal != null) {
    final String whole = decimal[1]!, fraction = decimal[2]!;
    if (whole.isEmpty && fraction.isEmpty) return text;
    BigInt hours = BigInt.parse(whole.isEmpty ? '0' : whole);
    int minutes = 0;
    if (fraction.isNotEmpty) {
      // fraction / scale x 60, rounded half up, in whole numbers so nothing is lost to floats.
      final BigInt scale = BigInt.from(10).pow(fraction.length);
      final BigInt twice = BigInt.parse(fraction) * BigInt.from(_minutesPerHour * 2) + scale;
      minutes = (twice ~/ (scale * BigInt.two)).toInt();
    }
    if (minutes == _minutesPerHour) {
      hours += BigInt.one;
      minutes = 0;
    }
    final String h = hours.toString().padLeft(whole.isEmpty ? 1 : whole.length, '0');
    return '$h:${minutes.toString().padLeft(_durationPart, '0')}';
  }
  final RegExpMatch? colon = _colonHours.firstMatch(text);
  if (colon != null) {
    final String m = colon[2]!;
    final String minutes = m.length >= _durationPart
        ? m.substring(0, _durationPart)
        : m.padRight(_durationPart, '0');
    return '${colon[1]}:$minutes';
  }
  if (_bareDigits.hasMatch(text)) {
    if (text.length <= _durationPart) return '$text:00';
    if (text.length <= _derivedDigits) {
      final int split = text.length - _durationPart;
      return '${text.substring(0, split)}:${text.substring(split)}';
    }
  }
  return text;
}

/// A value of exactly four ASCII digits as `HH:MM`, for a controller attached to a duration;
/// anything else unchanged (text-input.md, Variants: Duration).
String formatAttachedDuration(String text) => _fourDigits.hasMatch(text) ? _derive(text) : text;
