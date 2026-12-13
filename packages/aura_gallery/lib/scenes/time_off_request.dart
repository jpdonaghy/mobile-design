import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import 'time_off_balances.dart' show TimeOffBalancesPage, TimeOffLine, TimeOffPlaces, TimeOffStart;

/// The Time off feature's request, from its first step to the request sent: a page that has
/// slid up over the Time off screen and asks in five steps down it. The open step's answers
/// stand under its own words, the steps behind it say what was answered, and the foot goes on.
///
/// Shown plain, it answers from end to end. A date opens a calendar and takes the day picked
/// there; the kind of leave opens a list of what is left of each; how much of a day is a choice
/// of three; the comment is typed, or skipped; and the last step reads the request back, with
/// the comment's own words on its step.
/// Continue with a date or a kind still owed says so and stays. Submit puts the page down, a
/// toast says the request was sent, and the screen under it brings the new request into view
/// in its request history, waiting. Start there raises the page again, empty.
final Scene scene = Scene(
  id: 'time-off-request',
  name: 'Time off, a request',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'steps', component: 'step-indicator'),
    (id: 'from', component: 'field'),
    (id: 'footer', component: 'page-footer'),
    (id: 'continue', component: 'button'),
    (id: 'start', component: 'action-row'),
  ],
  live: const <String>['page', 'start'],
  // On a navigator of its own, so the calendar, the list and the toast show inside the phone.
  builder: (BuildContext context) => LocalOverlay(page: (BuildContext context) => const _Chosen()),
);

/// The request's steps, in the order it asks them.
enum TimeOffStep {
  dates('Dates', 'When do you need time off?', 'Choose your dates.'),
  kind('Request type', 'What kind of time off?', 'Choose the kind of leave.'),
  duration('Duration', 'How much of each day?', 'Choose how it applies to each day.'),
  comment('Comment', 'Anything your manager should know?', 'Add a note for your manager.'),
  confirm('Confirm', 'Confirm your request', 'Read it through before you submit.');

  const TimeOffStep(this.label, this.ask, this.help);

  /// Its name: what it is called before it opens and once it is answered.
  final String label;

  /// What it asks while it is open, and a line under that.
  final String ask, help;
}

/// How much of each day a request is for.
const List<AuraSelectionOption<String>> _durations = <AuraSelectionOption<String>>[
  AuraSelectionOption<String>(value: 'full', label: 'Full day'),
  AuraSelectionOption<String>(value: 'half', label: 'Half day'),
  AuraSelectionOption<String>(value: 'hours', label: 'Hours'),
];

String _durationLabel(String duration) =>
    _durations.firstWhere((AuraSelectionOption<String> o) => o.value == duration).label;

/// The longest a request runs, in days after its first.
const int _longest = 13;

DateTime _after(DateTime day, int days) => DateTime(day.year, day.month, day.day + days);

/// The days a request from [from] to [to] asks for, as the history lists them: its first day,
/// and after it every weekday and every day with a shift. A whole day counts for the hours of
/// its shift and half a day for half of them; hours are not asked for here, so the history says
/// only that it was hours.
List<TimeOffLine> timeOffLines({
  required DateTime from,
  required DateTime to,
  required String kind,
  required String duration,
}) => <TimeOffLine>[
  for (DateTime day = from; !day.isAfter(to); day = _after(day, 1))
    if (day == from || day.weekday <= DateTime.friday || Persona.shiftOn(day) != null)
      (
        day: day,
        kind: kind,
        part: _durationLabel(duration),
        hours: switch (duration) {
          'full' => Persona.offHours(day),
          'half' => Persona.offHours(day) ~/ 2,
          _ => null,
        },
        approved: false,
      ),
];

/// The scene, holding the request as it is filled in.
class _Chosen extends StatefulWidget {
  const _Chosen();

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  bool _open = true;
  TimeOffStep _step = TimeOffStep.dates;
  DateTime? _from, _to;

  /// The last day was picked by hand. Until then it follows the first.
  bool _ends = false;
  String? _kind;
  String _duration = 'full';
  final TextEditingController _comment = TextEditingController();

  /// Continue was pressed with the open step's answer still owed.
  bool _missed = false;

  /// What has been sent, which the history shows, and the first day of the request sent last;
  /// [_told] once the toast has said so.
  List<TimeOffLine> _sent = const <TimeOffLine>[];
  TimeOffLine? _newest;
  bool _told = true;
  final TimeOffPlaces _places = TimeOffPlaces();

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  void _on({bool skip = false}) {
    final bool owed = switch (_step) {
      TimeOffStep.dates => _from == null,
      TimeOffStep.kind => _kind == null,
      _ => false,
    };
    // The comment gives its keys back as the step closes.
    FocusManager.instance.primaryFocus?.unfocus();
    setState(() {
      _missed = owed;
      if (owed) return;
      if (_step == TimeOffStep.comment && skip) _comment.clear();
      _step = TimeOffStep.values[_step.index + 1];
    });
  }

