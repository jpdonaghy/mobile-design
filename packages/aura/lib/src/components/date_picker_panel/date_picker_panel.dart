import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../date_picker/date_picker_calendar.dart';
import '../date_picker/date_picker_policy.dart';
import 'date_picker_panel_tail.dart';

/// The date picker's full calendar, placed straight into a sheet or step the host already has
/// (date-picker-panel.md).
///
/// The weekday band, the months and an optional tail with the voice line and the fact row. It has
/// no head, no Clear and no button of its own: the host shows the question, the progress and the
/// confirm action. Each accepted tap reports the new selection through [onChanged] at once.
///
/// The host scrolls it. As a column ([asSliver] false) it is as tall as all its months, so it goes
/// inside the host's scroll view. As a sliver group ([asSliver] true) it goes in the host's one
/// custom scroll view, for instance a sheet's `bodySliver`, and builds the months near the view.
/// Every string, date and spoken word comes from the host; the panel works out only the day
/// numbers.
class AuraDatePickerPanel extends StatefulWidget {
  const AuraDatePickerPanel({
    super.key,
    required this.mode,
    required this.value,
    required this.onChanged,
    required this.months,
    required this.weekdayLabels,
    required this.dayLabel,
    required this.dayAccessibilityLabel,
    required this.copyBuilder,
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
    this.voiceIdleText,
    this.derivedFact,
    this.today,
    this.enabled = true,
    this.asSliver = false,
  }) : assert(weekdayLabels.length == DateTime.daysPerWeek, 'weekdayLabels holds exactly 7 labels'),
       assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)');

  /// The answer's shape; the composer's choice, never the person's.
  final AuraDatePickerMode mode;

  /// The selection. A different value from the parent replaces the one in the panel.
  final AuraDatePickerValue value;

  /// Fires on every accepted tap, with the new selection. A refused tap does not fire it.
  final ValueChanged<AuraDatePickerValue> onChanged;

  /// The months of the window, in scroll order.
  final List<AuraDatePickerMonth> months;

  /// Exactly seven, ordered from [firstDayOfWeek].
  final List<String> weekdayLabels;

  /// A short day, used to write refusals ("Sep 16"); never the cell's number.
  final String Function(DateTime date) dayLabel;

  /// A day in full, spoken on its cell ("Tuesday, September 16").
  final String Function(DateTime date) dayAccessibilityLabel;

  /// Run on every change, as the picker runs it; the panel draws and speaks none of its words.
  final AuraDatePickerCopyBuilder copyBuilder;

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

  /// The policy line in the tail: "Requires 7 days notice". A refusal takes its place until the
  /// next accepted tap; with none, the line shows only during a refusal.
  final String? voiceIdleText;

  /// The fact row in the tail.
  final AuraDatePickerFactBuilder? derivedFact;

  /// The day marked as today, and scrolled to the middle of the view on first layout; the host
  /// passes it, so nothing reads the clock.
  final DateTime? today;

  /// Off, taps and keys do nothing. The panel does not dim: the host shows that it is off.
  final bool enabled;

  /// A sliver group for a custom scroll view, building months near the view, in place of a
  /// column that builds them all.
  final bool asSliver;

  @override
  State<AuraDatePickerPanel> createState() => _AuraDatePickerPanelState();
}

class _AuraDatePickerPanelState extends State<AuraDatePickerPanel> {
  late AuraDatePickerValue _value = widget.value;

  /// The refusal that has replaced the idle voice until the next accepted tap.
  String? _refusal;

  final DatePickerCalendarController _calendar = DatePickerCalendarController();

