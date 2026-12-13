// The date picker's sheet: head, weekday band, scrolling months and footer, working on its own
// copy of the value until the footer commits it (date-picker.md, Anatomy: Sheet; States: Sheet;
// Commit model).
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../sheet/sheet.dart';
import '../sheet_actions/sheet_actions.dart';
import '../text_button/text_button.dart';
import '../toast/toast.dart';
import '../value_primitives/value_primitives.dart';
import 'date_picker_calendar.dart';
import 'date_picker_policy.dart';

/// Past this many months the body builds only the months near the view (date-picker.md, Month
/// window and scrolling).
const int _lazyMonthThreshold = 4;

/// Everything the sheet is told by its host: the props of the picker that are not the field's
/// (date-picker.md, API; showAuraDatePickerSheet).
@immutable
class DatePickerConfig {
  const DatePickerConfig({
    required this.mode,
    required this.months,
    required this.weekdayLabels,
    required this.dayLabel,
    required this.dayAccessibilityLabel,
    required this.copyBuilder,
    required this.clearLabel,
    required this.rangeCrossesBlackoutPrefix,
    required this.words,
    this.firstDayOfWeek = DateTime.sunday,
    this.minDate,
    this.maxDate,
    this.blackouts = const <AuraDatePickerBlackout>[],
    this.sheetTitle,
    this.sheetKicker,
    this.voiceIdleText,
    this.derivedFact,
    this.today,
  });

  final AuraDatePickerMode mode;
  final List<AuraDatePickerMonth> months;
  final List<String> weekdayLabels;
  final String Function(DateTime date) dayLabel;
  final String Function(DateTime date) dayAccessibilityLabel;
  final AuraDatePickerCopyBuilder copyBuilder;
  final String clearLabel;
  final String rangeCrossesBlackoutPrefix;
  final DatePickerDayWords words;
  final int firstDayOfWeek;
  final DateTime? minDate;
  final DateTime? maxDate;
  final List<AuraDatePickerBlackout> blackouts;
  final String? sheetTitle;
  final String? sheetKicker;
  final String? voiceIdleText;
  final AuraDatePickerFactBuilder? derivedFact;
  final DateTime? today;
}

/// The sheet, drawn where it is put: in [showAuraSheet]'s route, or in place.
class DatePickerSheet extends StatefulWidget {
  const DatePickerSheet({
    super.key,
    required this.config,
    required this.initialValue,
    required this.onCommit,
  });

  final DatePickerConfig config;

  /// The selection it starts from; it works on its own copy.
  final AuraDatePickerValue initialValue;

  /// The footer was tapped with a complete selection.
  final ValueChanged<AuraDatePickerValue> onCommit;

  @override
  State<DatePickerSheet> createState() => _DatePickerSheetState();
}

class _DatePickerSheetState extends State<DatePickerSheet> {
  late AuraDatePickerValue _value = widget.initialValue;

  /// The refusal that has replaced the idle voice until the next accepted action.
  String? _refusal;

  final DatePickerCalendarController _calendar = DatePickerCalendarController();

