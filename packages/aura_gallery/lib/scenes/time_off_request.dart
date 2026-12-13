import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import 'time_off_balances.dart' show TimeOffAsked, TimeOffBalancesPage, TimeOffPlaces, TimeOffStart;

/// The Time off feature's request, from its first step to the request sent: a page that has
/// slid up over the Time off screen and asks in five steps down it. The open step's answers
/// stand under its own words, the steps behind it say what was answered, and the foot goes on.
/// The day asked for and the kind of leave are the persona's.
///
/// Shown plain, it answers from end to end: Continue takes each step's answer, how much of a
/// day can be changed, the comment can be skipped, and the last step reads the request back.
/// Submit puts the page down, a toast says the request was sent, and the screen under it brings
/// its request history into view with the new request in it, waiting. Start there raises the
/// page again at its first step.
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
  // On a navigator of its own, so the toast that ends it shows inside the phone.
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

/// The scene, holding where the request stands.
class _Chosen extends StatefulWidget {
  const _Chosen();

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  bool _open = true;
  TimeOffStep _step = TimeOffStep.dates;
  String _duration = 'full';
  bool _skipped = false;
  final TextEditingController _comment = TextEditingController();

  /// The request as it was sent, once it is in the history; [_told] once the toast has said so.
  TimeOffAsked? _sent;
  bool _told = true;
  final TimeOffPlaces _places = TimeOffPlaces();

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  void _on({bool skipped = false}) => setState(() {
    if (_step == TimeOffStep.comment) _skipped = skipped;
    _step = TimeOffStep.values[_step.index + 1];
  });

  void _submit() => setState(() {
    _open = false;
    // A whole day counts for the shift's hours and half a day for half of them. Hours are not
    // asked for here, so the history says only that it was hours.
    _sent = (
      part: _durations.firstWhere((AuraSelectionOption<String> o) => o.value == _duration).label,
      hours: switch (_duration) {
        'full' => Persona.awayHours,
        'half' => Persona.awayHours ~/ 2,
        _ => null,
      },
    );
    _told = false;
  });

  void _start() => setState(() {
    _open = true;
    _step = TimeOffStep.dates;
    _duration = 'full';
    _skipped = false;
    _comment.clear();
  });

  /// The page has gone. After a request was sent, say so and show it in the history.
  void _gone() {
    if (_told) return;
    _told = true;
    showRequestSent(context);
    final AuraMotion motion = context.aura.motion;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    _places.showHistory(duration: still ? Duration.zero : motion.durSlow, curve: motion.decelerate);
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
        places: _places,
        request: SceneSlot(id: 'start', child: TimeOffStart(onPressed: _start)),
      ),
      RaisedInPlace.page(
        shown: _open,
        onGone: _gone,
        child: TimeOffRequestPage(
          step: _step,
          duration: _duration,
          skipped: _skipped,
          comment: _comment,
          onDuration: (String duration) => setState(() => _duration = duration),
          onContinue: _on,
          onSkip: () => _on(skipped: true),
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

void _chose(String? _) {}

void _typed(String _) {}

/// The request's page by itself, so that what opens it for real can show the same one
/// ([slotted] false: it then stands in no scene's places). By itself it is a picture: the first
/// step is open, and nothing answers.
class TimeOffRequestPage extends StatelessWidget {
  const TimeOffRequestPage({
    super.key,
    this.slotted = true,
    this.step = TimeOffStep.dates,
    this.duration = 'full',
    this.skipped = false,
    this.comment,
    this.onDuration,
    this.onContinue,
    this.onSkip,
    this.onSubmit,
    this.onClose,
  });

  final bool slotted;

  /// The open step. Those before it are answered.
  final TimeOffStep step;

  /// How much of each day: `full`, `half` or `hours`.
  final String duration;

  /// The comment was skipped, not given.
  final bool skipped;

  /// Holds the comment as it is typed.
  final TextEditingController? comment;

  final ValueChanged<String>? onDuration;

  /// The foot's button on every step but the last.
  final VoidCallback? onContinue;

  /// The comment's other way on.
  final VoidCallback? onSkip;

  /// The foot's button on the last step.
  final VoidCallback? onSubmit;

  final VoidCallback? onClose;

  String get _durationLabel => _durations.firstWhere((AuraSelectionOption<String> o) => o.value == duration).label;

  /// What a step behind the open one says it was answered with.
  String _answer(TimeOffStep answered) => switch (answered) {
    TimeOffStep.dates => Persona.dated(Persona.away),
    TimeOffStep.kind => Persona.awayKind,
    TimeOffStep.duration => _durationLabel,
    TimeOffStep.comment => skipped || (comment?.text.trim().isEmpty ?? true) ? 'Skipped' : 'Added',
    TimeOffStep.confirm => '',
  };

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final VoidCallback go = onContinue ?? _none;
    // The open step's answers stand under its own words (decision `request-step-form`).
    final Widget open = switch (step) {
      TimeOffStep.dates => _Dates(slotted: slotted),
      TimeOffStep.kind => const AuraField(
        label: 'Request type',
        requiredLabel: 'Required',
        child: AuraSelectField<String>(
          placeholder: 'Choose a kind',
          selectedOption: AuraSelectOption<String>(value: 'kind', label: Persona.awayKind),
          onPressed: _none,
        ),
      ),
      TimeOffStep.duration => AuraField(
        label: 'Duration',
        requiredLabel: 'Required',
        fixedHeight: false,
        child: AuraChoiceGroup<String>(
          options: _durations,
          value: duration,
          onChanged: onDuration == null ? _chose : (String? chosen) => chosen == null ? null : onDuration!(chosen),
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
      TimeOffStep.confirm => _Summary(duration: _durationLabel),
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

/// The first step's answers: the first day away and the last, which are one day here.
class _Dates extends StatelessWidget {
  const _Dates({required this.slotted});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraSelectField<String> day = AuraSelectField<String>(
      placeholder: 'Choose a date',
      selectedOption: AuraSelectOption<String>(value: 'day', label: Persona.day(Persona.away)),
      onPressed: _none,
    );
    final Widget from = AuraField(
      label: 'Start date',
      requiredLabel: 'Required',
      helpText: 'Balances use the start date.',
      child: day,
    );
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        // One field is `grouped` from the next: a field has no air of its own under its message.
        Padding(
          padding: EdgeInsetsDirectional.only(bottom: context.aura.spacing.grouped),
          child: slotted ? SceneSlot(id: 'from', child: from) : from,
        ),
        AuraField(label: 'End date', requiredLabel: 'Required', child: day),
      ],
    );
  }
}

/// The request read back: one fact a row.
class _Summary extends StatelessWidget {
  const _Summary({required this.duration});

  final String duration;

  @override
  Widget build(BuildContext context) => AuraCard(
    semanticLabel: 'Your request',
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        AuraDefinitionRow(term: 'Start date', value: Persona.dated(Persona.away), contained: true),
        AuraDefinitionRow(term: 'End date', value: Persona.dated(Persona.away), contained: true),
        const AuraDefinitionRow(term: 'Request type', value: Persona.awayKind, contained: true),
        AuraDefinitionRow(term: 'Duration', value: duration, contained: true, last: true),
      ],
    ),
  );
}
