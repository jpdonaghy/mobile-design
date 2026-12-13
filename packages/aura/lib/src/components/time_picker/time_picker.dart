import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import 'time_picker_logic.dart';
import 'time_picker_meridiem.dart';
import 'time_picker_segment.dart';
import 'time_picker_suggestions.dart';

export 'time_picker_logic.dart' show AuraTimeOfDay;

/// The spoken unit names and the AM and PM text when the host passes none (time-picker.md, API).
/// The widgets layer has no platform time-picker strings, so these are the English ones.
const String _defaultHourLabel = 'Hour';
const String _defaultMinuteLabel = 'Minute';
const String _defaultAmLabel = 'AM';
const String _defaultPmLabel = 'PM';

/// The placeholders while a segment is empty (time-picker.md, Sizes / Dimensions).
const String _hourDash = '–';
const String _minuteDash = '––';

/// The two registers (time-picker.md, Variants).
enum AuraTimePickerVariant {
  /// Compact segments inside a Field. The default.
  form,

  /// Large enclosed units for a page whose only question is the time.
  hero,
}

/// One likely answer, filled in whole by a tap (time-picker.md, API).
@immutable
class AuraTimeSuggestion {
  const AuraTimeSuggestion({required this.source, required this.label, required this.time});

  /// Where it came from, one word, drawn as written: `Scheduled`, `Now`.
  final String source;

  /// The time as the host writes it: `5:00 PM`.
  final String label;

  /// The whole answer a tap fills.
  final AuraTimeOfDay time;

  @override
  bool operator ==(Object other) =>
      other is AuraTimeSuggestion && other.source == source && other.label == label && other.time == time;

  @override
  int get hashCode => Object.hash(source, label, time);
}

/// A time of day typed into hour and minute boxes, with AM and PM where the clock uses them
/// (time-picker.md).
///
/// It shows dashes until someone answers. [value] seeds it; [onChanged] reports the composed
/// answer whenever it changes, and null when a whole answer becomes partial. Handing back the
/// value just reported does not reseed it, so a half-typed answer survives a rebuild; any other
/// [value] does. In a Field it speaks the Field's label, and takes its error and waiting state;
/// in [AuraTimePickerVariant.form] it leaves its boxes to a Field that draws one.
class AuraTimePicker extends StatefulWidget {
  const AuraTimePicker({
    super.key,
    required this.use24HourFormat,
    this.value,
    this.onChanged,
    this.onCompleted,
    this.suggestions = const <AuraTimeSuggestion>[],
    this.suggestionsLabel,
    this.enabled = true,
    this.hourSemanticLabel,
    this.minuteSemanticLabel,
    this.meridiemSemanticLabel,
    this.amLabel,
    this.pmLabel,
    this.variant = AuraTimePickerVariant.form,
  });

  /// The locale's clock: hours 0 to 23 and no AM or PM, or 1 to 12 with them. People never
  /// switch it.
  final bool use24HourFormat;

  /// The seed; null is unanswered.
  final AuraTimeOfDay? value;

  /// The composed answer, or null once a whole answer becomes partial. Fires only on a change.
  final ValueChanged<AuraTimeOfDay?>? onChanged;

  /// Once per newly whole answer. Kept for compatibility; prefer [onChanged].
  final ValueChanged<AuraTimeOfDay>? onCompleted;

  /// Likely answers under the boxes; empty draws no block.
  final List<AuraTimeSuggestion> suggestions;

  /// The kicker over the suggestions ("Suggested times").
  final String? suggestionsLabel;

  final bool enabled;

  /// Spoken after the Field's label; null is "Hour" and "Minute".
  final String? hourSemanticLabel;
  final String? minuteSemanticLabel;

  /// Spoken before AM and PM in place of the Field's label.
  final String? meridiemSemanticLabel;

  /// Drawn and spoken; null is "AM" and "PM".
  final String? amLabel;
  final String? pmLabel;

  final AuraTimePickerVariant variant;

  @override
  State<AuraTimePicker> createState() => _AuraTimePickerState();
}

