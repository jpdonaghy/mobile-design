import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import 'timecard_summary.dart' show TimecardApproval, TimecardSummaryPage, timecardSummaryPeriod;

/// The Timecard feature, a pay period approved: the last period's summary with a sheet over it
/// that asks before it lets the timecard be approved. The period and its total, then five
/// questions in two groups, each with two answers and none given yet. The foot counts the
/// answers and approves. The period and its hours are the persona's.
///
/// Shown plain, it answers from end to end: the questions take their answers and the count
/// follows; approving with one left says which; with all five the sheet goes and the summary's
/// foot says approved. Taking that back there brings the way to approve again, which raises the
/// sheet with nothing answered. Close puts the sheet down and keeps the answers.
final Scene scene = Scene(
  id: 'timecard-approve',
  name: 'Timecard, approving',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'total', component: 'big-number'),
    (id: 'meals-heading', component: 'section-header'),
    (id: 'meal', component: 'binary-choice'),
    (id: 'rest', component: 'binary-choice'),
    (id: 'hours-heading', component: 'section-header'),
    (id: 'recorded', component: 'binary-choice'),
    (id: 'injured', component: 'binary-choice'),
    (id: 'accurate', component: 'binary-choice'),
    (id: 'actions', component: 'sheet-actions'),
    (id: 'approval', component: 'action-row'),
  ],
  live: const <String>['head', 'meal', 'rest', 'recorded', 'injured', 'accurate', 'actions', 'approval'],
  builder: (BuildContext context) => const _Chosen(),
);

/// What approving asks, in the order it asks. Each has two answers, and any of them lets the
/// timecard be approved: the scene shows the asking, and leaves what a No leads to alone.
enum TimecardQuestion {
  meal('Did you take every meal break you were entitled to?'),
  rest('Did you take every rest break you were entitled to?'),
  recorded('Is all the time you worked recorded on this timecard?'),
  injured('Were you injured at work during this pay period?'),
  accurate('Do you agree that this timecard is accurate?', first: 'Agree', second: 'Disagree');

  const TimecardQuestion(this.ask, {this.first = 'Yes', this.second = 'No'});

  final String ask;

  /// The two answers, each one short word.
  final String first, second;
}

/// Where the approval stands: the summary waits for it, the sheet is up and asking, or it is
/// given.
enum _Stage { waiting, asking, approved }

/// The scene, holding where the approval stands and the answers given.
class _Chosen extends StatefulWidget {
  const _Chosen();

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  _Stage _stage = _Stage.asking;
  final Map<TimecardQuestion, bool> _answers = <TimecardQuestion, bool>{};
  bool _missed = false;

  void _answer(TimecardQuestion question, bool? answer) => setState(() {
    if (answer == null) {
      _answers.remove(question);
    } else {
      _answers[question] = answer;
    }
  });

  void _approve() => setState(() {
    if (_answers.length < TimecardQuestion.values.length) {
      _missed = true;
    } else {
      _stage = _Stage.approved;
    }
  });

  void _unapprove() => setState(() {
    _stage = _Stage.waiting;
    _answers.clear();
    _missed = false;
  });

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The summary, as a picture but for its foot: its other places belong to the
      // `timecard-summary` scene.
      TimecardSummaryPage(
        slotted: false,
        foot: SceneSlot(
          id: 'approval',
          child: TimecardApproval(
            approved: _stage == _Stage.approved,
            onApprove: () => setState(() => _stage = _Stage.asking),
            onUnapprove: _unapprove,
          ),
        ),
      ),
      _Raised(
        shown: _stage == _Stage.asking,
        child: TimecardApproveSheet(
          answers: Map<TimecardQuestion, bool>.of(_answers),
          missed: _missed,
          onAnswer: _answer,
          onApprove: _approve,
          onClose: () => setState(() => _stage = _Stage.waiting),
        ),
      ),
    ],
  );
}

/// A sheet drawn in place that comes and goes: its scrim fades and it slides, on the clock and
/// the curve a real sheet takes from its route. Gone, it is not in the tree. Under reduced
/// motion it comes and goes at once.
class _Raised extends StatefulWidget {
  const _Raised({required this.shown, required this.child});

  final bool shown;
  final Widget child;

  @override
  State<_Raised> createState() => _RaisedState();
}

class _RaisedState extends State<_Raised> with SingleTickerProviderStateMixin {
  late final AnimationController _clock = AnimationController(vsync: this, value: widget.shown ? 1 : 0);

