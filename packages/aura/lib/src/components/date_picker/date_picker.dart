import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../sheet/sheet.dart';
import 'date_picker_calendar.dart';
import 'date_picker_policy.dart';
import 'date_picker_sheet.dart';

export 'date_picker_policy.dart'
    show
        AuraDatePickerBlackout,
        AuraDatePickerCopy,
        AuraDatePickerCopyBuilder,
        AuraDatePickerFact,
        AuraDatePickerFactBuilder,
        AuraDatePickerMode,
        AuraDatePickerMonth,
        AuraDatePickerValue,
        AuraDateSelectionPolicy,
        AuraDateSelectionRejection,
        AuraDateSelectionResult,
        AuraDateSelectionVisual;

/// The platform's help text for choosing a date: the placeholder and the barrier's name when the
/// host gives neither (date-picker.md, Anatomy: Collapsed tenant; showAuraDatePickerSheet). The
/// widgets layer carries no platform strings, so this is the English one.
const String _selectDate = 'Select date';

/// A date field that opens a calendar sheet: one day, a range, or several days (date-picker.md).
///
/// A line inside an `AuraField` showing [displayText], or the placeholder; a tap opens a sheet
/// with the months to scroll and a button to confirm. The sheet works on its own copy of [value],
/// and [onChanged] fires once, when that button is tapped with a complete selection. Every
/// string, date and spoken word comes from the host; the picker works out only the day numbers.
/// It fills the width it is given, so it needs a bounded one.
class AuraDatePicker extends StatefulWidget {
  const AuraDatePicker({
    super.key,
    required this.mode,
    required this.value,
    required this.onChanged,
    required this.months,
    required this.weekdayLabels,
    required this.dayLabel,
    required this.dayAccessibilityLabel,
    required this.copyBuilder,
    required this.clearLabel,
    required this.rangeCrossesBlackoutPrefix,
    required this.unavailableSemanticLabel,
    required this.blackoutSemanticLabel,
    required this.selectedSemanticLabel,
    required this.rangeStartSemanticLabel,
    required this.rangeEndSemanticLabel,
    required this.rangeSpanSemanticLabel,
    required this.todaySemanticLabel,
    this.firstDayOfWeek = DateTime.sunday,
    this.minDate,
    this.maxDate,
    this.blackouts = const <AuraDatePickerBlackout>[],
    this.displayText,
    this.placeholderText,
    this.sheetTitle,
    this.sheetKicker,
    this.voiceIdleText,
    this.barrierLabel,
    this.derivedFact,
    this.today,
    this.enabled = true,
    this.semanticLabel,
  }) : assert(weekdayLabels.length == DateTime.daysPerWeek, 'weekdayLabels holds exactly 7 labels'),
       assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)');

  /// The answer's shape; the composer's choice, never the person's.
  final AuraDatePickerMode mode;

  /// The committed selection.
  final AuraDatePickerValue value;

  /// Fires once per commit.
  final ValueChanged<AuraDatePickerValue> onChanged;

  /// The months of the window, in scroll order.
  final List<AuraDatePickerMonth> months;

  /// Exactly seven, ordered from [firstDayOfWeek].
  final List<String> weekdayLabels;

  /// A short day, used to write refusals ("Sep 16"); never the cell's number.
  final String Function(DateTime date) dayLabel;

  /// A day in full, spoken on its cell ("Tuesday, September 16").
  final String Function(DateTime date) dayAccessibilityLabel;

  /// The footer's and status line's words, written again on every change in the sheet.
  final AuraDatePickerCopyBuilder copyBuilder;

  final String clearLabel;

  /// Starts the refusal when a range would cross a blackout.
  final String rangeCrossesBlackoutPrefix;

  /// The status words a day cell speaks after its date.
  final String unavailableSemanticLabel;
  final String blackoutSemanticLabel;
  final String selectedSemanticLabel;
  final String rangeStartSemanticLabel;
  final String rangeEndSemanticLabel;
  final String rangeSpanSemanticLabel;
  final String todaySemanticLabel;

  /// 1 Monday to 7 Sunday.
  final int firstDayOfWeek;

  /// The window; days outside it are drawn dim and never answer.
  final DateTime? minDate;
  final DateTime? maxDate;

  /// Days inside the window that cannot be picked.
  final List<AuraDatePickerBlackout> blackouts;

  /// The closed field's text, drawn as written; null shows the placeholder.
  final String? displayText;

  /// The closed field's text while nothing is chosen; null is the platform's "Select date".
  final String? placeholderText;

  final String? sheetTitle;
  final String? sheetKicker;

  /// The policy line above the footer: "Requires 7 days notice".
  final String? voiceIdleText;

  /// The barrier's name; null is [placeholderText], then the platform's text.
  final String? barrierLabel;

  /// The fact row above the button.
  final AuraDatePickerFactBuilder? derivedFact;

  /// The day marked as today and first shown; the host passes it, so nothing reads the clock.
  final DateTime? today;

  final bool enabled;

  /// The button's spoken name in place of the Field's label.
  final String? semanticLabel;

  @override
  State<AuraDatePicker> createState() => _AuraDatePickerState();
}

