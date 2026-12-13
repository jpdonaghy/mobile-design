import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../date_picker/date_picker_calendar.dart' show DatePickerDayWords;
import '../date_picker/date_picker_policy.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../text_button/text_button.dart';
import 'week_picker_page.dart';
import 'week_picker_policy.dart';

/// Past this text scale the summary takes two lines and Clear moves under it (week-picker.md,
/// Sizes / Dimensions: Large text).
const double _largeTextScale = 1.3;

/// The summary's lines at large text (week-picker.md, Sizes / Dimensions: Large text).
const int _largeSummaryLines = 2;

/// A strip showing one week at a time for picking a date or a range (week-picker.md).
///
/// The week on screen pages by swipe, by the arrows beside its label, and by the arrow keys
/// from a day. The host holds both the selection and the week: [onChanged] fires on every
/// accepted tap and on Clear, and [onVisibleWeekChanged] after each page change. Every string,
/// date and spoken word comes from the host; the picker works out only the day numbers. It fills
/// the width it is given, so it needs a bounded one.
class AuraWeekPicker extends StatefulWidget {
  const AuraWeekPicker({
    super.key,
    required this.mode,
    required this.value,
    required this.onChanged,
    required this.visibleWeek,
    required this.onVisibleWeekChanged,
    required this.weekdayLabels,
    required this.weekLabelBuilder,
    required this.dayLabel,
    required this.dayAccessibilityLabel,
    required this.selectionSummary,
    this.selectionAnnouncement,
    required this.previousWeekSemanticLabel,
    required this.nextWeekSemanticLabel,
    required this.rangeCrossesBlackoutPrefix,
    required this.unavailableSemanticLabel,
    required this.blackoutSemanticLabel,
    required this.selectedSemanticLabel,
    required this.rangeStartSemanticLabel,
    required this.rangeEndSemanticLabel,
    required this.rangeSpanSemanticLabel,
    required this.todaySemanticLabel,
    this.clearSelectionLabel,
    this.clearSelectionSemanticLabel,
    this.openCalendarSemanticLabel,
    this.onOpenCalendar,
    this.firstDayOfWeek = DateTime.sunday,
    this.minDate,
    this.maxDate,
    this.blackouts = const <AuraDatePickerBlackout>[],
    this.today,
    this.enabled = true,
    this.headerPadding = EdgeInsets.zero,
  }) : assert(mode != AuraDatePickerMode.multi, 'The week picker picks one day or a range'),
       assert(weekdayLabels.length == DateTime.daysPerWeek, 'weekdayLabels holds exactly 7 labels'),
       assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)'),
       assert(
         (clearSelectionLabel == null) == (clearSelectionSemanticLabel == null),
         'clearSelectionLabel and clearSelectionSemanticLabel come together',
       ),
       assert(
         (openCalendarSemanticLabel == null) == (onOpenCalendar == null),
         'openCalendarSemanticLabel and onOpenCalendar come together',
       );

  /// One day or a range; never several days.
  final AuraDatePickerMode mode;

  /// The selection; the host holds it.
  final AuraDatePickerValue value;

  /// Fires on every accepted tap and on Clear.
  final ValueChanged<AuraDatePickerValue> onChanged;

  /// Any day of the week to show; the host holds it.
  final DateTime visibleWeek;

  /// Gets the first day of the new week after each page change made here, never when the host
  /// moved the week itself.
  final ValueChanged<DateTime> onVisibleWeekChanged;

  /// Exactly seven, ordered from [firstDayOfWeek].
  final List<String> weekdayLabels;

  /// The label between the arrows, and each page's spoken name: "Sep 6 – 12".
  final String Function(DateTime weekStart) weekLabelBuilder;

  /// A short day, used to write refusals ("Sep 16"); never the day's number.
  final String Function(DateTime date) dayLabel;

  /// A day in full, spoken on its circle ("Tuesday, September 16").
  final String Function(DateTime date) dayAccessibilityLabel;

  /// The line under the days: guidance, or the chosen range.
  final String selectionSummary;

  /// Spoken in place of [selectionSummary] on a change.
  final String? selectionAnnouncement;

  final String previousWeekSemanticLabel;
  final String nextWeekSemanticLabel;

  /// Starts the refusal when a range would cross a blackout.
  final String rangeCrossesBlackoutPrefix;

  /// The status words a day speaks after its date.
  final String unavailableSemanticLabel;
  final String blackoutSemanticLabel;
  final String selectedSemanticLabel;
  final String rangeStartSemanticLabel;
  final String rangeEndSemanticLabel;
  final String rangeSpanSemanticLabel;
  final String todaySemanticLabel;

  /// Clear's text and spoken name; both or neither. Null leaves Clear out.
  final String? clearSelectionLabel;
  final String? clearSelectionSemanticLabel;

  /// Make the week label a button that opens the full calendar; both or neither.
  final String? openCalendarSemanticLabel;
  final VoidCallback? onOpenCalendar;

  /// 1 Monday to 7 Sunday.
  final int firstDayOfWeek;

  /// The window; days outside it are drawn dim and never answer, and the pages stop at the
  /// weeks that hold them.
  final DateTime? minDate;
  final DateTime? maxDate;

  /// Days inside the window that cannot be picked.
  final List<AuraDatePickerBlackout> blackouts;

  /// The day marked as today; the host passes it, so nothing reads the clock.
  final DateTime? today;

  final bool enabled;

  /// Insets the summary row only; the arrows and the days keep the full width.
  final EdgeInsetsGeometry headerPadding;

  @override
  State<AuraWeekPicker> createState() => _AuraWeekPickerState();
}

