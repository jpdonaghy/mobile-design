// The calendar the date picker's sheet scrolls: the weekday band, month blocks, week rows and
// day cells, and the keyboard and scrolling that move between days (date-picker.md, Anatomy;
// Sizes / Dimensions: Weekday band, Month block, Day cell; Keyboard). The date picker panel
// draws the same grid.
import 'dart:math' as math;

import 'package:flutter/rendering.dart' show RenderAbstractViewport;
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'date_picker_policy.dart';

/// The today ring and the keyboard focus ring: 1 px inside the shape (date-picker.md, Variants:
/// Today marker; States: Keyboard focus; focus-and-keyboard.md, deviation table).
const double _ringWidth = 1;

/// The line between months (date-picker.md, Month block: Divider).
const double _dividerThickness = 1;

/// A key that reaches an unbuilt day scrolls this share of a viewport first (date-picker.md,
/// Keyboard).
const double _keyboardStep = 0.75;

/// The grid's sizes, from the tokens (date-picker.md, Day cell).
extension DatePickerMetrics on AuraThemeData {
  /// A week row: `standardTapTarget + s1`, 52.
  double get datePickerCellHeight => affordance.standardTapTarget + spacing.s1;

  /// The day's circle and the range band: `standardTapTarget - s2 - s1 / 2`, 38.
  double get datePickerShape => affordance.standardTapTarget - spacing.s2 - spacing.s1 / 2;
}

/// The words a day cell speaks after its date (date-picker.md, Accessibility: Day cell).
@immutable
class DatePickerDayWords {
  const DatePickerDayWords({
    required this.unavailable,
    required this.blackout,
    required this.selected,
    required this.rangeStart,
    required this.rangeEnd,
    required this.rangeSpan,
    required this.today,
  });

  final String unavailable;
  final String blackout;
  final String selected;
  final String rangeStart;
  final String rangeEnd;
  final String rangeSpan;
  final String today;

  @override
  bool operator ==(Object other) =>
      other is DatePickerDayWords &&
      other.unavailable == unavailable &&
      other.blackout == blackout &&
      other.selected == selected &&
      other.rangeStart == rangeStart &&
      other.rangeEnd == rangeEnd &&
      other.rangeSpan == rangeSpan &&
      other.today == today;

  @override
  int get hashCode => Object.hash(unavailable, blackout, selected, rangeStart, rangeEnd, rangeSpan, today);
}

/// What every month of one calendar shares: the window, the rules, the words and where a tap
/// goes.
@immutable
class DatePickerGrid {
  DatePickerGrid({
    required this.months,
    required this.policy,
    required this.firstDayOfWeek,
    required DateTime? today,
    required this.dayAccessibilityLabel,
    required this.words,
    required this.onDay,
    required this.controller,
    this.revealMargin = 0,
  }) : assert(firstDayOfWeek >= 1 && firstDayOfWeek <= 7, 'firstDayOfWeek is 1 (Monday) to 7 (Sunday)'),
       today = AuraDateSelectionPolicy.normalizeNullable(today);

  final List<AuraDatePickerMonth> months;
  final AuraDateSelectionPolicy policy;
  final int firstDayOfWeek;
  final DateTime? today;
  final String Function(DateTime date) dayAccessibilityLabel;
  final DatePickerDayWords words;
  final ValueChanged<DateTime> onDay;
  final DatePickerCalendarController controller;

  /// How far from the scroller's edges a day reached by the keyboard comes to rest: clear of
  /// whatever fades those edges.
  final double revealMargin;

  /// Where [date]'s month sits in [months], or -1 when it is not in the window.
  int monthIndexOf(DateTime date) =>
      months.indexWhere((AuraDatePickerMonth m) => m.month.year == date.year && m.month.month == date.month);
}

/// The days on screen, and the keyboard and scrolling that move between them (date-picker.md,
/// Keyboard; Month window and scrolling).
class DatePickerCalendarController {
  final Map<DateTime, _DayCellState> _days = <DateTime, _DayCellState>{};
  DatePickerGrid? _grid;
  DateTime? _focused;
  bool _disposed = false;

  /// The grid as last built; set by whoever builds the months.
  set grid(DatePickerGrid value) => _grid = value;

  void dispose() => _disposed = true;

  void _attach(DateTime day, _DayCellState cell) => _days[day] = cell;

