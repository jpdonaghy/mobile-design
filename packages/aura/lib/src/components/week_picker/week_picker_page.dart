// One page of the week picker: seven columns of a weekday label over a day, the range band
// behind them and its tabs into the page inset (week-picker.md, Anatomy 3 to 5; Variants; Sizes /
// Dimensions).
import 'dart:ui' show lerpDouble;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../date_picker/date_picker_calendar.dart' show DatePickerDayWords;
import '../date_picker/date_picker_policy.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'week_picker_policy.dart';

/// The keyboard focus ring on a day: 1 px, in the circle's own edge (week-picker.md, States:
/// Keyboard focus; focus-and-keyboard.md, deviation table).
const double _ringWidth = 1;

/// The days on screen by date, and the one with focus: what the arrow keys move between.
class WeekPickerDays {
  final Map<DateTime, FocusNode> _nodes = <DateTime, FocusNode>{};

  /// The day that has focus, or null.
  DateTime? get focused => _focused;
  DateTime? _focused;

  void _attach(DateTime day, FocusNode node) => _nodes[day] = node;

  void _detach(DateTime day, FocusNode node) {
    if (!identical(_nodes[day], node)) return;
    _nodes.remove(day);
    if (_focused == day) _focused = null;
  }

  void _focusChanged(DateTime day, bool focused) {
    if (focused) {
      _focused = day;
    } else if (_focused == day) {
      _focused = null;
    }
  }

  /// Moves focus to [day] if it is on screen; false when it is not.
  bool focus(DateTime day) {
    final FocusNode? node = _nodes[day];
    if (node == null || node.context == null) return false;
    node.requestFocus();
    return true;
  }
}

/// What every page of one picker shares: the rules, the words, and where a tap goes.
@immutable
class WeekPickerSetup {
  const WeekPickerSetup({
    required this.policy,
    required this.window,
    required this.weekdayLabels,
    required this.weekLabelBuilder,
    required this.dayAccessibilityLabel,
    required this.words,
    required this.today,
    required this.enabled,
    required this.weekdayBox,
    required this.onDay,
    required this.days,
  });

  final AuraDateSelectionPolicy policy;
  final WeekPickerWindow window;
  final List<String> weekdayLabels;
  final String Function(DateTime weekStart) weekLabelBuilder;
  final String Function(DateTime date) dayAccessibilityLabel;
  final DatePickerDayWords words;

  /// Normalized, or null.
  final DateTime? today;
  final bool enabled;

  /// The weekday label's box: `max(weekday line height, s5)`.
  final double weekdayBox;
  final ValueChanged<DateTime> onDay;
  final WeekPickerDays days;
}

/// One week: its band and tabs behind, its seven columns in front, named for the week to
/// assistive technology and hidden from it unless it is the week on screen (week-picker.md,
/// Semantics container per page).
class WeekPickerPage extends StatelessWidget {
  const WeekPickerPage({super.key, required this.week, required this.current, required this.setup});

  /// The week's first day.
  final DateTime week;

  /// Whether this is the week on screen, rather than a neighbour drawn while dragging.
  final bool current;
  final WeekPickerSetup setup;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final List<DateTime> days = setup.window.daysOf(week);
    final AuraDateSelectionPolicy policy = setup.policy;
    final List<AuraDateSelectionVisual> visuals = <AuraDateSelectionVisual>[
      for (final DateTime day in days) policy.visualFor(day),
    ];
    final ({bool start, bool end}) tabs = weekPickerContinuation(policy.mode, policy.value, week);