  @override
  void initState() {
    super.initState();
    // Today in the middle of the view, at once, before anyone sees the sheet scroll.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) _calendar.revealToday();
    });
  }

  @override
  void dispose() {
    _calendar.dispose();
    super.dispose();
  }

  AuraDateSelectionPolicy _policy() {
    final DatePickerConfig c = widget.config;
    return AuraDateSelectionPolicy(
      mode: c.mode,
      value: _value,
      minDate: c.minDate,
      maxDate: c.maxDate,
      blackouts: c.blackouts,
    );
  }

  void _onDay(DateTime day) {
    final DatePickerConfig c = widget.config;
    final AuraDateSelectionResult result = _policy().select(day);
    final AuraDatePickerBlackout? blocking = result.blockingBlackout;
    switch (result.rejection) {
      case null:
        setState(() {
          _value = result.value;
          _refusal = null;
        });
      case AuraDateSelectionRejection.blackout:
        setState(() => _refusal = '${c.dayLabel(day)} · ${blocking!.label}');
      case AuraDateSelectionRejection.rangeCrossesBlackout:
        setState(
          () =>
              _refusal = '${c.rangeCrossesBlackoutPrefix} ${c.dayLabel(blocking!.date)} · ${blocking.label}',
        );
      case AuraDateSelectionRejection.disabled || AuraDateSelectionRejection.unavailable:
        break;
    }
  }

  void _clear() => setState(() {
    _value = AuraDatePickerValue.empty;
    _refusal = null;
  });

  void _commit(AuraDatePickerCopy copy) {
    if (copy.complete) {
      widget.onCommit(_value);
    } else {
      // Never disabled: an early tap says what is missing and the sheet stays.
      showAuraToast(context, message: copy.incompleteMessage ?? copy.footerLabel);
    }
  }

  @override
  Widget build(BuildContext context) {
    final DatePickerConfig c = widget.config;
    final AuraDatePickerCopy copy = c.copyBuilder(c.mode, _value);
    final DatePickerGrid grid = DatePickerGrid(
      months: c.months,
      policy: _policy(),
      firstDayOfWeek: c.firstDayOfWeek,
      today: c.today,
      dayAccessibilityLabel: c.dayAccessibilityLabel,
      words: c.words,
      onDay: _onDay,
      controller: _calendar,
      // The sheet's body fades `s7` under the head; a focused day stops that far clear of either
      // edge.
      revealMargin: context.aura.spacing.s7,
    );
    _calendar.grid = grid;
    final bool lazy = c.months.length > _lazyMonthThreshold;
    final String? status = copy.selectionStatus;

    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      includeSemantics: false,
      onKeyEvent: _calendar.handleKey,
      child: AuraSheet(
        fitContent: true,
        head: _Head(
          kicker: c.sheetKicker,
          title: c.sheetTitle,
          status: status,
          statusSpoken: copy.announcement ?? status,
          clearLabel: c.clearLabel,
          canClear: !_value.isEmpty,
          onClear: _clear,
        ),
        belowHead: DatePickerWeekdayBand(labels: c.weekdayLabels),
        body: lazy
            ? const <Widget>[]
            : <Widget>[
                for (int i = 0; i < c.months.length; i++)
                  DatePickerMonthBlock(key: ValueKey<int>(i), index: i, grid: grid),
              ],
        bodySliver: lazy
            ? SliverList.builder(
                itemCount: c.months.length,
                itemBuilder: (BuildContext context, int i) =>
                    DatePickerMonthBlock(key: ValueKey<int>(i), index: i, grid: grid),
              )
            : null,
        footer: _Footer(
          copy: copy,
          voice: _refusal ?? c.voiceIdleText,
          fact: c.derivedFact?.call(_value),
          // With no status line in the head, the footer speaks each change.
          speakChanges: status == null,
          onCommit: () => _commit(copy),
        ),
      ),
    );
  }
}

/// Kicker, title and selection status, with Clear at the end, holding its place while there is
/// nothing to clear (date-picker.md, Head).
class _Head extends StatelessWidget {
  const _Head({
    required this.kicker,
    required this.title,
    required this.status,
    required this.statusSpoken,
    required this.clearLabel,
    required this.canClear,
    required this.onClear,
  });

  final String? kicker;
  final String? title;
  final String? status;
  final String? statusSpoken;
  final String clearLabel;
  final bool canClear;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final typography = aura.typography;
    final ink = aura.colors.ink;
    final String? kicker = this.kicker, title = this.title, status = this.status;