class _AuraWeekPickerState extends State<AuraWeekPicker> {
  late WeekPickerWindow _window = _windowOf(widget);
  late WeekPickerPages _pages;
  late PageController _controller;

  /// A recentre builds a fresh pager under a new key, so the move calls nobody back.
  int _generation = 0;

  /// The first day of the week on screen.
  late DateTime _shown;

  /// The page the arrows are moving to, while they move.
  int? _aim;

  /// A day the keyboard is taking focus to, across a page change.
  DateTime? _pendingFocus;

  /// The refusal speaking in place of the summary until the next accepted action.
  String? _refusal;

  final WeekPickerDays _days = WeekPickerDays();

  static WeekPickerWindow _windowOf(AuraWeekPicker w) =>
      WeekPickerWindow(firstDayOfWeek: w.firstDayOfWeek, minDate: w.minDate, maxDate: w.maxDate);

  @override
  void initState() {
    super.initState();
    _centre(widget.visibleWeek);
  }

  void _centre(DateTime week) {
    _pages = WeekPickerPages(_window, week);
    _shown = _pages.anchor;
    _controller = PageController(initialPage: _pages.anchorIndex);
    _aim = null;
    _pendingFocus = null;
  }

  @override
  void didUpdateWidget(AuraWeekPicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    final WeekPickerWindow window = _windowOf(widget);
    final DateTime wanted = window.clamp(widget.visibleWeek);
    final bool reshaped = window != _window;
    // The host moving the week; not the host following a page change made here.
    final bool moved =
        !AuraDateSelectionPolicy.sameDay(oldWidget.visibleWeek, widget.visibleWeek) &&
        !AuraDateSelectionPolicy.sameDay(wanted, _shown);
    if (!reshaped && !moved) return;
    final PageController old = _controller;
    _window = window;
    _centre(wanted);
    _generation++;
    // The old pager lets go of its controller as this frame unmounts it.
    SchedulerBinding.instance.addPostFrameCallback((Duration _) => old.dispose());
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  bool get _still => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  AuraDateSelectionPolicy _policy() => AuraDateSelectionPolicy(
    mode: widget.mode,
    value: widget.value,
    minDate: widget.minDate,
    maxDate: widget.maxDate,
    blackouts: widget.blackouts,
  );

  void _onPage(int index) {
    final DateTime week = _pages.weekAt(index);
    if (AuraDateSelectionPolicy.sameDay(week, _shown)) return;
    setState(() => _shown = week);
    widget.onVisibleWeekChanged(week);
  }

  /// Pages to [week]: eased over `durMedium` on `decelerate`, or at once under reduced motion.
  Future<void> _goTo(DateTime week) async {
    final int index = _pages.indexOf(week);
    final PageController controller = _controller;
    if (!_pages.contains(index) || !controller.hasClients) return;
    _aim = index;
    if (_still) {
      controller.jumpToPage(index);
    } else {
      final AuraMotion motion = context.aura.motion;
      await controller.animateToPage(index, duration: motion.durMedium, curve: motion.decelerate);
    }
    if (_aim == index) _aim = null;
  }

  /// Where the arrows count from: the page they are already moving to, else the one on screen.
  DateTime get _from {
    final int? aim = _aim;
    return aim == null ? _shown : _pages.weekAt(aim);
  }

  void _previous() {
    final DateTime? week = _window.previous(_from);
    if (week != null) _goTo(week);
  }

  void _next() {
    final DateTime? week = _window.next(_from);
    if (week != null) _goTo(week);
  }

  void _onDay(DateTime day) {
    final WeekPickerTap tap = weekPickerTap(
      _policy(),
      day,
      enabled: widget.enabled,
      dayLabel: widget.dayLabel,
      rangeCrossesBlackoutPrefix: widget.rangeCrossesBlackoutPrefix,
    );
    final AuraDatePickerValue? value = tap.value;
    if (value != null) {
      if (_refusal != null) setState(() => _refusal = null);
      widget.onChanged(value);
    } else if (tap.refusal != null) {
      setState(() => _refusal = tap.refusal);
    }
  }

  void _clear() {
    if (!weekPickerCanClear(enabled: widget.enabled, value: widget.value)) return;
    if (_refusal != null) setState(() => _refusal = null);
    widget.onChanged(AuraDatePickerValue.empty);
  }

  /// Arrow keys between days; a day in the next or last week pages there first.
  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return KeyEventResult.ignored;
    // A key pressed while the pages move counts from the day focus is on its way to.
    final DateTime? from = _pendingFocus ?? _days.focused;
    if (from == null) return KeyEventResult.ignored;
    final HardwareKeyboard keyboard = HardwareKeyboard.instance;
    if (keyboard.isControlPressed || keyboard.isMetaPressed || keyboard.isAltPressed) {
      return KeyEventResult.ignored;
    }
    final int delta = weekPickerKeyDelta(event.logicalKey, Directionality.of(context));
    if (delta == 0) return KeyEventResult.ignored;
    final DateTime? to = weekPickerKeyTarget(from, delta, _policy());
    // Past the window the key does nothing, and does not wander off to another control.
    if (to == null) return KeyEventResult.handled;
    final DateTime week = _window.weekOf(to);
    if (AuraDateSelectionPolicy.sameDay(week, _shown) && _pendingFocus == null) {
      _days.focus(to);
    } else {
      _pageThenFocus(week, to);
    }
    return KeyEventResult.handled;
  }

