import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import '../value_primitives/value_primitives.dart';
import 'amount_format.dart';
import 'unit_toggle.dart';

/// The percent precision when none is given (fixed-percent-picker.md, API).
const int _defaultPercentDigits = 2;

/// The widest percent precision (fixed-percent-picker.md, API: "0-10").
const int _maxPercentDigits = 10;

/// What an amount is counted in (fixed-percent-picker.md, Variants).
enum AuraAmountUnit {
  /// Money, in the picker's currency.
  currency,

  /// A percentage: 12.75 is 12.75%.
  percent,
}

/// An amount and its unit, as one answer (fixed-percent-picker.md, Layout & behaviour).
///
/// [amount] is null while nothing, or only part of a number, has been typed. It must be finite.
@immutable
class AuraAmountValue {
  const AuraAmountValue({this.amount, this.unit = AuraAmountUnit.currency})
    : assert(
        amount == null || (amount >= -double.maxFinite && amount <= double.maxFinite),
        'an amount must be finite',
      );

  final num? amount;
  final AuraAmountUnit unit;

  @override
  bool operator ==(Object other) => other is AuraAmountValue && other.amount == amount && other.unit == unit;

  @override
  int get hashCode => Object.hash(amount, unit);

  @override
  String toString() => 'AuraAmountValue($amount ${unit.name})';
}

/// A box for an amount that is either money or a percentage, with two small buttons inside that
/// say which (fixed-percent-picker.md).
///
/// It is the control inside an [AuraField], which gives it its label, help and error. Set
/// [enabled] the same on both. The answer is [value], and every change comes back through
/// [onChanged] with the amount and unit together. Typed text is read in the reader's locale and
/// rounded half away from zero to the unit's places; switching units keeps the number, rounded to
/// the new unit's places. An answer that has to be rounded when it arrives (an initial value, a
/// new currency or precision) is reported through [onChanged] after the frame.
class AuraFixedPercentPicker extends StatefulWidget {
  const AuraFixedPercentPicker({
    super.key,
    required this.currencyCode,
    this.currencySemanticLabel,
    this.value = const AuraAmountValue(),
    this.onChanged,
    this.percentDecimalDigits = _defaultPercentDigits,
    this.enabled = true,
    this.semanticLabel,
    this.focusNode,
  }) : assert(currencyCode != '', 'currencyCode must not be empty'),
       assert(
         percentDecimalDigits >= 0 && percentDecimalDigits <= _maxPercentDigits,
         'percentDecimalDigits runs from 0 to 10',
       );

  /// The ISO 4217 code: it gives the symbol and the places.
  final String currencyCode;

  /// The currency's spoken name, localized. Null: [currencyCode].
  final String? currencySemanticLabel;

  final AuraAmountValue value;
  final ValueChanged<AuraAmountValue>? onChanged;

  /// The most places a percent keeps, 0 to 10.
  final int percentDecimalDigits;

  /// Takes typing and unit changes. Match the Field's.
  final bool enabled;

  /// The spoken name. Null: the Field's label.
  final String? semanticLabel;

  /// The editor's focus. Null: one of its own.
  final FocusNode? focusNode;

  @override
  State<AuraFixedPercentPicker> createState() => _AuraFixedPercentPickerState();
}