  void _submit() {
    final DateTime? from = _from;
    final String? kind = _kind;
    if (from == null || kind == null) return;
    final List<TimeOffLine> lines = timeOffLines(from: from, to: _to ?? from, kind: kind, duration: _duration);
    setState(() {
      _open = false;
      _sent = <TimeOffLine>[..._sent, ...lines];
      _newest = lines.first;
      _told = false;
    });
  }

  void _start() => setState(() {
    _open = true;
    _step = TimeOffStep.dates;
    _from = _to = null;
    _ends = false;
    _kind = null;
    _duration = 'full';
    _missed = false;
    _comment.clear();
  });

  /// The page has gone. After a request was sent, say so and show it in the history.
  void _gone() {
    if (_told) return;
    _told = true;
    showRequestSent(context);
    final AuraMotion motion = context.aura.motion;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    _places.showSent(duration: still ? Duration.zero : motion.durSlow, curve: motion.decelerate);
  }

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The Time off screen, as a picture but for the card that starts a request: its other
      // places belong to the `time-off-balances` scene.
      TimeOffBalancesPage(
        slotted: false,
        sent: _sent,
        newest: _newest,
        places: _places,
        request: SceneSlot(id: 'start', child: TimeOffStart(onPressed: _start)),
      ),
      RaisedInPlace.page(
        shown: _open,
        onGone: _gone,
        child: TimeOffRequestPage(
          step: _step,
          from: _from,
          to: _to,
          kind: _kind,
          duration: _duration,
          comment: _comment,
          missed: _missed,
          onFrom: (DateTime day) => setState(() {
            _from = day;
            final DateTime? to = _to;
            if (!_ends || to == null || to.isBefore(day) || to.isAfter(_after(day, _longest))) {
              _to = day;
              _ends = false;
            }
          }),
          onTo: (DateTime day) => setState(() {
            _to = day;
            _ends = true;
          }),
          onKind: (String kind) => setState(() => _kind = kind),
          onDuration: (String duration) => setState(() => _duration = duration),
          onContinue: _on,
          onSkip: () => _on(skip: true),
          onSubmit: _submit,
          onClose: () => setState(() => _open = false),
        ),
      ),
    ],
  );
}

/// Says the request was sent: a toast, which stands over the screen's bar. Whoever sends the
/// request calls it.
void showRequestSent(BuildContext context) =>
    showAuraToast(context, message: 'Request sent', tone: AuraBannerTone.success);

void _none() {}

void _typed(String _) {}

/// The request's page by itself, so that what opens it for real can show the same one
/// ([slotted] false: it then stands in no scene's places). It holds nothing: whoever shows it
/// hands in the request so far and hears of each answer. Its date fields and its list of leave
/// open by themselves, on the overlay above.
class TimeOffRequestPage extends StatelessWidget {
  const TimeOffRequestPage({
    super.key,
    this.slotted = true,
    this.step = TimeOffStep.dates,
    this.from,
    this.to,
    this.kind,
    this.duration = 'full',
    this.comment,
    this.missed = false,
    this.onFrom,
    this.onTo,
    this.onKind,
    this.onDuration,
    this.onContinue,
    this.onSkip,
    this.onSubmit,
    this.onClose,
  });

  final bool slotted;

  /// The open step. Those before it are answered.
  final TimeOffStep step;

  /// The first day asked for and the last; one day when they are the same.
  final DateTime? from, to;

  /// The kind of leave: one of the persona's.
  final String? kind;

  /// How much of each day: `full`, `half` or `hours`.
  final String duration;

  /// Holds the comment as it is typed.
  final TextEditingController? comment;

  /// The open step's answer was asked for and is still owed: its field says so.
  final bool missed;

  final ValueChanged<DateTime>? onFrom, onTo;
  final ValueChanged<String>? onKind;
  final ValueChanged<String>? onDuration;

  /// The foot's button on every step but the last.
  final VoidCallback? onContinue;

  /// The comment's other way on.
  final VoidCallback? onSkip;

  /// The foot's button on the last step.
  final VoidCallback? onSubmit;

  final VoidCallback? onClose;

  String get _note => comment?.text.trim() ?? '';

  /// The days asked for in a line: `Dec 21, 2026`, or `Dec 21 – 23, 2026`.
  String get _days {
    final DateTime? first = from, last = to;
    if (first == null) return '';
    if (last == null || last == first) return Persona.dated(first);
    return '${Persona.range(<DateTime>[first, last])}, ${last.year}';
  }