  Future<void> _pageThenFocus(DateTime week, DateTime day) async {
    _pendingFocus = day;
    await _goTo(week);
    if (!mounted) return;
    await SchedulerBinding.instance.endOfFrame;
    if (!mounted || _pendingFocus != day) return;
    _pendingFocus = null;
    _days.focus(day);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final typography = aura.typography;
    final colors = aura.colors;
    final AuraDatePickerValue value = widget.value;
    final bool enabled = widget.enabled;
    final TextScaler scaler = MediaQuery.textScalerOf(context);

    double line(TextStyle style) => scaler.scale(style.fontSize!) * style.height!;
    final double weekdayBox = math.max(line(typography.weekday), spacing.s5);
    final double pagerHeight =
        weekdayBox + spacing.s1 + aura.affordance.standardTapTarget + spacing.s1 / 2;
    final bool large = scaler.scale(typography.bodySmall.fontSize!) > typography.bodySmall.fontSize! * _largeTextScale;

    final WeekPickerSetup setup = WeekPickerSetup(
      policy: _policy(),
      window: _window,
      weekdayLabels: widget.weekdayLabels,
      weekLabelBuilder: widget.weekLabelBuilder,
      dayAccessibilityLabel: widget.dayAccessibilityLabel,
      words: DatePickerDayWords(
        unavailable: widget.unavailableSemanticLabel,
        blackout: widget.blackoutSemanticLabel,
        selected: widget.selectedSemanticLabel,
        rangeStart: widget.rangeStartSemanticLabel,
        rangeEnd: widget.rangeEndSemanticLabel,
        rangeSpan: widget.rangeSpanSemanticLabel,
        today: widget.todaySemanticLabel,
      ),
      today: AuraDateSelectionPolicy.normalizeNullable(widget.today),
      enabled: enabled,
      weekdayBox: weekdayBox,
      onDay: _onDay,
      days: _days,
    );

    Widget arrow({required String part, required AuraIconName icon, required String label, required bool on}) =>
        AuraPart(
          id: part,
          child: AuraTextButton.iconOnly(
            icon: icon,
            semanticsLabel: label,
            emphasis: AuraTextButtonEmphasis.ink,
            onPressed: on ? (part == 'previous-button' ? _previous : _next) : null,
          ),
        );

    final Widget nav = AuraPart.around(
      id: 'navigation-row',
      child: Row(
        children: <Widget>[
          // The chevrons turn round in right to left with the icons themselves.
          arrow(
            part: 'previous-button',
            icon: AuraIconName.chevronLeft,
            label: widget.previousWeekSemanticLabel,
            on: enabled && _window.previous(_shown) != null,
          ),
          Expanded(
            child: Center(
              child: AuraPart(
                id: 'week-label',
                child: _WeekLabel(
                  label: widget.weekLabelBuilder(_shown),
                  openLabel: widget.openCalendarSemanticLabel,
                  onOpen: enabled ? widget.onOpenCalendar : null,
                ),
              ),
            ),
          ),
          arrow(
            part: 'next-button',
            icon: AuraIconName.chevron,
            label: widget.nextWeekSemanticLabel,
            on: enabled && _window.next(_shown) != null,
          ),
        ],
      ),
    );

    final Widget pager = AuraPart.around(
      id: 'week-pager',
      child: SizedBox(
        height: pagerHeight,
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          includeSemantics: false,
          onKeyEvent: _onKey,
          child: PageView.builder(
            key: ValueKey<int>(_generation),
            controller: _controller,
            physics: enabled ? null : const NeverScrollableScrollPhysics(),
            onPageChanged: _onPage,
            itemCount: _pages.count,
            itemBuilder: (BuildContext context, int index) {
              final DateTime week = _pages.weekAt(index);
              return WeekPickerPage(
                key: ValueKey<DateTime>(week),
                week: week,
                current: AuraDateSelectionPolicy.sameDay(week, _shown),
                setup: setup,
              );
            },
          ),
        ),
      ),
    );