class _AuraFixedPercentPickerState extends State<AuraFixedPercentPicker>
    implements TextSelectionGestureDetectorBuilderDelegate {
  final _AmountController _text = _AmountController();
  final GlobalKey<EditableTextState> _editable = GlobalKey<EditableTextState>();
  late final TextSelectionGestureDetectorBuilder _gestures = TextSelectionGestureDetectorBuilder(delegate: this);
  late final TextInputFormatter _formatter = TextInputFormatter.withFunction(_format);
  FocusNode? _ownFocus;

  /// The answer as the picker holds it: what it last reported or was given, normalized.
  late AuraAmountValue _value;

  /// The last text the formatter let through, to fall back on when an entry is refused.
  TextEditingValue _accepted = TextEditingValue.empty;

  AmountWords? _words;
  bool _focused = false;
  bool _live = true;

  FocusNode get _focus => widget.focusNode ?? (_ownFocus ??= FocusNode(debugLabel: 'AuraFixedPercentPicker'));

  @override
  GlobalKey<EditableTextState> get editableTextKey => _editable;

  @override
  bool get forcePressEnabled => false;

  @override
  bool get selectionEnabled => _live;

  int _places(AuraAmountUnit unit) =>
      unit == AuraAmountUnit.currency ? currencyPlaces(widget.currencyCode) : widget.percentDecimalDigits;

  AuraAmountValue _normalized(AuraAmountValue v) {
    final num? amount = v.amount;
    if (amount == null) return v;
    return AuraAmountValue(amount: roundAmount(amount, _places(v.unit)), unit: v.unit);
  }

  @override
  void initState() {
    super.initState();
    _focus.addListener(_onFocus);
    _focused = _focus.hasFocus;
    _value = _normalized(widget.value);
    _reportIfRounded(widget.value);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final AmountWords words = AmountWords(
      Localizations.maybeLocaleOf(context) ?? const Locale('en', 'US'),
      widget.currencyCode,
    );
    if (words != _words) {
      _words = words;
      _show(replaceEntry: false);
    }
  }

  @override
  void didUpdateWidget(AuraFixedPercentPicker old) {
    super.didUpdateWidget(old);
    if (old.focusNode != widget.focusNode) {
      (old.focusNode ?? _ownFocus)?.removeListener(_onFocus);
      _focus.addListener(_onFocus);
      _focused = _focus.hasFocus;
    }
    final bool currencyChanged = old.currencyCode != widget.currencyCode;
    if (currencyChanged) _words = AmountWords(_words!.locale, widget.currencyCode);
    final bool configChanged = currencyChanged || old.percentDecimalDigits != widget.percentDecimalDigits;
    // A value the parent echoes back is the picker's own: the text typed so far stays.
    final bool replaced = old.value != widget.value && widget.value != _value;
    if (!configChanged && !replaced) return;
    final AuraAmountValue answer = replaced ? widget.value : _value;
    final AuraAmountValue next = _normalized(answer);
    final bool moved = next != _value;
    _value = next;
    _show(replaceEntry: replaced || moved);
    _reportIfRounded(answer);
  }

  @override
  void dispose() {
    _focus.removeListener(_onFocus);
    _ownFocus?.dispose();
    _text.dispose();
    super.dispose();
  }

  /// Rounding changed the answer it was handed: say so once the frame is done.
  void _reportIfRounded(AuraAmountValue given) {
    final AuraAmountValue settled = _value;
    if (settled == given) return;
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) widget.onChanged?.call(settled);
    });
  }

  /// Puts [_value] in the box: the resting format when unfocused; while editing, the editing
  /// format, but only when [replaceEntry] (the answer changed under the person typing).
  void _show({required bool replaceEntry}) {
    final AmountWords? words = _words;
    if (words == null) return;
    if (_focused) {
      if (!replaceEntry) return;
      final String text = words.editing(_value.amount, _places(_value.unit));
      _setText(TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length)));
    } else {
      // No selection at rest, so nothing offers to move a caret that is not there.
      _setText(TextEditingValue(text: _resting(words)));
    }
  }

  String _resting(AmountWords words) => _value.unit == AuraAmountUnit.currency
      ? words.money(_value.amount)
      : words.percent(_value.amount, widget.percentDecimalDigits);

  void _setText(TextEditingValue value) {
    _accepted = value;
    _text.value = value;
  }

  void _onFocus() {
    final bool focused = _focus.hasFocus;
    if (focused == _focused) return;
    _focused = focused;
    final AmountWords? words = _words;
    if (words == null) return;
    if (focused) {
      // The editing format, whole content selected, so typing replaces it.
      final String text = words.editing(_value.amount, _places(_value.unit));
      _setText(TextEditingValue(text: text, selection: TextSelection(baseOffset: 0, extentOffset: text.length)));
    } else {
      _commitPartial(words);
      _show(replaceEntry: true);
    }
    setState(() {});
  }

  /// Leaving with a trailing separator ("12.") keeps the number typed.
  void _commitPartial(AmountWords words) {
    if (_value.amount != null) return;
    final AmountEntry? entry = words.canonical(_text.text, 0, 0);
    if (entry == null || !entry.text.endsWith('.')) return;
    final AmountDecimal? number = AmountDecimal.tryParse(entry.text.substring(0, entry.text.length - 1));
    if (number == null) return;
    _emit(AuraAmountValue(amount: number.toNum(), unit: _value.unit));
  }

  void _emit(AuraAmountValue next) {
    if (next == _value) return;
    _value = next;
    widget.onChanged?.call(next);
  }

  /// Reads an edit: refuses anything but digits, a separator and a leading minus once made
  /// canonical, and rounds excess places away (fixed-percent-picker.md, Data rules).
  TextEditingValue _format(TextEditingValue before, TextEditingValue after) {
    final AmountWords? words = _words;
    // Text under composition is left alone until it is done.
    if (words == null || _composing(after)) return after;
    final AmountEntry? entry = words.canonical(after.text, after.selection.baseOffset, after.selection.extentOffset);
    if (entry == null || !entryPattern.hasMatch(entry.text)) return _accepted;
    final int places = _places(_value.unit);
    final AmountDecimal? number = AmountDecimal.tryParse(entry.text);
    final TextEditingValue next;
    if (number != null && number.fraction.length > places) {
      final String text = number.round(places).entryText(words.decimal);
      next = TextEditingValue(text: text, selection: TextSelection.collapsed(offset: text.length));
    } else {
      next = TextEditingValue(
        text: entry.text.replaceAll('.', words.decimal),
        selection: TextSelection(baseOffset: entry.base, extentOffset: entry.extent),
      );
    }
    _accepted = next;
    return next;
  }

  void _onChanged(String text) {
    final AmountWords? words = _words;
    if (words == null || _composing(_text.value)) return;
    final AmountEntry? entry = words.canonical(text, 0, 0);
    // A lone minus, a lone separator or a trailing one is a partial entry: no amount yet.
    final AmountDecimal? number = entry == null || entry.text.endsWith('.') ? null : AmountDecimal.tryParse(entry.text);
    _emit(AuraAmountValue(amount: number?.toNum(), unit: _value.unit));
  }

  /// Switches units: the number stays, rounded to the new unit's places.
  void _select(int index) {
    final AuraAmountUnit unit = AuraAmountUnit.values[index];
    if (!_live || unit == _value.unit) return;
    final num? amount = _value.amount;
    _emit(AuraAmountValue(amount: amount == null ? null : roundAmount(amount, _places(unit)), unit: unit));
    // A partial entry keeps its text; a number shows rounded.
    _show(replaceEntry: amount != null);
    setState(() {});
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final AmountWords words = _words!;
    final AuraFieldScope? field = AuraFieldScope.maybeOf(context);
    final bool live = widget.enabled && !(field?.dependentPending ?? false);
    _live = live;
    _text.typography = aura.typography;

    final String? name = widget.semanticLabel ?? field?.label;
    String spoken(String unit) => name == null || name.isEmpty ? unit : '$name $unit';
    final String currencyName = widget.currencySemanticLabel ?? widget.currencyCode;
    final String unitName = _value.unit == AuraAmountUnit.currency ? currencyName : words.percentSign;

    final TextStyle figures = aura.typography.tabular(aura.typography.label);
    // The amount is written left to right in every locale carried; it starts at the reading
    // direction's start.
    final TextAlign align = Directionality.of(context) == TextDirection.rtl ? TextAlign.right : TextAlign.left;

    final Widget editable = EditableText(
      key: _editable,
      controller: _text,
      focusNode: _focus,
      readOnly: !live,
      style: figures(color: live ? colors.ink.primary : colors.ink.quaternary),
      cursorColor: colors.brand.primary,
      backgroundCursorColor: colors.ink.tertiary,
      selectionColor: colors.selection.container,
      textAlign: align,
      textDirection: TextDirection.ltr,
      keyboardType: const TextInputType.numberWithOptions(signed: true, decimal: true),
      textInputAction: TextInputAction.done,
      autocorrect: false,
      enableSuggestions: false,
      smartDashesType: SmartDashesType.disabled,
      smartQuotesType: SmartQuotesType.disabled,
      inputFormatters: <TextInputFormatter>[_formatter],
      onChanged: _onChanged,
      onEditingComplete: () => _focus.unfocus(),
      onTapOutside: (PointerDownEvent _) => _focus.unfocus(),
      rendererIgnoresPointer: true,
      enableInteractiveSelection: live,
      selectAllOnFocus: true,
    );

    final Widget editor = AuraPart.around(
      id: 'amount-editor',
      child: ExcludeFocus(
        excluding: !live,
        child: IgnorePointer(
          ignoring: !live,
          // The whole editor area, not only the text, takes the tap.
          child: _gestures.buildGestureDetector(
            behavior: HitTestBehavior.translucent,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  Stack(
                    children: <Widget>[
                      Positioned.fill(
                        child: ValueListenableBuilder<TextEditingValue>(
                          valueListenable: _text,
                          builder: (BuildContext context, TextEditingValue value, Widget? _) => value.text.isNotEmpty
                              ? const SizedBox.shrink()
                              : ExcludeSemantics(
                                  child: IgnorePointer(
                                    child: Align(
                                      alignment: AlignmentDirectional.centerStart,
                                      child: AuraPart(
                                        id: 'placeholder',
                                        child: Text.rich(
                                          aura.typography.tabularSpan(
                                            words.placeholder(_places(_value.unit)),
                                            figures(color: colors.ink.quaternary),
                                          ),
                                          textDirection: TextDirection.ltr,
                                          maxLines: 1,
                                          softWrap: false,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                        ),
                      ),
                      // A bare editable text has no tap or focus action for assistive tech.
                      Semantics(
                        label: spoken(unitName),
                        hint: field?.requiredLabel,
                        enabled: live,
                        onTap: live ? () => _editable.currentState?.requestKeyboard() : null,
                        onFocus: live ? () => _focus.requestFocus() : null,
                        child: AuraPart(id: 'amount-text', child: editable),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );

    // The gallery's held states belong to the Field round the picker, not to each unit button.
    final Widget toggle = AuraShownState(
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        child: UnitToggle(
          labels: <String>[words.currencySymbol, words.percentSign],
          spokenLabels: <String>[spoken(currencyName), spoken(words.percentSign)],
          selected: _value.unit.index,
          enabled: live,
          onSelect: _select,
        ),
      ),
    );

    // Taps on the unit buttons stay inside: they do not end the editing.
    return TextFieldTapRegion(
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(vertical: aura.spacing.s1),
        child: Row(
          children: <Widget>[
            Expanded(child: editor),
            SizedBox(width: aura.spacing.s2),
            toggle,
          ],
        ),
      ),
    );
  }
}

/// An input method is still composing text in [value].
bool _composing(TextEditingValue value) => value.composing.isValid && !value.composing.isCollapsed;

/// Draws the amount with tabular figures on its digits only (typography.md, Tabular figures).
class _AmountController extends TextEditingController {
  AuraTypography? typography;

  @override
  TextSpan buildTextSpan({required BuildContext context, TextStyle? style, required bool withComposing}) {
    final AuraTypography? t = typography;
    final bool composing = withComposing && value.isComposingRangeValid;
    if (t == null || style == null || composing) {
      return super.buildTextSpan(context: context, style: style, withComposing: withComposing);
    }
    return t.tabularSpan(text, style);
  }
}