    return ExcludeSemantics(
      excluding: !current,
      child: Semantics(
        container: true,
        explicitChildNodes: true,
        label: setup.weekLabelBuilder(week),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: spacing.s2),
          child: Stack(
            // The tabs reach into the page inset, outside the columns.
            clipBehavior: Clip.none,
            children: <Widget>[
              Positioned(
                top: setup.weekdayBox + spacing.s1,
                left: 0,
                right: 0,
                height: aura.affordance.standardTapTarget,
                child: _Bands(runs: weekPickerBandRuns(visuals), start: tabs.start, end: tabs.end),
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  for (int i = 0; i < days.length; i++)
                    Expanded(
                      child: _Column(
                        label: setup.weekdayLabels[i],
                        day: WeekPickerDay(key: ValueKey<DateTime>(days[i]), date: days[i], setup: setup),
                        weekdayBox: setup.weekdayBox,
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The range band behind the days, one box per stretch, and its tabs through the page inset
/// (week-picker.md, Variants: Band; Range continuation).
class _Bands extends StatelessWidget {
  const _Bands({required this.runs, required this.start, required this.end});

  final List<(int, int)> runs;
  final bool start;
  final bool end;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final Color color = aura.colors.selection.range;
    final double inset = spacing.s1 / 2;
    final double height = aura.affordance.standardTapTarget - spacing.s1;
    if (runs.isEmpty && !start && !end) return const SizedBox.shrink();

    final List<Widget> pieces = <Widget>[];
    int at = 0;
    for (final (int from, int to) in runs) {
      if (from > at) pieces.add(Spacer(flex: from - at));
      pieces.add(
        Expanded(
          flex: to - from,
          child: AuraPart(
            id: 'range-band',
            child: ColoredBox(color: color, child: const SizedBox.expand()),
          ),
        ),
      );
      at = to;
    }
    if (at < weekPickerHalves && runs.isNotEmpty) pieces.add(Spacer(flex: weekPickerHalves - at));

    Widget tab() => AuraPart(
      id: 'range-continuation-tab',
      child: ColoredBox(color: color, child: const SizedBox.expand()),
    );

    return Stack(
      clipBehavior: Clip.none,
      children: <Widget>[
        if (pieces.isNotEmpty)
          Positioned.fill(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: inset),
              child: Row(crossAxisAlignment: CrossAxisAlignment.stretch, children: pieces),
            ),
          ),
        if (start)
          PositionedDirectional(start: -spacing.s2, top: inset, width: spacing.s2, height: height, child: tab()),
        if (end)
          PositionedDirectional(end: -spacing.s2, top: inset, width: spacing.s2, height: height, child: tab()),
      ],
    );
  }
}

/// A weekday label over its day (week-picker.md, Anatomy 4).
class _Column extends StatelessWidget {
  const _Column({required this.label, required this.day, required this.weekdayBox});

  final String label;
  final Widget day;
  final double weekdayBox;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPart.around(
      id: 'column',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          // The day's own name already says which weekday it is.
          ExcludeSemantics(
            child: AuraPart(
              id: 'weekday-label',
              child: SizedBox(
                height: weekdayBox,
                child: Center(
                  child: Text(
                    label,
                    style: aura.typography.weekday(color: aura.colors.ink.secondary),
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.clip,
                  ),
                ),
              ),
            ),
          ),
          SizedBox(height: aura.spacing.s1),
          day,
        ],
      ),
    );
  }
}

/// How a day is painted at one moment: its circle's fill, its number's ink and how much of the
/// today bar shows. A change of selection eases from one to the next.
@immutable
class _DayLook {
  const _DayLook({required this.fill, required this.ink, required this.bar});

  final Color fill;
  final Color ink;
  final double bar;

  static _DayLook lerp(_DayLook a, _DayLook b, double t) => _DayLook(
    fill: Color.lerp(a.fill, b.fill, t)!,
    ink: Color.lerp(a.ink, b.ink, t)!,
    bar: lerpDouble(a.bar, b.bar, t)!,
  );

  @override
  bool operator ==(Object other) =>
      other is _DayLook && other.fill == fill && other.ink == ink && other.bar == bar;

  @override
  int get hashCode => Object.hash(fill, ink, bar);
}

class _DayLookTween extends Tween<_DayLook> {
  _DayLookTween({super.end});

  @override
  _DayLook lerp(double t) => _DayLook.lerp(begin!, end!, t);
}

/// One day action: the 48 circle with its number and today bar, pressed, focused and spoken
/// (week-picker.md, Anatomy 5; States; Accessibility: Day).
class WeekPickerDay extends StatefulWidget {
  const WeekPickerDay({super.key, required this.date, required this.setup});

  /// A calendar date with no time.
  final DateTime date;
  final WeekPickerSetup setup;

  @override
  State<WeekPickerDay> createState() => _WeekPickerDayState();
}

class _WeekPickerDayState extends State<WeekPickerDay> {
  late final FocusNode _node = FocusNode(debugLabel: 'AuraWeekPicker day');

  @override
  void initState() {
    super.initState();
    widget.setup.days._attach(widget.date, _node);
  }

  @override
  void didUpdateWidget(WeekPickerDay oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.date != widget.date || !identical(oldWidget.setup.days, widget.setup.days)) {
      oldWidget.setup.days._detach(oldWidget.date, _node);
      widget.setup.days._attach(widget.date, _node);
    }
  }

  @override
  void dispose() {
    widget.setup.days._detach(widget.date, _node);
    _node.dispose();
    super.dispose();
  }