  /// What a step behind the open one says it was answered with.
  String _answer(TimeOffStep answered) => switch (answered) {
    TimeOffStep.dates => _days,
    TimeOffStep.kind => kind ?? '',
    TimeOffStep.duration => _durationLabel(duration),
    TimeOffStep.comment => _note.isEmpty ? 'Skipped' : _note,
    TimeOffStep.confirm => '',
  };

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final VoidCallback go = onContinue ?? _none;
    final ValueChanged<String>? chose = onDuration;
    // The open step's answers stand under its own words (decision `request-step-form`).
    final Widget open = switch (step) {
      TimeOffStep.dates => _Dates(slotted: slotted, from: from, to: to, missed: missed, onFrom: onFrom, onTo: onTo),
      TimeOffStep.kind => _Kind(kind: kind, missed: missed, onKind: onKind),
      TimeOffStep.duration => AuraField(
        label: 'Duration',
        requiredLabel: 'Required',
        fixedHeight: false,
        child: AuraChoiceGroup<String>(
          options: _durations,
          value: duration,
          onChanged: (String? chosen) => chosen == null ? null : chose?.call(chosen),
          contained: true,
        ),
      ),
      TimeOffStep.comment => AuraField(
        label: 'Comment',
        fixedHeight: false,
        child: AuraTextInput(
          contentType: AuraTextInputContentType.prose,
          controller: comment,
          maxLines: 4,
          onChanged: _typed,
        ),
      ),
      TimeOffStep.confirm => _Summary(from: from, to: to, kind: kind, duration: _durationLabel(duration)),
    };
    final Widget steps = AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: 'Request steps',
      announce: false,
      currentIndex: step.index,
      steps: <AuraStep>[
        for (final TimeOffStep each in TimeOffStep.values)
          if (each.index < step.index)
            AuraStep(label: each.label, status: _answer(each))
          else if (each == step)
            AuraStep(label: each.ask, status: each.help, body: open)
          else
            AuraStep(label: each.label),
      ],
    );
    final Widget next = AuraButton(label: 'Continue', full: true, onPressed: go);
    // What the foot holds: the way on, with a way round the comment, and at the end another
    // request or sending this one.
    final Widget foot = switch (step) {
      TimeOffStep.comment => Row(
        spacing: aura.spacing.s3,
        children: <Widget>[
          AuraButton(label: 'Skip', variant: AuraButtonVariant.ghost, onPressed: onSkip ?? _none),
          Expanded(child: next),
        ],
      ),
      TimeOffStep.confirm => Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          const AuraButton(
            label: 'Add another request',
            variant: AuraButtonVariant.ghost,
            full: true,
            onPressed: _none,
          ),
          AuraButton(label: 'Submit request', full: true, onPressed: onSubmit ?? _none),
        ],
      ),
      _ => slotted ? SceneSlot(id: 'continue', child: next) : next,
    };
    final Widget footer = AuraPageFooter(child: foot);
    final Widget page = AuraFullScreenModal(
      title: 'Request time off',
      subtitle: step.label,
      closeSemanticLabel: 'Close',
      onClose: onClose ?? _none,
      body: <Widget>[slotted ? SceneSlot(id: 'steps', child: steps) : steps],
      footer: slotted ? SceneSlot(id: 'footer', child: footer) : footer,
    );
    return slotted ? SceneSlot(id: 'page', child: page) : page;
  }
}

// ---------------------------------------------------------------------------------------------
// The calendar: six months from this one, written in US English. A request starts tomorrow at
// the soonest.

const Locale _en = Locale('en', 'US');

final List<AuraDatePickerMonth> _months = <AuraDatePickerMonth>[
  for (int i = 0; i < 6; i++)
    AuraDatePickerMonth(
      month: DateTime(Persona.today.year, Persona.today.month + i),
      label: Persona.month(DateTime(Persona.today.year, Persona.today.month + i)),
    ),
];

/// The last day of the calendar's last month.
final DateTime _lastDay = DateTime(Persona.today.year, Persona.today.month + 6, 0);