class _AuraTimePickerState extends State<AuraTimePicker> {
  final TextEditingController _hour = TextEditingController();
  final TextEditingController _minute = TextEditingController();
  late final FocusNode _hourFocus = FocusNode(
    debugLabel: 'AuraTimePicker hour',
    onKeyEvent: (FocusNode _, KeyEvent event) => _onArrow(event, hour: true),
  );
  late final FocusNode _minuteFocus = FocusNode(
    debugLabel: 'AuraTimePicker minute',
    onKeyEvent: (FocusNode _, KeyEvent event) => _onArrow(event, hour: false),
  );
  late final TimeSegmentFormatter _hourFormatter = TimeSegmentFormatter(_hourMax);
  final TimeSegmentFormatter _minuteFormatter = TimeSegmentFormatter(auraMinuteMax);

  AuraMeridiem? _meridiem;

  /// The answer last reported or seeded: what a host echo looks like.
  AuraTimeOfDay? _answer;

  int get _hourMax => auraHourRange(use24HourFormat: widget.use24HourFormat).$2;

  AuraTimeDraft get _draft => (hour: _hour.text, minute: _minute.text, meridiem: _meridiem);

  @override
  void initState() {
    super.initState();
    _show(auraTimeSeed(widget.value, use24HourFormat: widget.use24HourFormat));
    _answer = widget.value;
  }

  @override
  void didUpdateWidget(AuraTimePicker old) {
    super.didUpdateWidget(old);
    if (old.use24HourFormat != widget.use24HourFormat) {
      _hourFormatter.max = _hourMax;
      _show(auraTimeSwitchClock(_draft, toUse24HourFormat: widget.use24HourFormat));
    }
    if (widget.value != old.value && widget.value != _answer) {
      _show(auraTimeSeed(widget.value, use24HourFormat: widget.use24HourFormat));
      _answer = widget.value;
    }
  }

  @override
  void dispose() {
    _hour.dispose();
    _minute.dispose();
    _hourFocus.dispose();
    _minuteFocus.dispose();
    super.dispose();
  }

  void _show(AuraTimeDraft draft) {
    _hour.value = _whole(draft.hour);
    _minute.value = _whole(draft.minute);
    _meridiem = draft.meridiem;
  }

  // Text set by the picker is selected whole, as a focused segment's always is.
  static TextEditingValue _whole(String text) =>
      TextEditingValue(text: text, selection: TextSelection(baseOffset: 0, extentOffset: text.length));

  /// Reports the composed answer if it changed (time-picker.md, Value model).
  void _compose() {
    final AuraTimeOfDay? now = auraTimeCompose(_draft, use24HourFormat: widget.use24HourFormat);
    if (now == _answer) return;
    _answer = now;
    widget.onChanged?.call(now);
    if (now != null) widget.onCompleted?.call(now);
  }

  void _onHourChanged(String text) {
    if (_hourFormatter.typed && auraTimeHourAdvances(text, max: _hourMax)) _minuteFocus.requestFocus();
    _compose();
  }

  void _onMinuteChanged(String _) => _compose();