  void _detach(DateTime day, _DayCellState cell) {
    if (!identical(_days[day], cell)) return;
    _days.remove(day);
    if (_focused == day) _focused = null;
  }

  void _focusChanged(DateTime day, bool focused) {
    if (focused) {
      _focused = day;
    } else if (_focused == day) {
      _focused = null;
    }
  }

  ScrollPosition? _position() {
    for (final _DayCellState cell in _days.values) {
      if (cell.mounted) return Scrollable.maybeOf(cell.context)?.position;
    }
    return null;
  }

  /// Scrolls so [grid]'s today sits in the middle of the view, at once: one viewport at a time
  /// until its month is built (date-picker.md, Month window and scrolling).
  void revealToday() {
    final DatePickerGrid? grid = _grid;
    final DateTime? today = grid?.today;
    if (grid == null || today == null || grid.monthIndexOf(today) < 0) return;
    _stepToward(today, 0);
  }

  void _stepToward(DateTime day, int steps) {
    if (_disposed) return;
    final _DayCellState? cell = _days[day];
    if (cell != null && cell.mounted) {
      Scrollable.ensureVisible(cell.context, alignment: 0.5);
      return;
    }
    final ScrollPosition? position = _position();
    if (position == null || !position.hasContentDimensions || steps > (_grid?.months.length ?? 0)) return;
    final double to = math.min(position.pixels + position.viewportDimension, position.maxScrollExtent);
    if (to <= position.pixels) return;
    position.jumpTo(to);
    SchedulerBinding.instance.addPostFrameCallback((Duration _) => _stepToward(day, steps + 1));
  }

  /// Arrow keys between days; put it on a focus node above the days.
  KeyEventResult handleKey(FocusNode node, KeyEvent event) {
    if (event is! KeyDownEvent && event is! KeyRepeatEvent) return KeyEventResult.ignored;
    final DatePickerGrid? grid = _grid;
    final DateTime? from = _focused;
    final _DayCellState? cell = from == null ? null : _days[from];
    if (grid == null || from == null || cell == null || !cell.mounted) return KeyEventResult.ignored;
    final HardwareKeyboard keyboard = HardwareKeyboard.instance;
    if (keyboard.isControlPressed || keyboard.isMetaPressed || keyboard.isAltPressed) {
      return KeyEventResult.ignored;
    }
    // Left and right follow what the eye sees: in right to left, left is the next day.
    final int ahead = Directionality.of(cell.context) == TextDirection.rtl ? -1 : 1;
    final int delta = switch (event.logicalKey) {
      LogicalKeyboardKey.arrowLeft => -ahead,
      LogicalKeyboardKey.arrowRight => ahead,
      LogicalKeyboardKey.arrowUp => -DateTime.daysPerWeek,
      LogicalKeyboardKey.arrowDown => DateTime.daysPerWeek,
      _ => 0,
    };
    if (delta == 0) return KeyEventResult.ignored;
    final DateTime to = AuraDateSelectionPolicy.shiftCalendarDate(from, delta);
    if (grid.monthIndexOf(to) < 0) return KeyEventResult.ignored;
    // A dead day stops the move.
    if (grid.policy.isUnavailable(to)) return KeyEventResult.handled;
    final _DayCellState? next = _days[to];
    if (next != null && next.mounted) {
      next.focus();
    } else {
      _scrollThenFocus(to, forward: delta > 0, motion: cell.context.aura.motion, still: _still(cell.context));
    }
    return KeyEventResult.handled;
  }

  Future<void> _scrollThenFocus(
    DateTime day, {
    required bool forward,
    required AuraMotion motion,
    required bool still,
  }) async {
    final int most = math.max(1, _grid?.months.length ?? 1);
    for (int i = 0; i < most && !_disposed; i++) {
      final ScrollPosition? position = _position();
      if (position == null || !position.hasContentDimensions) return;
      final double by = position.viewportDimension * _keyboardStep * (forward ? 1 : -1);
      final double to = (position.pixels + by).clamp(position.minScrollExtent, position.maxScrollExtent);
      if (to == position.pixels) return;
      if (still) {
        position.jumpTo(to);
      } else {
        await position.animateTo(to, duration: motion.durBase, curve: motion.standard);
      }
      await SchedulerBinding.instance.endOfFrame;
      final _DayCellState? cell = _days[day];
      if (cell != null && cell.mounted) {
        cell.focus();
        return;
      }
    }
  }
}

