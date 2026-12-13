import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import 'time_picker_logic.dart';

/// The segment's border, painted inside its box (time-picker.md, Sizes / Dimensions: Border).
const double _borderWidth = 1;

/// The gap the text engine keeps between the text and the caret, beside the caret's own width.
/// It is reserved at the right of a text box in either reading direction.
const double _caretGap = 1;

/// The sizes of one register (time-picker.md, Variants): a segment's or a meridiem button's
/// unit box, and the type its number and its meridiem label take.
@immutable
class TimePickerMetrics {
  const TimePickerMetrics._({
    required this.unitWidth,
    required this.unitHeight,
    required this.number,
    required this.meridiemLabel,
    required this.colonPadding,
    required this.meridiemGap,
  });

  /// Form: 48 x 48 at every density. Hero: `controlH + s5` by `controlH + s2`.
  factory TimePickerMetrics.of(AuraThemeData aura, {required bool hero}) {
    final AuraSpacing spacing = aura.spacing;
    final AuraTypography type = aura.typography;
    if (hero) {
      return TimePickerMetrics._(
        unitWidth: spacing.controlH + spacing.s5,
        unitHeight: spacing.controlH + spacing.s2,
        // Inputs cannot take mixed runs, so the whole string is tabular (typography.md).
        number: type.tabular(type.headline),
        meridiemLabel: type.label,
        colonPadding: spacing.s2,
        meridiemGap: spacing.s3,
      );
    }
    final double unit = aura.affordance.standardTapTarget;
    return TimePickerMetrics._(
      unitWidth: unit,
      unitHeight: unit,
      number: type.tabular(type.label),
      meridiemLabel: type.labelSmall,
      colonPadding: spacing.s1,
      meridiemGap: spacing.s2,
    );
  }

  final double unitWidth;
  final double unitHeight;

  /// The hour, the minute, their dashes and the colon, without a colour.
  final TextStyle number;

  /// AM and PM, without a colour.
  final TextStyle meridiemLabel;

  /// Either side of the colon.
  final double colonPadding;

  /// From the minute to the meridiem pair.
  final double meridiemGap;
}

/// The size of a box that holds [texts] in [style] on one line at the current text scale: the
/// unit, or more when scaled text needs more, with [pad] clear at each side.
Size timePickerBox(
  BuildContext context, {
  required Iterable<String> texts,
  required TextStyle style,
  required double unitWidth,
  required double unitHeight,
  required double pad,
}) {
  final TextScaler scaler = MediaQuery.textScalerOf(context);
  double width = 0;
  double height = 0;
  for (final String text in texts) {
    final TextPainter painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textDirection: TextDirection.ltr,
      textScaler: scaler,
      maxLines: 1,
    )..layout();
    width = math.max(width, painter.width);
    height = math.max(height, painter.height);
    painter.dispose();
  }
  return Size(math.max(unitWidth, width + 2 * pad), math.max(unitHeight, height));
}

/// Keeps a segment to what its typing rules allow (time-picker.md, Hour typing; Minute typing),
/// and remembers whether the last edit typed a digit, for the hour's move to the minute.
class TimeSegmentFormatter extends TextInputFormatter {
  TimeSegmentFormatter(this.max);

  /// The largest value the segment takes: 12, 23 or 59.
  int max;

  /// Whether the last edit that changed the text typed a digit.
  bool typed = false;

  @override
  TextEditingValue formatEditUpdate(TextEditingValue oldValue, TextEditingValue newValue) {
    if (oldValue.text == newValue.text) return newValue;
    typed = auraTimeTyped(oldValue.text, newValue.text);
    final String kept = auraTimeSegmentEdit(oldValue.text, newValue.text, max: max);
    if (kept == newValue.text) return newValue;
    return TextEditingValue(text: kept, selection: TextSelection.collapsed(offset: kept.length));
  }
}

/// One hour or minute box (time-picker.md, Anatomy 1 and 3): a two-digit numeric text field,
/// dashes while empty, and its own fill and border when it owns its chrome.
class TimePickerSegment extends StatefulWidget {
  const TimePickerSegment({
    super.key,
    required this.part,
    required this.controller,
    required this.focusNode,
    required this.formatter,
    required this.placeholder,
    required this.semanticLabel,
    required this.semanticHint,
    required this.metrics,
    required this.live,
    required this.error,
    required this.ownsChrome,
    required this.heldFocused,
    required this.onChanged,
  });

  /// `hour-segment` or `minute-segment`.
  final String part;
  final TextEditingController controller;
  final FocusNode focusNode;
  final TimeSegmentFormatter formatter;

  /// `–` or `––`.
  final String placeholder;
  final String semanticLabel;
  final String? semanticHint;
  final TimePickerMetrics metrics;

  /// Takes input: enabled and not waiting on an earlier answer.
  final bool live;
  final bool error;

  /// Draws its fill, border and corners; otherwise the Field's box stands in for them.
  final bool ownsChrome;

  /// The gallery holds it focused.
  final bool heldFocused;
  final ValueChanged<String> onChanged;