String _spoken(DateTime day) =>
    AuraDateRangeFormat.fullSpoken(day, day, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

AuraDatePickerCopy _copy(AuraDatePickerMode mode, AuraDatePickerValue value) {
  final DateTime? day = value.start;
  if (day == null) {
    return const AuraDatePickerCopy(
      footerLabel: 'Use date',
      complete: false,
      selectionStatus: 'Choose a day',
      incompleteMessage: 'Choose a day',
    );
  }
  return AuraDatePickerCopy(
    footerLabel: Persona.day(day),
    footerSemanticLabel: 'Use ${Persona.day(day)}',
    complete: true,
    selectionStatus: _spoken(day),
  );
}

/// A field that opens the calendar for one day, between [min] and [max].
Widget _dateField({
  required String label,
  required DateTime? value,
  required ValueChanged<DateTime>? onChanged,
  required DateTime min,
  required DateTime max,
  String? help,
  String? error,
  bool waiting = false,
}) => AuraField(
  label: label,
  requiredLabel: 'Required',
  helpText: help,
  errorText: error,
  dependentPending: waiting,
  child: AuraDatePicker(
    mode: AuraDatePickerMode.single,
    value: value == null ? AuraDatePickerValue.empty : AuraDatePickerValue(start: value),
    onChanged: (AuraDatePickerValue picked) {
      final DateTime? day = picked.start;
      if (day != null) onChanged?.call(day);
    },
    months: _months,
    weekdayLabels: const <String>['S', 'M', 'T', 'W', 'T', 'F', 'S'],
    dayLabel: Persona.day,
    dayAccessibilityLabel: _spoken,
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
    minDate: min,
    maxDate: max,
    displayText: value == null ? null : Persona.day(value),
    placeholderText: 'Choose a date',
    sheetTitle: label,
    today: Persona.today,
  ),
);

/// The first step's answers: the first day away and the last. The last follows the first until
/// it is picked by hand, and waits while there is no first.
class _Dates extends StatelessWidget {
  const _Dates({
    required this.slotted,
    required this.from,
    required this.to,
    required this.missed,
    required this.onFrom,
    required this.onTo,
  });

  final bool slotted;
  final DateTime? from, to;
  final bool missed;
  final ValueChanged<DateTime>? onFrom, onTo;

  @override
  Widget build(BuildContext context) {
    final DateTime? first = from;
    final DateTime soonest = _after(Persona.today, 1);
    final Widget start = _dateField(
      label: 'Start date',
      value: first,
      onChanged: onFrom,
      min: soonest,
      max: _lastDay,
      help: 'Balances use the start date.',
      error: missed && first == null ? 'Choose a start date' : null,
    );
    final DateTime? latest = first == null ? null : _after(first, _longest);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        // One field is `grouped` from the next: a field has no air of its own under its message.
        Padding(
          padding: EdgeInsetsDirectional.only(bottom: context.aura.spacing.grouped),
          child: slotted ? SceneSlot(id: 'from', child: start) : start,
        ),
        _dateField(
          label: 'End date',
          value: to,
          onChanged: onTo,
          min: first ?? soonest,
          max: latest == null || latest.isAfter(_lastDay) ? _lastDay : latest,
          help: first == null ? 'Choose a start date first.' : null,
          waiting: first == null,
        ),
      ],
    );
  }
}

/// The second step's answer: the kind of leave, from a list of what is left of each.
class _Kind extends StatefulWidget {
  const _Kind({required this.kind, required this.missed, required this.onKind});

  final String? kind;
  final bool missed;
  final ValueChanged<String>? onKind;

  @override
  State<_Kind> createState() => _KindState();
}

class _KindState extends State<_Kind> {
  bool _open = false;

  Future<void> _choose() async {
    if (_open) return;
    setState(() => _open = true);
    final String? picked = await showAuraSelect<String>(
      context,
      title: 'Request type',
      barrierLabel: 'Close request types',
      closeSemanticLabel: 'Close',
      options: <AuraSelectOption<String>>[
        for (final Leave leave in Persona.leave)
          AuraSelectOption<String>(
            value: leave.name,
            label: leave.name,
            trailing: '${leave.hours} hours',
            trailingLabel: 'Available',
          ),
      ],
      commitMode: AuraSelectCommitMode.immediate,
      initialValue: widget.kind,
    );
    if (!mounted) return;
    setState(() => _open = false);
    if (picked != null) widget.onKind?.call(picked);
  }

  @override
  Widget build(BuildContext context) {
    final String? kind = widget.kind;
    return AuraField(
      label: 'Request type',
      requiredLabel: 'Required',
      errorText: widget.missed && kind == null ? 'Choose a request type' : null,
      child: AuraSelectField<String>(
        placeholder: 'Choose a type',
        selectedOption: kind == null ? null : AuraSelectOption<String>(value: kind, label: kind),
        expanded: _open,
        onPressed: _choose,
      ),
    );
  }
}

/// The request read back: one fact a row. The comment is on its own step, above.
class _Summary extends StatelessWidget {
  const _Summary({required this.from, required this.to, required this.kind, required this.duration});

  final DateTime? from, to;
  final String? kind;
  final String duration;

  @override
  Widget build(BuildContext context) {
    final DateTime? first = from;
    final DateTime? last = to ?? first;
    return AuraCard(
      semanticLabel: 'Your request',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          AuraDefinitionRow(term: 'Start date', value: first == null ? '' : Persona.dated(first), contained: true),
          AuraDefinitionRow(term: 'End date', value: last == null ? '' : Persona.dated(last), contained: true),
          AuraDefinitionRow(term: 'Request type', value: kind ?? '', contained: true),
          AuraDefinitionRow(term: 'Duration', value: duration, contained: true, last: true),
        ],
      ),
    );
  }
}