  KeyEventResult _onArrow(KeyEvent event, {required bool hour}) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return KeyEventResult.ignored;
    final int delta = switch (event.logicalKey) {
      LogicalKeyboardKey.arrowUp => 1,
      LogicalKeyboardKey.arrowDown => -1,
      _ => 0,
    };
    if (delta == 0) return KeyEventResult.ignored;
    final TextEditingController field = hour ? _hour : _minute;
    final (int min, int max) = hour ? auraHourRange(use24HourFormat: widget.use24HourFormat) : (0, auraMinuteMax);
    final int next = auraTimeNudge(int.tryParse(field.text), delta, min: min, max: max);
    field.value = _whole(hour ? '$next' : auraMinuteText(next));
    _compose();
    return KeyEventResult.handled;
  }

  void _onMeridiem(AuraMeridiem meridiem) {
    if (meridiem == _meridiem) return;
    setState(() => _meridiem = meridiem);
    _compose();
  }

  void _onSuggestion(AuraTimeSuggestion suggestion) {
    setState(() => _show(auraTimeSeed(suggestion.time, use24HourFormat: widget.use24HourFormat)));
    _compose();
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final AuraTimePicker w = widget;
    final AuraFieldScope? field = AuraFieldScope.maybeOf(context);
    final bool hero = w.variant == AuraTimePickerVariant.hero;
    final bool live = w.enabled && !(field?.dependentPending ?? false);
    final bool error = field?.hasError ?? false;
    // A Field that draws its box draws it for the form segments too.
    final bool ownsChrome = hero || field == null || field.containerless;
    final bool held = AuraShownState.maybeOf(context)?.focused ?? false;
    final TimePickerMetrics metrics = TimePickerMetrics.of(aura, hero: hero);
    final String? hint = field?.requiredLabel;

    String spoken(String unit) => field == null ? unit : '${field.label} $unit';

    final Widget segments = Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        TimePickerSegment(
          part: 'hour-segment',
          controller: _hour,
          focusNode: _hourFocus,
          formatter: _hourFormatter,
          placeholder: _hourDash,
          semanticLabel: spoken(w.hourSemanticLabel ?? _defaultHourLabel),
          semanticHint: hint,
          metrics: metrics,
          live: live,
          error: error,
          ownsChrome: ownsChrome,
          heldFocused: held,
          onChanged: _onHourChanged,
        ),
        Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: metrics.colonPadding),
          child: ExcludeSemantics(
            child: AuraPart(
              id: 'colon-separator',
              child: Text(
                ':',
                style: metrics.number(color: live ? colors.ink.primary : colors.ink.quaternary),
              ),
            ),
          ),
        ),
        TimePickerSegment(
          part: 'minute-segment',
          controller: _minute,
          focusNode: _minuteFocus,
          formatter: _minuteFormatter,
          placeholder: _minuteDash,
          semanticLabel: spoken(w.minuteSemanticLabel ?? _defaultMinuteLabel),
          semanticHint: hint,
          metrics: metrics,
          live: live,
          error: error,
          ownsChrome: ownsChrome,
          heldFocused: false,
          onChanged: _onMinuteChanged,
        ),
      ],
    );

    final Widget? meridiem = w.use24HourFormat
        ? null
        : TimePickerMeridiemPair(
            amLabel: w.amLabel ?? _defaultAmLabel,
            pmLabel: w.pmLabel ?? _defaultPmLabel,
            namePrefix: w.meridiemSemanticLabel ?? field?.label,
            semanticHint: hint,
            selected: _meridiem,
            metrics: metrics,
            hero: hero,
            live: live,
            onSelect: _onMeridiem,
          );

    // Form wraps the pair under the boxes when the width is short; hero keeps one row and scales
    // it down, from the start, to fit (time-picker.md, Variants; Layout & behaviour: Sizing).
    final Widget row = hero
        ? FittedBox(
            fit: BoxFit.scaleDown,
            alignment: AlignmentDirectional.centerStart,
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                segments,
                if (meridiem != null) ...<Widget>[SizedBox(width: metrics.meridiemGap), meridiem],
              ],
            ),
          )
        : Wrap(
            spacing: metrics.meridiemGap,
            runSpacing: metrics.meridiemGap,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: <Widget>[segments, ?meridiem],
          );

    return FocusTraversalGroup(
      // Hour, minute, AM, PM, then the suggestions: the order they are read in.
      policy: WidgetOrderTraversalPolicy(),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          row,
          if (w.suggestions.isNotEmpty) ...<Widget>[
            SizedBox(height: aura.spacing.s2),
            TimePickerSuggestions(
              label: w.suggestionsLabel,
              live: live,
              chips: <TimePickerSuggestionChipData>[
                for (final AuraTimeSuggestion s in w.suggestions)
                  (source: s.source, label: s.label, onTap: () => _onSuggestion(s)),
              ],
            ),
          ],
        ],
      ),
    );
  }
}