    final Widget text = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        if (kicker != null)
          AuraPart(
            id: 'kicker',
            child: Text.rich(
              typography.tabularSpan(kicker, typography.tabular(typography.kicker)(color: ink.secondary)),
            ),
          ),
        if (kicker != null && title != null) SizedBox(height: spacing.s1),
        if (title != null)
          AuraPart(
            id: 'title',
            child: Semantics(
              header: true,
              child: Text(title, style: typography.sheetTitle(color: ink.primary)),
            ),
          ),
        if (status != null) ...<Widget>[
          if (kicker != null || title != null) SizedBox(height: spacing.s1),
          AuraPart(
            id: 'selection-status',
            child: Semantics(
              container: true,
              liveRegion: true,
              label: statusSpoken,
              child: ExcludeSemantics(
                child: Text(
                  status,
                  style: typography.bodySmall(color: ink.secondary),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
          ),
        ],
      ],
    );

    // Clear keeps a 48 tap area round a label padded `s1` above and below; lifted so that label
    // box, not the tap area, meets the top of the head, level with its first line.
    final double line =
        MediaQuery.textScalerOf(context).scale(typography.label.fontSize!) * typography.label.height!;
    final double lift = math.max(0, (aura.affordance.standardTapTarget - line - 2 * spacing.s1) / 2);

    return ConstrainedBox(
      constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Expanded(child: text),
          SizedBox(width: spacing.s2),
          // Always in the layout, so the head does not shift when the first day is picked.
          Visibility(
            visible: canClear,
            maintainSize: true,
            maintainAnimation: true,
            maintainState: true,
            child: ExcludeFocus(
              excluding: !canClear,
              child: Transform.translate(
                offset: Offset(0, -lift),
                child: AuraPart(
                  id: 'clear',
                  child: AuraTextButton(
                    label: clearLabel,
                    emphasis: AuraTextButtonEmphasis.ink,
                    onPressed: onClear,
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// The shared footer: the voice line as its status, the fact row as its detail and the commit
/// button as its primary; and the date sheet's own unseen line that speaks each change when the
/// head has no status (date-picker.md, Anatomy: Sheet; Footer; Accessibility).
class _Footer extends StatelessWidget {
  const _Footer({
    required this.copy,
    required this.voice,
    required this.fact,
    required this.speakChanges,
    required this.onCommit,
  });

  final AuraDatePickerCopy copy;
  final String? voice;
  final AuraDatePickerFact? fact;
  final bool speakChanges;
  final VoidCallback onCommit;

  @override
  Widget build(BuildContext context) {
    final AuraDatePickerFact? fact = this.fact;
    final Widget actions = AuraSheetActions(
      status: voice,
      detail: fact == null ? null : _FactRow(fact: fact),
      primary: AuraSheetAction(
        label: copy.footerLabel,
        // The button reads its own label unless the host words the action out loud.
        semanticLabel: copy.footerSemanticLabel,
        onPressed: onCommit,
      ),
    );

    if (!speakChanges) return actions;
    return Stack(
      children: <Widget>[
        actions,
        // Unseen, and out of the layout: only the words matter.
        PositionedDirectional(
          start: 0,
          top: 0,
          width: 1,
          height: 1,
          child: Semantics(
            container: true,
            liveRegion: true,
            label: copy.announcement ?? copy.footerLabel,
            child: const SizedBox.expand(),
          ),
        ),
      ],
    );
  }
}

/// The live fact: the term at the start, wrapping, and the value at the end, in `negative.color`
/// when it is (date-picker.md, Footer: Fact row).
class _FactRow extends StatelessWidget {
  const _FactRow({required this.fact});

  final AuraDatePickerFact fact;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final typography = aura.typography;
    final colors = aura.colors;
    return AuraPart.around(
      id: 'fact-row',
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        crossAxisAlignment: CrossAxisAlignment.baseline,
        textBaseline: TextBaseline.alphabetic,
        children: <Widget>[
          Flexible(
            child: AuraPart(
              id: 'term',
              child: Text(fact.term, style: typography.labelSmall(color: colors.ink.secondary)),
            ),
          ),
          SizedBox(width: aura.spacing.s2),
          AuraPart(
            id: 'value',
            child: Text.rich(
              typography.tabularSpan(
                fact.value,
                typography.tabular(typography.label)(
                  color: fact.isNegative ? colors.negative.color : colors.ink.primary,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