class _AuraDatePickerState extends State<AuraDatePicker> {
  bool _open = false;

  Future<void> _show() async {
    if (_open) return;
    final AuraDatePicker w = widget;
    _open = true;
    final AuraDatePickerValue? chosen = await showAuraDatePickerSheet(
      context,
      mode: w.mode,
      initialValue: w.value,
      months: w.months,
      weekdayLabels: w.weekdayLabels,
      dayLabel: w.dayLabel,
      dayAccessibilityLabel: w.dayAccessibilityLabel,
      copyBuilder: w.copyBuilder,
      clearLabel: w.clearLabel,
      rangeCrossesBlackoutPrefix: w.rangeCrossesBlackoutPrefix,
      unavailableSemanticLabel: w.unavailableSemanticLabel,
      blackoutSemanticLabel: w.blackoutSemanticLabel,
      selectedSemanticLabel: w.selectedSemanticLabel,
      rangeStartSemanticLabel: w.rangeStartSemanticLabel,
      rangeEndSemanticLabel: w.rangeEndSemanticLabel,
      rangeSpanSemanticLabel: w.rangeSpanSemanticLabel,
      todaySemanticLabel: w.todaySemanticLabel,
      firstDayOfWeek: w.firstDayOfWeek,
      minDate: w.minDate,
      maxDate: w.maxDate,
      blackouts: w.blackouts,
      sheetTitle: w.sheetTitle,
      sheetKicker: w.sheetKicker,
      voiceIdleText: w.voiceIdleText,
      barrierLabel: w.barrierLabel ?? w.placeholderText,
      derivedFact: w.derivedFact,
      today: w.today,
    );
    _open = false;
    if (chosen != null && mounted) widget.onChanged(chosen);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final AuraDatePicker w = widget;
    final AuraFieldScope? field = AuraFieldScope.maybeOf(context);
    final bool pending = field?.dependentPending ?? false;
    final bool live = w.enabled && !pending;
    final String? display = w.displayText;
    final String text = display ?? w.placeholderText ?? _selectDate;
    // Quiet while it holds no answer, and while an earlier answer is still owed.
    final Color ink = display == null || pending ? colors.ink.quaternary : colors.ink.primary;
    final VoidCallback? open = live ? _show : null;

    final Widget row = ConstrainedBox(
      constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
      child: Row(
        children: <Widget>[
          Expanded(
            child: AuraPart(
              id: 'text',
              child: Text(
                text,
                style: aura.typography.label(color: ink),
                maxLines: 1,
                softWrap: false,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
          SizedBox(width: aura.spacing.s2),
          AuraPart(
            id: 'chevron',
            child: AuraIcon(
              name: AuraIconName.chevronDown,
              size: aura.spacing.s5,
              color: colors.ink.quaternary,
            ),
          ),
        ],
      ),
    );

    return AuraPart.around(
      id: 'row',
      child: AuraPressable(
        onTap: open,
        disabled: !live,
        treatment: AuraPressTreatment.tint,
        // Rounded as the select field's wash is, inside the Field's box.
        borderRadius: BorderRadius.circular(aura.radii.sm),
        // The touch-down lands alone before the sheet starts to rise.
        beatBeforeTap: true,
        semanticLabel: w.semanticLabel ?? field?.label,
        // The Field's box shows focus; the line draws none of its own.
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) => child,
        child: Semantics(
          value: text,
          hint: field?.requiredLabel,
          child: ExcludeSemantics(child: row),
        ),
      ),
    );
  }
}

/// Opens the picker's sheet without the field, for a trigger that already owns the launch, and
/// completes with the committed selection, or null when it is dismissed (date-picker.md,
/// showAuraDatePickerSheet).
///
/// The sheet starts from [initialValue]. [barrierLabel] null is the platform's "Select date".
/// [useRootNavigator] null takes the `AuraOverlayScope` above, and with none opens on the root
/// navigator.
Future<AuraDatePickerValue?> showAuraDatePickerSheet(
  BuildContext context, {
  required AuraDatePickerMode mode,
  AuraDatePickerValue initialValue = AuraDatePickerValue.empty,
  required List<AuraDatePickerMonth> months,
  required List<String> weekdayLabels,
  required String Function(DateTime date) dayLabel,
  required String Function(DateTime date) dayAccessibilityLabel,
  required AuraDatePickerCopyBuilder copyBuilder,
  required String clearLabel,
  required String rangeCrossesBlackoutPrefix,
  required String unavailableSemanticLabel,
  required String blackoutSemanticLabel,
  required String selectedSemanticLabel,
  required String rangeStartSemanticLabel,
  required String rangeEndSemanticLabel,
  required String rangeSpanSemanticLabel,
  required String todaySemanticLabel,
  int firstDayOfWeek = DateTime.sunday,
  DateTime? minDate,
  DateTime? maxDate,
  List<AuraDatePickerBlackout> blackouts = const <AuraDatePickerBlackout>[],
  String? sheetTitle,
  String? sheetKicker,
  String? voiceIdleText,
  String? barrierLabel,
  AuraDatePickerFactBuilder? derivedFact,
  DateTime? today,
  bool? useRootNavigator,
}) {
  assert(weekdayLabels.length == DateTime.daysPerWeek, 'weekdayLabels holds exactly 7 labels');
  assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)');
  final DatePickerConfig config = DatePickerConfig(
    mode: mode,
    months: months,
    weekdayLabels: weekdayLabels,
    dayLabel: dayLabel,
    dayAccessibilityLabel: dayAccessibilityLabel,
    copyBuilder: copyBuilder,
    clearLabel: clearLabel,
    rangeCrossesBlackoutPrefix: rangeCrossesBlackoutPrefix,
    words: DatePickerDayWords(
      unavailable: unavailableSemanticLabel,
      blackout: blackoutSemanticLabel,
      selected: selectedSemanticLabel,
      rangeStart: rangeStartSemanticLabel,
      rangeEnd: rangeEndSemanticLabel,
      rangeSpan: rangeSpanSemanticLabel,
      today: todaySemanticLabel,
    ),
    firstDayOfWeek: firstDayOfWeek,
    minDate: minDate,
    maxDate: maxDate,
    blackouts: blackouts,
    sheetTitle: sheetTitle,
    sheetKicker: sheetKicker,
    voiceIdleText: voiceIdleText,
    derivedFact: derivedFact,
    today: today,
  );
  return showAuraSheet<AuraDatePickerValue>(
    context,
    barrierLabel: barrierLabel ?? _selectDate,
    useRootNavigator: useRootNavigator,
    builder: (BuildContext context) => DatePickerSheet(
      config: config,
      initialValue: initialValue,
      onCommit: (AuraDatePickerValue value) => Navigator.of(context).pop(value),
    ),
  );
}
