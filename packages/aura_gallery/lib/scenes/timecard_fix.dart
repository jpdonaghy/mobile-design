import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import 'schedule_day.dart' show ShiftAllocation, ShiftSummary;
import 'timecard_period.dart' show TimecardPeriodPage;

/// The Timecard feature, one day put right: the pay period's page with a sheet over it for
/// yesterday, which has an in punch and no out punch. It is the day's own view: the shift, its
/// punches as steps, and where its hours are charged. The out punch is the step that needs
/// attention. At the foot, the end the shift was scheduled to have can be taken as the out time,
/// and the time saved. The day and its hours are the persona's.
///
/// Shown plain, the foot answers: taking the scheduled end fills the out punch in, the shift
/// then says how long it was, and a toast over the foot says the punch is set.
final Scene scene = Scene(
  id: 'timecard-fix',
  name: 'Timecard, fixing a day',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'worked', component: 'card'),
    (id: 'punches', component: 'step-indicator'),
    (id: 'actions', component: 'sheet-actions'),
  ],
  live: const <String>['actions'],
  // On a navigator of its own, so the toast the foot raises shows inside the phone.
  builder: (BuildContext context) => LocalOverlay(page: (BuildContext context) => const _Chosen()),
);

/// The scene, holding the out time its foot has filled in.
class _Chosen extends StatefulWidget {
  const _Chosen();

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  int? _out;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The period's page, as a picture: its places belong to the `timecard-period` scene.
      const TimecardPeriodPage(slotted: false),
      const Scrim(AuraSheet.scrimOf),
      TimecardFixSheet(
        out: _out,
        onOut: (int hour) {
          setState(() => _out = hour);
          showOutPunchSet(context, hour);
        },
      ),
    ],
  );
}

/// Says the out punch was given the scheduled [hour]: a toast, which stands over the sheet's
/// foot. Whoever fills the punch in calls it.
void showOutPunchSet(BuildContext context, int hour) =>
    showAuraToast(context, message: 'Out punch set to ${Persona.clock(hour)}', tone: AuraBannerTone.success);

void _none() {}

/// The day's sheet by itself, so that what opens it for real can show the same one ([slotted]
/// false: it then stands in no scene's places). By itself it is a picture: the out punch is
/// missing, and nothing answers.
class TimecardFixSheet extends StatelessWidget {
  const TimecardFixSheet({super.key, this.slotted = true, this.out, this.onOut});

  final bool slotted;

  /// The hour of the day the out punch has been given, or null while it is missing.
  final int? out;

  /// The foot's second button gives the out punch the hour the shift was scheduled to end at.
  final ValueChanged<int>? onOut;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    // Yesterday's shift: in as recorded, and the end it was scheduled to have.
    final Shift shift = Persona.shiftOn(Persona.missed)!;
    final Widget head = AuraSheetHeader(
      title: Persona.title(Persona.missed),
      subtitle: 'Work shift',
      badgeLabel: 'Missing out punch',
      badgeTone: AuraBadgeTone.warning,
      closeSemanticLabel: 'Close',
      onClose: _none,
    );
    final Widget worked = _Worked(slotted: slotted, shift: shift, out: out);
    final Widget actions = AuraSheetActions(
      primary: const AuraSheetAction(label: 'Save out punch', onPressed: _none),
      // Taken once: with the time filled in there is nothing more for it to do.
      secondary: AuraSheetAction(
        label: 'Use scheduled ${Persona.clock(shift.to)}',
        onPressed: out == null ? () => onOut?.call(shift.to) : null,
      ),
    );
    return AuraSheet(
      head: slotted ? SceneSlot(id: 'head', child: head) : head,
      // As tall as the shift and its allocation, as the day's own sheet is.
      fitContent: true,
      // A sheet's body runs edge to edge, so the cards keep the screen's own gutters.
      body: <Widget>[
        Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.padScreen),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: aura.spacing.s3,
            children: <Widget>[
              slotted ? SceneSlot(id: 'worked', child: worked) : worked,
              const AuraCard(child: ShiftAllocation()),
            ],
          ),
        ),
      ],
      footer: slotted ? SceneSlot(id: 'actions', child: actions) : actions,
    );
  }
}

/// The shift as the timecard holds it: what it was, when it began, and its punches as steps. The
/// last of them, out, was never made: it is the step that needs attention until it is given a
/// time, and the step in hand until that time is saved.
class _Worked extends StatelessWidget {
  const _Worked({required this.slotted, required this.shift, required this.out});

  final bool slotted;
  final Shift shift;
  final int? out;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final int? out = this.out;
    final Widget punches = AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: 'Punches',
      announce: false,
      currentIndex: 3,
      steps: <AuraStep>[
        AuraStep(label: 'In', status: Persona.clock(shift.from)),
        const AuraStep(label: Persona.meal, status: Persona.mealTimes),
        const AuraStep(label: Persona.rest, status: Persona.restTimes),
        AuraStep(label: 'Out', status: out == null ? 'Missing' : Persona.clock(out), error: out == null),
      ],
    );
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          ShiftSummary(from: shift.from, to: out),
          slotted ? SceneSlot(id: 'punches', child: punches) : punches,
        ],
      ),
    );
  }
}