bool _still(BuildContext context) => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

/// The seven weekday labels over the grid, and the 12 below them that keeps the months clear
/// of them (date-picker.md, Weekday band). Not read aloud.
class DatePickerWeekdayBand extends StatelessWidget {
  const DatePickerWeekdayBand({super.key, required this.labels})
    : assert(labels.length == DateTime.daysPerWeek, 'weekdayLabels holds exactly 7 labels');

  /// Ordered from the first day of the week.
  final List<String> labels;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final TextStyle style = aura.typography.weekday(color: aura.colors.ink.secondary);
    return ExcludeSemantics(
      child: Padding(
        padding: EdgeInsets.only(bottom: aura.spacing.s3),
        child: AuraPart.around(
          id: 'weekday-band',
          child: Row(
            children: <Widget>[
              for (final String label in labels)
                Expanded(
                  child: AuraPart(
                    id: 'weekday-label',
                    child: Text(
                      label,
                      style: style,
                      textAlign: TextAlign.center,
                      maxLines: 1,
                      softWrap: false,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

/// One month: the divider after the first, its heading, and its weeks (date-picker.md, Month
/// block).
class DatePickerMonthBlock extends StatelessWidget {
  const DatePickerMonthBlock({super.key, required this.index, required this.grid});

  /// Its place in [DatePickerGrid.months].
  final int index;
  final DatePickerGrid grid;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final AuraDatePickerMonth month = grid.months[index];
    final int year = month.month.year, number = month.month.month;
    final DateTime first = DateTime(year, number);
    final int length = DateTime(year, number + 1, 0).day;
    const int week = DateTime.daysPerWeek;
    final int blanks = (first.weekday - grid.firstDayOfWeek + week) % week;
    final int rows = ((blanks + length) / week).ceil();

    DateTime? dayAt(int cell) {
      final int day = cell - blanks + 1;
      return day < 1 || day > length ? null : DateTime(year, number, day);
    }

    return AuraPart.around(
      id: 'month-block',
      child: Padding(
        padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, 0, spacing.padScreen, spacing.s4),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (index > 0) ...<Widget>[
              AuraPart(
                id: 'divider',
                child: SizedBox(
                  height: _dividerThickness,
                  child: ColoredBox(color: aura.colors.hairlines.line),
                ),
              ),
              SizedBox(height: spacing.s5),
            ],
            AuraPart(
              id: 'month-heading',
              child: Semantics(
                header: true,
                child: Text(month.label, style: aura.typography.title(color: aura.colors.ink.primary)),
              ),
            ),
            SizedBox(height: spacing.s2),
            for (int row = 0; row < rows; row++)
              _WeekRow(
                days: <DateTime?>[for (int col = 0; col < week; col++) dayAt(row * week + col)],
                grid: grid,
              ),
          ],
        ),
      ),
    );
  }
}

/// Seven columns of one week, and the range band behind them (date-picker.md, Variants: Band).
class _WeekRow extends StatelessWidget {
  const _WeekRow({required this.days, required this.grid});

  /// Seven, null where the cell is outside the month.
  final List<DateTime?> days;
  final DatePickerGrid grid;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double height = aura.datePickerCellHeight;
    final double band = aura.datePickerShape;
    final List<AuraDateSelectionVisual?> visuals = <AuraDateSelectionVisual?>[
      for (final DateTime? day in days) day == null ? null : grid.policy.visualFor(day),
    ];
    final List<(int, int)> runs = _bandRuns(visuals);

    // Each stretch of band is one box, so no seam shows where two cells meet; half a column is
    // the unit, as an endpoint's band starts or stops at its centre.
    Widget? bands;
    if (runs.isNotEmpty) {
      final List<Widget> pieces = <Widget>[];
      int at = 0;
      for (final (int from, int to) in runs) {
        if (from > at) pieces.add(Spacer(flex: from - at));
        pieces.add(
          Expanded(
            flex: to - from,
            child: AuraPart(
              id: 'range-band',
              child: SizedBox(
                height: band,
                child: ColoredBox(color: aura.colors.selection.range),
              ),
            ),
          ),
        );
        at = to;
      }
      if (at < _halves) pieces.add(Spacer(flex: _halves - at));
      bands = Positioned.fill(
        child: Center(child: Row(children: pieces)),
      );
    }

    return AuraPart.around(
      id: 'week-row',
      child: SizedBox(
        height: height,
        child: Stack(
          fit: StackFit.expand,
          children: <Widget>[
            ?bands,
            Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                for (final (int index, DateTime? day) in days.indexed)
                  Expanded(
                    child: day == null
                        ? const SizedBox.shrink()
                        : DatePickerDayCell(
                            key: ValueKey<DateTime>(day),
                            date: day,
                            visual: visuals[index]!,
                            grid: grid,
                          ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Half-columns in a week.
const int _halves = DateTime.daysPerWeek * 2;

/// The stretches of band in a week, in half-columns from the start edge: a span fills its cell,
/// a start fills its end half, an end its start half; neighbours join.
List<(int, int)> _bandRuns(List<AuraDateSelectionVisual?> visuals) {
  final List<(int, int)> runs = <(int, int)>[];
  for (int col = 0; col < visuals.length; col++) {
    final (int, int)? piece = switch (visuals[col]) {
      AuraDateSelectionVisual.rangeSpan => (col * 2, col * 2 + 2),
      AuraDateSelectionVisual.rangeStart => (col * 2 + 1, col * 2 + 2),
      AuraDateSelectionVisual.rangeEnd => (col * 2, col * 2 + 1),
      _ => null,
    };
    if (piece == null) continue;
    if (runs.isNotEmpty && runs.last.$2 == piece.$1) {
      runs[runs.length - 1] = (runs.last.$1, piece.$2);
    } else {
      runs.add(piece);
    }
  }
  return runs;
}

/// One day: its circle and number, pressed, focused and spoken (date-picker.md, Day cell;
/// States: Day cell; Accessibility).
class DatePickerDayCell extends StatefulWidget {
  const DatePickerDayCell({super.key, required this.date, required this.visual, required this.grid});

  /// A calendar date with no time.
  final DateTime date;
  final AuraDateSelectionVisual visual;
  final DatePickerGrid grid;

  @override
  State<DatePickerDayCell> createState() => _DayCellState();
}

class _DayCellState extends State<DatePickerDayCell> {
  late final FocusNode _node = FocusNode(debugLabel: 'AuraDatePicker day');
  Record? _appearance;
  late Widget _button;

  @override
  void initState() {
    super.initState();
    widget.grid.controller._attach(widget.date, this);
  }

  @override
  void didUpdateWidget(DatePickerDayCell oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.date != widget.date || !identical(oldWidget.grid.controller, widget.grid.controller)) {
      oldWidget.grid.controller._detach(oldWidget.date, this);
      widget.grid.controller._attach(widget.date, this);
    }
  }

  @override
  void dispose() {
    widget.grid.controller._detach(widget.date, this);
    _node.dispose();
    super.dispose();
  }

  void focus() => _node.requestFocus();

  void _onFocusChange(bool focused) {
    widget.grid.controller._focusChanged(widget.date, focused);
    if (focused) _reveal();
  }

  /// Into view with the move: down to the end edge, or up to the start edge, whichever it is
  /// past, clear of [DatePickerGrid.revealMargin] (date-picker.md, Keyboard).
  void _reveal() {
    final RenderObject? box = context.findRenderObject();
    final ScrollPosition? position = Scrollable.maybeOf(context)?.position;
    if (box == null || !box.attached || position == null || !position.hasContentDimensions) return;
    final RenderAbstractViewport viewport = RenderAbstractViewport.of(box);
    final Rect around = box.paintBounds.inflate(widget.grid.revealMargin);
    final double atEnd = viewport.getOffsetToReveal(box, 1, rect: around).offset;
    final double atStart = viewport.getOffsetToReveal(box, 0, rect: around).offset;
    double to = position.pixels;
    if (to < atEnd) {
      to = atEnd;
    } else if (to > atStart) {
      to = atStart;
    }
    to = to.clamp(position.minScrollExtent, position.maxScrollExtent);
    if (to == position.pixels) return;
    final AuraMotion motion = context.aura.motion;
    if (_still(context)) {
      position.jumpTo(to);
    } else {
      position.animateTo(to, duration: motion.durBase, curve: motion.standard);
    }
  }

  void _tap() => widget.grid.onDay(widget.date);

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final DatePickerGrid grid = widget.grid;
    final DateTime date = widget.date;
    final AuraDateSelectionVisual visual = widget.visual;
    final bool dead = visual == AuraDateSelectionVisual.unavailable;
    final bool barred = visual == AuraDateSelectionVisual.blackout;
    final bool filled = switch (visual) {
      AuraDateSelectionVisual.selected ||
      AuraDateSelectionVisual.rangeStart ||
      AuraDateSelectionVisual.rangeEnd => true,
      _ => false,
    };
    final bool selected = filled || visual == AuraDateSelectionVisual.rangeSpan;
    final bool today = AuraDateSelectionPolicy.sameDay(grid.today, date);
    final DatePickerDayWords words = grid.words;

    final String label = <String>[
      grid.dayAccessibilityLabel(date),
      if (dead) words.unavailable,
      if (barred) '${words.blackout}: ${grid.policy.blackoutFor(date)!.label}',
      ...switch (visual) {
        AuraDateSelectionVisual.selected => <String>[words.selected],
        AuraDateSelectionVisual.rangeStart => <String>[words.rangeStart],
        AuraDateSelectionVisual.rangeEnd => <String>[words.rangeEnd],
        AuraDateSelectionVisual.rangeSpan => <String>[words.rangeSpan],
        _ => const <String>[],
      },
      if (today) words.today,
    ].join(', ');

    // A selection updates the grid, but usually changes only a few days.
    // Compare the spoken label and just the tokens the day draws. Changing
    // the material of the surrounding sheet leaves every number alone.
    // The handlers read the current widget, including its host and controller.
    final double size = aura.datePickerShape;
    final appearance = (
      date,
      visual,
      today,
      label,
      colors.composed,
      aura.typography.label,
      size,
      aura.radii.pill,
    );
    if (appearance == _appearance) return _button;

    final Color ink = switch (visual) {
      AuraDateSelectionVisual.plain => colors.ink.primary,
      AuraDateSelectionVisual.unavailable => colors.ink.quaternary,
      AuraDateSelectionVisual.blackout => colors.ink.tertiary,
      AuraDateSelectionVisual.rangeSpan => colors.selection.onRange,
      _ => colors.selection.onIndicator,
    };
    final TextStyle number = aura.typography
        .tabular(aura.typography.label)(color: ink)
        .copyWith(
          decoration: barred ? TextDecoration.lineThrough : TextDecoration.none,
          decorationColor: ink,
        );
    final BorderRadius pill = BorderRadius.circular(aura.radii.pill);

    Widget shape({required bool ringed}) => AuraPart.around(
      id: 'shape',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn && (filled || ringed)
            ? BoxDecoration(
                color: filled ? colors.selection.indicator : null,
                shape: BoxShape.circle,
                border: ringed ? Border.all(color: colors.ink.primary, width: _ringWidth) : null,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox.square(
        dimension: size,
        // Laid out at its own size, so large text spills past the circle rather than being cut.
        child: OverflowBox(
          minWidth: 0,
          minHeight: 0,
          maxWidth: double.infinity,
          maxHeight: double.infinity,
          child: AuraPart(
            id: 'number',
            child: Text(
              '${date.day}',
              style: number,
              maxLines: 1,
              softWrap: false,
              textAlign: TextAlign.center,
            ),
          ),
        ),
      ),
    );

    final VoidCallback? onTap = dead ? null : _tap;
    _button = AuraPart.around(
      id: 'day-cell',
      child: Center(
        child: AuraPressable(
          focusable: false,
          onTap: onTap,
          disabled: dead,
          treatment: AuraPressTreatment.compress,
          borderRadius: pill,
          contentColor: ink,
          // A blackout answers with words only.
          haptic: barred ? AuraPressHaptic.none : null,
          semanticLabel: label,
          child: AuraFocusable(
            focusNode: _node,
            enabled: !dead,
            onActivate: onTap,
            onFocusChange: _onFocusChange,
            builder: (BuildContext context, bool focusVisible) => Semantics(
              selected: selected,
              child: ExcludeSemantics(
                child: AuraFocusRing(
                  visible: focusVisible,
                  color: filled ? colors.selection.onIndicator : colors.brand.primary,
                  width: _ringWidth,
                  // In the ring's own 1 px slot on the circle's edge, where the today ring sits.
                  gap: -_ringWidth,
                  borderRadius: pill,
                  // The focus ring takes the today ring's place.
                  child: shape(ringed: today && !filled && !focusVisible),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    _appearance = appearance;
    return _button;
  }
}