  @override
  void initState() {
    super.initState();
    // Today in the middle of the host's view, at once, before anyone sees it scroll.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) _calendar.revealToday();
    });
  }

  @override
  void didUpdateWidget(AuraDatePickerPanel oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Controlled: a new value from the parent replaces the selection in the panel. The one the
    // panel just reported, coming back, changes nothing.
    if (widget.value != oldWidget.value && widget.value != _value) {
      _value = widget.value;
      _refusal = null;
    }
  }

  @override
  void dispose() {
    _calendar.dispose();
    super.dispose();
  }

  AuraDateSelectionPolicy _policy() => AuraDateSelectionPolicy(
    mode: widget.mode,
    value: _value,
    minDate: widget.minDate,
    maxDate: widget.maxDate,
    blackouts: widget.blackouts,
  );

  void _onDay(DateTime day) {
    final AuraDatePickerPanel w = widget;
    final AuraDateSelectionResult result = _policy().select(day, enabled: w.enabled);
    final AuraDatePickerBlackout? blocking = result.blockingBlackout;
    switch (result.rejection) {
      case null:
        setState(() {
          _value = result.value;
          _refusal = null;
        });
        w.onChanged(result.value);
      case AuraDateSelectionRejection.blackout:
        setState(() => _refusal = '${w.dayLabel(day)} · ${blocking!.label}');
      case AuraDateSelectionRejection.rangeCrossesBlackout:
        setState(
          () => _refusal = '${w.rangeCrossesBlackoutPrefix} ${w.dayLabel(blocking!.date)} · ${blocking.label}',
        );
      case AuraDateSelectionRejection.disabled || AuraDateSelectionRejection.unavailable:
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    final AuraDatePickerPanel w = widget;
    final spacing = context.aura.spacing;
    final DatePickerGrid grid = DatePickerGrid(
      months: w.months,
      policy: _policy(),
      firstDayOfWeek: w.firstDayOfWeek,
      today: w.today,
      dayAccessibilityLabel: w.dayAccessibilityLabel,
      words: DatePickerDayWords(
        unavailable: w.unavailableSemanticLabel,
        blackout: w.blackoutSemanticLabel,
        selected: w.selectedSemanticLabel,
        rangeStart: w.rangeStartSemanticLabel,
        rangeEnd: w.rangeEndSemanticLabel,
        rangeSpan: w.rangeSpanSemanticLabel,
        today: w.todaySemanticLabel,
      ),
      onDay: _onDay,
      controller: _calendar,
      // A day reached by the keyboard stops clear of the edge fades a host sheet draws.
      revealMargin: spacing.s7,
    );
    _calendar.grid = grid;

    // Run as the picker runs it, on every change; its words belong to the host's own chrome.
    w.copyBuilder(w.mode, _value);

    final String? voice = _refusal ?? w.voiceIdleText;
    final AuraDatePickerFact? fact = w.derivedFact?.call(_value);
    final Widget? tail = voice == null && fact == null ? null : DatePickerPanelTail(voice: voice, fact: fact);
    // Scrolls with the months: here nothing above it is pinned.
    final Widget band = Padding(
      padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s2, spacing.padScreen, 0),
      child: DatePickerWeekdayBand(labels: w.weekdayLabels),
    );
    Widget month(BuildContext context, int i) => DatePickerMonthBlock(key: ValueKey<int>(i), index: i, grid: grid);

    final bool off = !w.enabled;
    final Widget content = w.asSliver
        ? SliverIgnorePointer(
            ignoring: off,
            sliver: SliverMainAxisGroup(
              slivers: <Widget>[
                SliverToBoxAdapter(child: band),
                SliverList.builder(itemCount: w.months.length, itemBuilder: month),
                if (tail != null) SliverToBoxAdapter(child: tail),
              ],
            ),
          )
        : IgnorePointer(
            ignoring: off,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                band,
                // Every month, whatever the count: the host's scroll view holds them all.
                for (int i = 0; i < w.months.length; i++) month(context, i),
                ?tail,
              ],
            ),
          );

    // Off, the days are no stop for the keyboard either; on, the arrows move between them.
    return ExcludeFocus(
      excluding: off,
      child: Focus(
        canRequestFocus: false,
        skipTraversal: true,
        includeSemantics: false,
        onKeyEvent: _calendar.handleKey,
        child: content,
      ),
    );
  }
}