  @override
  State<TimePickerSegment> createState() => _TimePickerSegmentState();
}

class _TimePickerSegmentState extends State<TimePickerSegment> {
  @override
  void initState() {
    super.initState();
    widget.focusNode.addListener(_rebuild);
    widget.controller.addListener(_rebuild);
  }

  @override
  void didUpdateWidget(TimePickerSegment old) {
    super.didUpdateWidget(old);
    if (old.focusNode != widget.focusNode) {
      old.focusNode.removeListener(_rebuild);
      widget.focusNode.addListener(_rebuild);
    }
    if (old.controller != widget.controller) {
      old.controller.removeListener(_rebuild);
      widget.controller.addListener(_rebuild);
    }
  }

  @override
  void dispose() {
    widget.focusNode.removeListener(_rebuild);
    widget.controller.removeListener(_rebuild);
    super.dispose();
  }

  void _rebuild() {
    if (mounted) setState(() {});
  }

  // Focus, or a tap on a focused segment, selects the whole text (time-picker.md, States).
  void _onTap() {
    if (!widget.focusNode.hasFocus) {
      widget.focusNode.requestFocus();
      return;
    }
    final String text = widget.controller.text;
    widget.controller.selection = TextSelection(baseOffset: 0, extentOffset: text.length);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final TimePickerSegment w = widget;
    final bool focused = w.focusNode.hasFocus || w.heldFocused;
    final String text = w.controller.text;

    // Error wins over focus; neither shows while disabled (time-picker.md, States).
    final Color border = !w.live
        ? colors.hairlines.line
        : w.error
        ? colors.negative.color
        : focused
        ? colors.brand.primary
        : colors.hairlines.lineStrong;
    final Color fill = w.live ? colors.surfaces.surface : colors.surfaces.surface2;
    final Color ink = w.live ? colors.ink.primary : colors.ink.quaternary;
    final double cursorWidth = spacing.s1 / 2;
    final double caretReserve = cursorWidth + _caretGap;

    final Size box = timePickerBox(
      context,
      texts: <String>['00', w.placeholder],
      style: w.metrics.number,
      unitWidth: w.metrics.unitWidth,
      unitHeight: w.metrics.unitHeight,
      // The caret's reserve on one side and its balance on the other, and air past the border
      // once scaled text outgrows the unit.
      pad: caretReserve + spacing.s1,
    );

    final Widget editor = EditableText(
      controller: w.controller,
      focusNode: w.focusNode,
      readOnly: !w.live,
      style: w.metrics.number(color: ink),
      textAlign: TextAlign.center,
      cursorColor: colors.brand.primary,
      cursorWidth: cursorWidth,
      backgroundCursorColor: colors.ink.tertiary,
      // Only a focused segment shows its selection.
      selectionColor: w.focusNode.hasFocus ? colors.brand.soft : null,
      maxLines: 1,
      keyboardType: TextInputType.number,
      inputFormatters: <TextInputFormatter>[w.formatter],
      autocorrect: false,
      enableSuggestions: false,
      selectAllOnFocus: true,
      // Taps are the segment's own: focus, then the whole text selected. Left to the text
      // engine, a tap would place a caret and ask for an overlay this control never shows.
      rendererIgnoresPointer: true,
      onChanged: w.onChanged,
      onTapOutside: (PointerDownEvent _) => w.focusNode.unfocus(),
    );

    final Widget number = AuraPart(
      id: 'number',
      child: Stack(
        alignment: Alignment.center,
        children: <Widget>[
          // Under a real caret the dash gives way, so the two never cross.
          if (text.isEmpty && !w.focusNode.hasFocus)
            ExcludeSemantics(
              child: IgnorePointer(
                child: Text(
                  w.placeholder,
                  style: w.metrics.number(color: colors.ink.quaternary),
                  maxLines: 1,
                  softWrap: false,
                ),
              ),
            ),
          // The text engine centres the text in the box less the caret's reserve, which it keeps
          // at the right in either reading direction; the same reserve at the left centres it.
          Padding(
            padding: EdgeInsets.only(left: caretReserve),
            child: editor,
          ),
        ],
      ),
    );

    final BorderRadius corners = BorderRadius.circular(aura.radii.md);
    final Widget segment = AuraPart.around(
      id: w.part,
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn && w.ownsChrome
            ? BoxDecoration(
                color: fill,
                border: Border.all(color: border, width: _borderWidth),
                borderRadius: corners,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox(width: box.width, height: box.height, child: number),
    );

    // Disabled: the dashes or the digits are the value, not part of the name
    // (time-picker.md, Accessibility).
    return Semantics(
      container: true,
      textField: w.live ? null : true,
      enabled: w.live,
      label: w.semanticLabel,
      hint: w.semanticHint,
      value: w.live ? null : (text.isEmpty ? w.placeholder : text),
      excludeSemantics: !w.live,
      child: ExcludeFocus(
        excluding: !w.live,
        child: IgnorePointer(
          ignoring: !w.live,
          child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: _onTap, child: segment),
        ),
      ),
    );
  }
}