    final int lines = large ? _largeSummaryLines : 1;
    final Widget summary = AuraPart(
      id: 'summary-text',
      child: SizedBox(
        height: line(typography.bodySmall) * lines,
        child: Align(
          alignment: AlignmentDirectional.topStart,
          child: Text(
            widget.selectionSummary,
            style: typography.bodySmall(color: colors.ink.secondary),
            textAlign: TextAlign.start,
            maxLines: lines,
            overflow: TextOverflow.ellipsis,
          ),
        ),
      ),
    );

    Widget? clear;
    final String? clearLabel = widget.clearSelectionLabel;
    if (clearLabel != null) {
      final bool chosen = value.start != null;
      final bool can = weekPickerCanClear(enabled: enabled, value: value);
      // Always in the layout, so the summary does not shift when the first day is picked.
      clear = Visibility(
        visible: chosen,
        maintainSize: true,
        maintainAnimation: true,
        maintainState: true,
        child: ExcludeFocus(
          excluding: !chosen,
          child: AuraPart(
            id: 'clear',
            child: Semantics(
              container: true,
              button: true,
              enabled: can,
              label: widget.clearSelectionSemanticLabel,
              onTap: can ? _clear : null,
              excludeSemantics: true,
              child: AuraTextButton(
                label: clearLabel,
                emphasis: AuraTextButtonEmphasis.muted,
                onPressed: can ? _clear : null,
              ),
            ),
          ),
        ),
      );
    }

    final Widget summaryRow = Padding(
      padding: widget.headerPadding,
      child: AuraPart.around(
        id: 'summary-row',
        child: large
            ? Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  summary,
                  if (clear != null) Align(alignment: AlignmentDirectional.centerEnd, child: clear),
                ],
              )
            : Row(
                children: <Widget>[
                  Expanded(child: summary),
                  if (clear != null) ...<Widget>[SizedBox(width: spacing.s3), clear],
                ],
              ),
      ),
    );

    return Stack(
      children: <Widget>[
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            nav,
            SizedBox(height: spacing.s3),
            pager,
            SizedBox(height: spacing.s3),
            summaryRow,
          ],
        ),
        // Unseen, and out of the layout: only the words matter.
        PositionedDirectional(
          start: 0,
          top: 0,
          width: 1,
          height: 1,
          child: AuraPart(
            id: 'live-region',
            child: Semantics(
              container: true,
              liveRegion: true,
              label: weekPickerLiveText(
                refusal: _refusal,
                announcement: widget.selectionAnnouncement,
                summary: widget.selectionSummary,
              ),
              child: const SizedBox.expand(),
            ),
          ),
        ),
      ],
    );
  }
}

/// The visible week's name between the arrows; a button to the full calendar when the host
/// gives one (week-picker.md, Sizes / Dimensions: Week label; States: Week label pressable).
class _WeekLabel extends StatelessWidget {
  const _WeekLabel({required this.label, required this.openLabel, required this.onOpen});

  final String label;
  final String? openLabel;

  /// Null: plain text.
  final VoidCallback? onOpen;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final Color ink = aura.colors.ink.secondary;
    // Padded as a text button's label is, so the press wash has room round the words.
    final Widget text = Padding(
      padding: EdgeInsets.symmetric(horizontal: spacing.s2, vertical: spacing.s1),
      child: Text(
        label,
        style: aura.typography.labelSmall(color: ink),
        textAlign: TextAlign.center,
        maxLines: 1,
        softWrap: false,
        overflow: TextOverflow.ellipsis,
      ),
    );
    final VoidCallback? open = onOpen;
    final String? spoken = openLabel;
    if (open == null || spoken == null) return text;

    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    return AuraPressable(
      onTap: open,
      treatment: AuraPressTreatment.tint,
      borderRadius: corners,
      contentColor: ink,
      // The touch-down lands alone before the calendar starts to rise.
      beatBeforeTap: true,
      semanticLabel: '$spoken, $label',
      child: ExcludeSemantics(child: text),
    );
  }
}