  @override
  void didUpdateWidget(_Raised oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.shown == oldWidget.shown) return;
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
      _clock.value = widget.shown ? 1 : 0;
      return;
    }
    _clock.duration = context.aura.motion.durMedium;
    if (widget.shown) {
      _clock.forward();
    } else {
      _clock.reverse();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // The same curve both ways, as a sheet's own slide is.
    final Curve curve = context.aura.motion.decelerate;
    return AnimatedBuilder(
      animation: _clock,
      child: widget.child,
      builder: (BuildContext context, Widget? child) {
        if (_clock.isDismissed) return const SizedBox.shrink();
        final double up = curve.transform(_clock.value);
        return Stack(
          fit: StackFit.expand,
          children: <Widget>[
            Opacity(opacity: up, child: const Scrim(AuraSheet.scrimOf)),
            FractionalTranslation(translation: Offset(0, 1 - up), child: child),
          ],
        );
      },
    );
  }
}

void _none() {}

/// The sheet by itself, so that what opens it for real can show the same one ([slotted] false:
/// it then stands in no scene's places). By itself it is a picture: nothing is answered, and
/// nothing answers.
class TimecardApproveSheet extends StatelessWidget {
  const TimecardApproveSheet({
    super.key,
    this.slotted = true,
    this.answers = const <TimecardQuestion, bool>{},
    this.missed = false,
    this.onAnswer,
    this.onApprove,
    this.onClose,
  });

  final bool slotted;

  /// The answers given so far: true for a question's first answer, false for its second.
  final Map<TimecardQuestion, bool> answers;

  /// Approving was tried with questions left: each of those says so, and so does the count.
  final bool missed;

  /// An answer was given, or taken back (null).
  final void Function(TimecardQuestion question, bool? answer)? onAnswer;

  /// The foot's button. It is always there to press: what is missing is said, not locked.
  final VoidCallback? onApprove;

  final VoidCallback? onClose;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final List<DateTime> period = timecardSummaryPeriod;
    // A question brings its own gutters and its own room for a message. Only the last of a
    // group that another follows draws a line under itself.
    Widget ask(TimecardQuestion question, {bool line = false}) => AuraBinaryChoice<bool>(
      question: question.ask,
      firstOption: AuraBinaryChoiceOption<bool>(value: true, label: question.first),
      secondOption: AuraBinaryChoiceOption<bool>(value: false, label: question.second),
      selectedValue: answers[question],
      onChanged: (bool? answer) => onAnswer?.call(question, answer),
      errorText: missed && !answers.containsKey(question) ? 'Choose an answer' : null,
      divider: line,
    );
    final Widget head = AuraSheetHeader(
      title: 'Approve timecard',
      closeSemanticLabel: 'Close',
      onClose: onClose ?? _none,
    );
    final Widget total = AuraBigNumber(
      kicker: Persona.range(period),
      value: Persona.hours(Persona.worked(period)),
      unit: AuraBigNumberUnit.plain,
      tween: false,
    );
    const Widget mealsHeading = AuraSectionHeader(label: 'Meals and breaks');
    final Widget meal = ask(TimecardQuestion.meal);
    final Widget rest = ask(TimecardQuestion.rest, line: true);
    const Widget hoursHeading = AuraSectionHeader(label: 'Your hours');
    final Widget recorded = ask(TimecardQuestion.recorded);
    final Widget injured = ask(TimecardQuestion.injured);
    final Widget accurate = ask(TimecardQuestion.accurate);
    final int given = answers.length, asked = TimecardQuestion.values.length;
    final Widget actions = AuraSheetActions(
      status: '$given of $asked answered',
      statusTone: missed && given < asked ? AuraSheetStatusTone.negative : AuraSheetStatusTone.neutral,
      primary: AuraSheetAction(label: 'Approve timecard', onPressed: onApprove ?? _none),
    );
    return AuraSheet(
      initialDetent: AuraSheetDetent.full,
      head: slotted ? SceneSlot(id: 'head', child: head) : head,
      // A sheet's body runs edge to edge, so the total keeps the screen's own gutters.
      body: <Widget>[
        Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.padScreen),
          child: slotted ? SceneSlot(id: 'total', child: total) : total,
        ),
        slotted ? const SceneSlot(id: 'meals-heading', child: mealsHeading) : mealsHeading,
        slotted ? SceneSlot(id: 'meal', child: meal) : meal,
        slotted ? SceneSlot(id: 'rest', child: rest) : rest,
        slotted ? const SceneSlot(id: 'hours-heading', child: hoursHeading) : hoursHeading,
        slotted ? SceneSlot(id: 'recorded', child: recorded) : recorded,
        slotted ? SceneSlot(id: 'injured', child: injured) : injured,
        slotted ? SceneSlot(id: 'accurate', child: accurate) : accurate,
      ],
      footer: slotted ? SceneSlot(id: 'actions', child: actions) : actions,
    );
  }
}
