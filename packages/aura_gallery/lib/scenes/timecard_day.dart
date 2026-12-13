import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import 'schedule_day.dart' show ShiftAllocation, ShiftSummary;
import 'timecard_period.dart' show TimecardPeriodPage;

/// The Timecard feature, one day opened, to read: the pay period's page with a sheet over it for
/// Wednesday's shift as it was worked. Its hours, and its punches as steps from in to out with
/// the meal and the break, every one of them made; under it, in a card of their own, where the
/// hours were charged. It is the schedule's day, after the day.
final Scene scene = Scene(
  id: 'timecard-day',
  name: 'Timecard, a day',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'worked', component: 'card'),
    (id: 'punches', component: 'step-indicator'),
  ],
  builder: (BuildContext context) => const Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The period's page, as a picture: its places belong to the `timecard-period` scene.
      TimecardPeriodPage(slotted: false),
      Scrim(AuraSheet.scrimOf),
      TimecardDaySheet(),
    ],
  ),
);

/// Wednesday: the last day of the period that was worked from in to out.
final DateTime _day = DateTime(2026, 12, 9);

void _none() {}

/// The day's sheet by itself, so that what opens it for real can show the same one ([slotted]
/// false: it then stands in no scene's places).
class TimecardDaySheet extends StatelessWidget {
  const TimecardDaySheet({super.key, this.slotted = true});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Widget head = AuraSheetHeader(
      title: Persona.title(_day),
      subtitle: 'Work shift',
      badgeLabel: 'Recorded',
      closeSemanticLabel: 'Close',
      onClose: _none,
    );
    final Widget worked = _Worked(slotted: slotted);
    return AuraSheet(
      head: slotted ? SceneSlot(id: 'head', child: head) : head,
      // As tall as the shift and its allocation, so both show.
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
    );
  }
}

/// The shift as it was worked: what it was, its hours, and its punches as steps, all made.
class _Worked extends StatelessWidget {
  const _Worked({required this.slotted});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Shift shift = Persona.shiftOn(_day)!;
    final List<AuraStep> steps = <AuraStep>[
      AuraStep(label: 'In', status: Persona.clock(shift.from)),
      const AuraStep(label: Persona.meal, status: Persona.mealTimes),
      const AuraStep(label: Persona.rest, status: Persona.restTimes),
      AuraStep(label: 'Out', status: Persona.clock(shift.to)),
    ];
    final Widget punches = AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: 'Punches',
      announce: false,
      // One past the last: the day is over, and every punch is made.
      currentIndex: steps.length,
      steps: steps,
    );
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          ShiftSummary(from: shift.from, to: shift.to),
          slotted ? SceneSlot(id: 'punches', child: punches) : punches,
        ],
      ),
    );
  }
}