  void _tap() => widget.setup.onDay(widget.date);

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final WeekPickerSetup setup = widget.setup;
    final DateTime date = widget.date;
    final AuraDateSelectionVisual visual = setup.policy.visualFor(date);
    final bool barred = visual == AuraDateSelectionVisual.blackout;
    final bool filled = switch (visual) {
      AuraDateSelectionVisual.selected ||
      AuraDateSelectionVisual.rangeStart ||
      AuraDateSelectionVisual.rangeEnd => true,
      _ => false,
    };
    final bool selected = filled || visual == AuraDateSelectionVisual.rangeSpan;
    final bool today = AuraDateSelectionPolicy.sameDay(setup.today, date);
    // A blackout answers with words, so it stays live; a dead day, or any day while the picker
    // is off, does not.
    final bool live = setup.enabled && visual != AuraDateSelectionVisual.unavailable;
    final VoidCallback? onTap = live ? _tap : null;

    final _DayLook look = _DayLook(
      // Clear of the same colour, so the fill fades in rather than passing through another hue.
      fill: filled ? colors.selection.indicator : colors.selection.indicator.withValues(alpha: 0),
      ink: switch (visual) {
        AuraDateSelectionVisual.plain => colors.ink.primary,
        AuraDateSelectionVisual.unavailable => colors.ink.quaternary,
        AuraDateSelectionVisual.blackout => colors.ink.tertiary,
        AuraDateSelectionVisual.rangeSpan => colors.selection.onRange,
        _ => colors.selection.onIndicator,
      },
      bar: today && !filled ? 1 : 0,
    );
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final double circle = aura.affordance.standardTapTarget;
    final BorderRadius pill = BorderRadius.circular(aura.radii.pill);
    final TextStyle number = aura.typography.tabular(aura.typography.label);

    final String label = weekPickerDaySemantics(
      date: setup.dayAccessibilityLabel(date),
      visual: visual,
      words: setup.words,
      blackout: barred ? setup.policy.blackoutFor(date) : null,
      today: today,
    );

    Widget shape(_DayLook now) => AuraPart.around(
      id: 'circle',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn && now.fill.a > 0
            ? BoxDecoration(color: now.fill, shape: BoxShape.circle)
            : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox.square(
        dimension: circle,
        child: Stack(
          alignment: Alignment.center,
          clipBehavior: Clip.none,
          children: <Widget>[
            // Laid out at its own size, so large text spills past the circle rather than being cut.
            OverflowBox(
              minWidth: 0,
              minHeight: 0,
              maxWidth: double.infinity,
              maxHeight: double.infinity,
              child: AuraPart(
                id: 'day-number',
                child: Text(
                  '${date.day}',
                  style: number(color: now.ink).copyWith(
                    decoration: barred ? TextDecoration.lineThrough : TextDecoration.none,
                    decorationColor: now.ink,
                  ),
                  maxLines: 1,
                  softWrap: false,
                  textAlign: TextAlign.center,
                ),
              ),
            ),
            if (today)
              Positioned(
                bottom: spacing.s1,
                child: AuraPart(
                  id: 'today-bar',
                  child: SizedBox(
                    width: spacing.s5,
                    height: spacing.s1 / 2,
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: colors.ink.primary.withValues(alpha: colors.ink.primary.a * now.bar),
                        borderRadius: pill,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );

    return AuraPart.around(
      id: 'day-action',
      child: SizedBox(
        height: circle,
        // 48 wide even where the column is narrower.
        child: OverflowBox(
          minWidth: circle,
          maxWidth: circle,
          minHeight: circle,
          maxHeight: circle,
          child: AuraPressable(
            focusable: false,
            onTap: onTap,
            disabled: !live,
            treatment: AuraPressTreatment.compress,
            borderRadius: pill,
            contentColor: look.ink,
            // A blackout answers with words only.
            haptic: barred ? AuraPressHaptic.none : null,
            semanticLabel: label,
            child: AuraFocusable(
              focusNode: _node,
              enabled: live,
              onActivate: onTap,
              onFocusChange: (bool focused) => setup.days._focusChanged(date, focused),
              builder: (BuildContext context, bool focusVisible) => Semantics(
                selected: selected,
                child: ExcludeSemantics(
                  child: TweenAnimationBuilder<_DayLook>(
                    tween: _DayLookTween(end: look),
                    duration: still ? Duration.zero : aura.motion.durBase,
                    curve: aura.motion.standard,
                    builder: (BuildContext context, _DayLook now, Widget? _) => AuraFocusRing(
                      visible: focusVisible,
                      color: filled ? colors.selection.onIndicator : colors.brand.primary,
                      width: _ringWidth,
                      // In the circle's own edge.
                      gap: -_ringWidth,
                      borderRadius: pill,
                      child: shape(now),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
