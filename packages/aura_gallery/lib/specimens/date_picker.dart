import 'package:aura/aura.dart';
// The calendar sheet is not in the package's public list; the overlay form draws it in place, as
// its route would hold it at rest.
// ignore: implementation_imports
import 'package:aura/src/components/date_picker/date_picker_calendar.dart';
// ignore: implementation_imports
import 'package:aura/src/components/date_picker/date_picker_sheet.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The date picker on a box that stands for the screen: a field on a page, and the calendar
/// sheet risen over it for a range, one day, several days and a whole year; then the closed
/// fields alone. Every one is live: the sheet commits to its field, and a tap on the field opens
/// it again. `data-state` of `disabled` turns the fields off. In a scene's overlay it is only the
/// calendar sheet, open and resting on its scrim, over the page behind; the closed fields have
/// no sheet, so they draw nothing there.
final Specimen specimen = Specimen(
  id: 'date-picker',
  variants: const <String>['range', 'one-day', 'several-days', 'a-year', 'fields'],
  labels: const <String, String>{'one-day': 'One day'},
  captions: const <String, String>{
    'range': 'Pick the first and last day.',
    'one-day': 'Pick a single day.',
    'several-days': 'Pick days that are apart.',
    'a-year': 'A whole year to scroll through.',
    'fields': 'Closed, it shows what was picked.',
  },
  states: const <SpecimenState>[(id: 'disabled', label: 'Disabled')],
  // Back to front: the field on the page, then the sheet over it.
  parts: const <SpecimenPart>[
    (id: 'row', label: 'Field line'),
    (id: 'text', label: 'Text'),
    (id: 'chevron', label: 'Chevron'),
    (id: 'surface', label: 'Surface'),
    (id: 'head', label: 'Head'),
    (id: 'clear', label: 'Clear'),
    (id: 'weekday-band', label: 'Weekdays'),
    (id: 'month-heading', label: 'Month'),
    (id: 'divider', label: 'Divider'),
    (id: 'range-band', label: 'Band'),
    (id: 'day-cell', label: 'Day'),
    (id: 'shape', label: 'Circle'),
    (id: 'number', label: 'Number'),
    (id: 'footer', label: 'Footer'),
    (id: 'status-line', label: 'Note'),
    (id: 'detail', label: 'Detail'),
    (id: 'fact-row', label: 'Fact'),
    (id: 'primary', label: 'Button'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'row-height',
      label: 'Height',
      part: 'row',
      token: 'affordance.standardTapTarget',
    ),
    const SpecimenMeasure.width(id: 'chevron', label: 'Chevron', part: 'chevron', token: 'spacing.s5'),
    const SpecimenMeasure.gap(
      id: 'chevron-gap',
      label: 'Gap',
      from: 'text',
      to: 'chevron',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.height(id: 'cell-height', label: 'Day', part: 'day-cell'),
    const SpecimenMeasure.width(id: 'circle', label: 'Circle', part: 'shape'),
    const SpecimenMeasure.height(id: 'band-height', label: 'Band', part: 'range-band'),
    const SpecimenMeasure.gap(
      id: 'heading-gap',
      label: 'Gap',
      from: 'month-heading',
      to: 'day-cell',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.inset(
      id: 'side',
      label: 'Side padding',
      part: 'weekday-band',
      within: 'surface',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-top',
      label: 'Footer padding',
      part: 'status-line',
      within: 'footer',
      edge: MeasureEdge.top,
      token: 'spacing.s5',
    ),
    const SpecimenMeasure.gap(
      id: 'fact-gap',
      label: 'Gap',
      from: 'status-line',
      to: 'detail',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'button-gap',
      label: 'Gap',
      from: 'detail',
      to: 'primary',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.height(
      id: 'button-height',
      label: 'Button',
      part: 'primary',
      token: 'spacing.controlH',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => args.slot == Scene.overlay
      ? _Resting(key: ValueKey<String>(args.variant), variant: args.variant)
      : _Scene(
          key: ValueKey<String>('${args.variant}/${args.state}'),
          variant: args.variant,
          state: args.state,
        ),
);

// ---------------------------------------------------------------------------------------------
// The host: a time-off form, written in US English. Every date is fixed, today included.

const Locale _en = Locale('en', 'US');

/// The day the specimen calls today.
final DateTime _today = DateTime(2026, 10, 1);

const List<String> _monthNames = <String>[
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const List<String> _sundayFirst = <String>['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const List<String> _mondayFirst = <String>['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/// [count] months from [year] and [month], with their headings.
List<AuraDatePickerMonth> _months(int year, int month, int count) => <AuraDatePickerMonth>[
  for (int i = 0; i < count; i++)
    AuraDatePickerMonth(
      month: DateTime(year, month + i),
      label: '${_monthNames[DateTime(year, month + i).month - 1]} ${DateTime(year, month + i).year}',
    ),
];

String _short(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _full(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

String _span(DateTime a, DateTime b, {bool year = false}) =>
    AuraDateRangeFormat.compactVisible(a, b, locale: _en, includeYearWithinSameYear: year);

String _days(int n) => n == 1 ? '1 day' : '$n days';

AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue v) {
  final DateTime? start = v.start, end = v.end;
  switch (mode) {
    case AuraDatePickerMode.range:
      if (start == null) {
        return const AuraDatePickerCopy(
          footerLabel: 'Use dates',
          complete: false,
          selectionStatus: 'Choose a start date',
          incompleteMessage: 'Choose a start date',
        );
      }
      if (end == null) {
        return AuraDatePickerCopy(
          footerLabel: '${_short(start)} –',
          complete: false,
          selectionStatus: 'Choose an end date',
          incompleteMessage: 'Choose an end date',
        );
      }
      final String range = _span(start, end);
      return AuraDatePickerCopy(
        footerLabel: range,
        footerSemanticLabel: 'Use $range',
        complete: true,
        selectionStatus: range,
      );
    case AuraDatePickerMode.single:
      if (start == null) {
        return const AuraDatePickerCopy(
          footerLabel: 'Use date',
          complete: false,
          selectionStatus: 'Choose a day',
          incompleteMessage: 'Choose a day',
        );
      }
      return AuraDatePickerCopy(
        footerLabel: _short(start),
        footerSemanticLabel: 'Use ${_short(start)}',
        complete: true,
        selectionStatus: _full(start),
      );
    case AuraDatePickerMode.multi:
      final int n = v.days.length;
      return AuraDatePickerCopy(
        footerLabel: n == 0 ? 'Use dates' : _days(n),
        footerSemanticLabel: n == 0 ? null : 'Use ${_days(n)}',
        complete: n > 0,
        incompleteMessage: 'Pick at least one day',
        announcement: n == 0 ? 'No days picked' : '${_days(n)} picked',
      );
  }
}

/// Weekdays from [a] to [b], both counted.
int _workdays(DateTime a, DateTime b) {
  int n = 0;
  for (DateTime d = a; !d.isAfter(b); d = AuraDateSelectionPolicy.shiftCalendarDate(d, 1)) {
    if (d.weekday <= DateTime.friday) n++;
  }
  return n;
}

/// Days of leave left before this request.
const int _balance = 4;

AuraDatePickerFact? _balanceAfter(AuraDatePickerValue v) {
  final DateTime? start = v.start;
  if (start == null) return null;
  final int left = _balance - _workdays(start, v.end ?? start);
  return AuraDatePickerFact(
    term: 'Balance after',
    // A true minus sign, as money and counts are written.
    value: left < 0 ? '−${_days(-left)}' : _days(left),
    isNegative: left < 0,
  );
}

/// One field's question and rules.
class _Setup {
  const _Setup({
    required this.label,
    required this.mode,
    required this.months,
    this.weekdays = _sundayFirst,
    this.firstDayOfWeek = DateTime.sunday,
    this.minDate,
    this.maxDate,
    this.blackouts = const <AuraDatePickerBlackout>[],
    this.placeholder,
    this.help,
    this.kicker,
    this.title,
    this.voice,
    this.fact,
  });

  final String label;
  final AuraDatePickerMode mode;
  final List<AuraDatePickerMonth> months;
  final List<String> weekdays;
  final int firstDayOfWeek;
  final DateTime? minDate;
  final DateTime? maxDate;
  final List<AuraDatePickerBlackout> blackouts;
  final String? placeholder;
  final String? help;
  final String? kicker;
  final String? title;
  final String? voice;
  final AuraDatePickerFactBuilder? fact;

  String? display(AuraDatePickerValue v) {
    final DateTime? start = v.start, end = v.end;
    return switch (mode) {
      AuraDatePickerMode.range when start != null => _span(start, end ?? start, year: true),
      AuraDatePickerMode.single when start != null => _span(start, start, year: true),
      AuraDatePickerMode.multi when v.days.isNotEmpty => _days(v.days.length),
      _ => null,
    };
  }

  Widget field({
    required AuraDatePickerValue value,
    required ValueChanged<AuraDatePickerValue> onChanged,
    bool enabled = true,
    bool waiting = false,
  }) => AuraField(
    label: label,
    helpText: waiting ? 'Choose your dates first' : help,
    enabled: enabled,
    dependentPending: waiting,
    child: AuraDatePicker(
      mode: mode,
      value: value,
      onChanged: onChanged,
      months: months,
      weekdayLabels: weekdays,
      firstDayOfWeek: firstDayOfWeek,
      dayLabel: _short,
      dayAccessibilityLabel: _full,
      copyBuilder: _copy,
      clearLabel: 'Clear',
      rangeCrossesBlackoutPrefix: 'Your dates cross',
      unavailableSemanticLabel: 'Unavailable',
      blackoutSemanticLabel: 'Blocked',
      selectedSemanticLabel: 'Selected',
      rangeStartSemanticLabel: 'Start date',
      rangeEndSemanticLabel: 'End date',
      rangeSpanSemanticLabel: 'In range',
      todaySemanticLabel: 'Today',
      minDate: minDate,
      maxDate: maxDate,
      blackouts: blackouts,
      displayText: display(value),
      placeholderText: placeholder,
      sheetKicker: kicker,
      sheetTitle: title,
      voiceIdleText: voice,
      derivedFact: fact,
      today: _today,
      enabled: enabled,
    ),
  );

  /// What the sheet is told, as the field would tell it.
  DatePickerConfig get config => DatePickerConfig(
    mode: mode,
    months: months,
    weekdayLabels: weekdays,
    dayLabel: _short,
    dayAccessibilityLabel: _full,
    copyBuilder: _copy,
    clearLabel: 'Clear',
    rangeCrossesBlackoutPrefix: 'Your dates cross',
    words: const DatePickerDayWords(
      unavailable: 'Unavailable',
      blackout: 'Blocked',
      selected: 'Selected',
      rangeStart: 'Start date',
      rangeEnd: 'End date',
      rangeSpan: 'In range',
      today: 'Today',
    ),
    firstDayOfWeek: firstDayOfWeek,
    minDate: minDate,
    maxDate: maxDate,
    blackouts: blackouts,
    sheetTitle: title,
    sheetKicker: kicker,
    voiceIdleText: voice,
    derivedFact: fact,
    today: _today,
  );

  Future<AuraDatePickerValue?> open(BuildContext context, AuraDatePickerValue value) =>
      showAuraDatePickerSheet(
        context,
        mode: mode,
        initialValue: value,
        months: months,
        weekdayLabels: weekdays,
        firstDayOfWeek: firstDayOfWeek,
        dayLabel: _short,
        dayAccessibilityLabel: _full,
        copyBuilder: _copy,
        clearLabel: 'Clear',
        rangeCrossesBlackoutPrefix: 'Your dates cross',
        unavailableSemanticLabel: 'Unavailable',
        blackoutSemanticLabel: 'Blocked',
        selectedSemanticLabel: 'Selected',
        rangeStartSemanticLabel: 'Start date',
        rangeEndSemanticLabel: 'End date',
        rangeSpanSemanticLabel: 'In range',
        todaySemanticLabel: 'Today',
        minDate: minDate,
        maxDate: maxDate,
        blackouts: blackouts,
        sheetKicker: kicker,
        sheetTitle: title,
        voiceIdleText: voice,
        barrierLabel: placeholder,
        derivedFact: fact,
        today: _today,
      );
}

final _Setup _timeOff = _Setup(
  label: 'Dates',
  mode: AuraDatePickerMode.range,
  months: _months(2026, 10, 3),
  minDate: DateTime(2026, 10, 8),
  maxDate: DateTime(2026, 11, 30),
  blackouts: <AuraDatePickerBlackout>[
    for (int day = 26; day <= 30; day++)
      AuraDatePickerBlackout(date: DateTime(2026, 10, day), label: 'Blackout · Inventory week'),
  ],
  placeholder: 'Choose dates',
  help: 'Requires 7 days notice',
  kicker: 'Time off',
  title: 'Choose dates',
  voice: 'Requires 7 days notice. Open through Nov 30.',
  fact: _balanceAfter,
);

final _Setup _backAtWork = _Setup(
  label: 'Back at work',
  mode: AuraDatePickerMode.single,
  months: _months(2026, 10, 2),
  minDate: _today,
  maxDate: DateTime(2026, 11, 30),
  placeholder: 'Choose a day',
  title: 'Back at work',
);

final _Setup _courseDays = _Setup(
  label: 'Course days',
  mode: AuraDatePickerMode.multi,
  months: _months(2026, 10, 2),
  weekdays: _mondayFirst,
  firstDayOfWeek: DateTime.monday,
  minDate: DateTime(2026, 10, 5),
  placeholder: 'Choose days',
  kicker: 'Training',
  title: 'Course days',
  voice: 'Pick each day you will attend.',
);

final _Setup _nextReview = _Setup(
  label: 'Next review',
  mode: AuraDatePickerMode.single,
  months: _months(2026, 10, 12),
  minDate: _today,
  placeholder: 'Choose a day',
  title: 'Next review',
);

// ---------------------------------------------------------------------------------------------
// The scene: a page in a box with its own navigator, so the sheet rises inside it.

class _Scene extends StatelessWidget {
  const _Scene({super.key, required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  Widget build(BuildContext context) => PhoneScreen(
    paper: false,
    child: LocalOverlay(
      page: (BuildContext context) => _Form(variant: variant, enabled: state != 'disabled'),
    ),
  );
}

/// The page: the variant's field, or all three when the fields stand alone, and the sheet
/// opened over it as the view appears.
class _Form extends StatefulWidget {
  const _Form({required this.variant, required this.enabled});

  final String variant;
  final bool enabled;

  @override
  State<_Form> createState() => _FormState();
}

class _FormState extends State<_Form> {
  late final Map<_Setup, AuraDatePickerValue> _values = <_Setup, AuraDatePickerValue>{
    _timeOff: AuraDatePickerValue(start: DateTime(2026, 10, 12), end: DateTime(2026, 10, 16)),
    _backAtWork: widget.variant == 'one-day'
        ? AuraDatePickerValue(start: DateTime(2026, 10, 22))
        : AuraDatePickerValue.empty,
    _courseDays: AuraDatePickerValue(
      days: <DateTime>{
        DateTime(2026, 10, 6),
        DateTime(2026, 10, 7),
        DateTime(2026, 10, 13),
        DateTime(2026, 10, 20),
      },
    ),
    _nextReview: AuraDatePickerValue.empty,
  };

  _Setup? get _opens => switch (widget.variant) {
    'range' => _timeOff,
    'one-day' => _backAtWork,
    'several-days' => _courseDays,
    'a-year' => _nextReview,
    _ => null,
  };

  @override
  void initState() {
    super.initState();
    final _Setup? setup = _opens;
    // A field that is off cannot open its sheet, so none rises over it.
    if (setup == null || !widget.enabled) return;
    // The sheet rises as the view opens, from its field's value, and commits back to it.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) async {
      if (!mounted) return;
      final AuraDatePickerValue? chosen = await setup.open(context, _values[setup]!);
      if (chosen != null && mounted) setState(() => _values[setup] = chosen);
    });
  }

  Widget _field(_Setup setup, {bool waiting = false}) => setup.field(
    value: _values[setup]!,
    onChanged: (AuraDatePickerValue v) => setState(() => _values[setup] = v),
    enabled: widget.enabled,
    waiting: waiting,
  );

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final _Setup? setup = _opens;
    return ColoredBox(
      color: aura.colors.surfaces.paper,
      child: ListView(
        padding: EdgeInsetsDirectional.fromSTEB(
          spacing.padScreen,
          spacing.sectioned,
          spacing.padScreen,
          spacing.s3,
        ),
        children: <Widget>[
          if (setup != null)
            _field(setup)
          else ...<Widget>[
            _field(_timeOff),
            SizedBox(height: spacing.grouped),
            _field(_backAtWork),
            SizedBox(height: spacing.grouped),
            _field(_courseDays, waiting: true),
          ],
        ],
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------------
// In a scene's overlay: the calendar sheet at rest on its scrim, over the page behind.

/// The sheet the variant opens, with the field's starting value, and the scrim its route draws.
/// Taps still pick; the footer button keeps the choice and leaves the sheet where it is.
class _Resting extends StatefulWidget {
  const _Resting({super.key, required this.variant});

  final String variant;

  @override
  State<_Resting> createState() => _RestingState();
}

class _RestingState extends State<_Resting> {
  late final _Setup? _setup = switch (widget.variant) {
    'range' => _timeOff,
    'one-day' => _backAtWork,
    'several-days' => _courseDays,
    'a-year' => _nextReview,
    _ => null,
  };

  late AuraDatePickerValue _value = switch (widget.variant) {
    'range' => AuraDatePickerValue(start: DateTime(2026, 10, 12), end: DateTime(2026, 10, 16)),
    'one-day' => AuraDatePickerValue(start: DateTime(2026, 10, 22)),
    'several-days' => AuraDatePickerValue(
      days: <DateTime>{
        DateTime(2026, 10, 6),
        DateTime(2026, 10, 7),
        DateTime(2026, 10, 13),
        DateTime(2026, 10, 20),
      },
    ),
    _ => AuraDatePickerValue.empty,
  };

  @override
  Widget build(BuildContext context) {
    final _Setup? setup = _setup;
    if (setup == null) return const SizedBox.shrink();
    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        const Scrim(AuraSheet.scrimOf),
        DatePickerSheet(
          config: setup.config,
          initialValue: _value,
          onCommit: (AuraDatePickerValue v) => setState(() => _value = v),
        ),
      ],
    );
  }
}
