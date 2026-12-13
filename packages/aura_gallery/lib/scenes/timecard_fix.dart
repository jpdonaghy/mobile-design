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
/// attention, and the time to give it stands under that step, with a note after the card on
/// what changes. At the foot, save that time, or take the end the shift was scheduled to have.
/// The day and its hours are the persona's.
final Scene scene = Scene(
  id: 'timecard-fix',
  name: 'Timecard, fixing a day',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'worked', component: 'card'),
    (id: 'punches', component: 'step-indicator'),
    (id: 'end', component: 'field'),
    (id: 'time', component: 'time-picker'),
    (id: 'repair', component: 'banner'),
    (id: 'actions', component: 'sheet-actions'),
  ],
  builder: (BuildContext context) => const Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The period's page, as a picture: its places belong to the `timecard-period` scene.
      TimecardPeriodPage(slotted: false),
      Scrim(AuraSheet.scrimOf),
      TimecardFixSheet(),
    ],
  ),
);

void _none() {}

void _timed(AuraTimeOfDay? _) {}

/// The day's sheet by itself, so that what opens it for real can show the same one ([slotted]
/// false: it then stands in no scene's places).
class TimecardFixSheet extends StatelessWidget {
  const TimecardFixSheet({super.key, this.slotted = true});

  final bool slotted;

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
    const Widget repair = AuraBanner.sheetBody(
      title: 'What needs repair',
      message: 'Add your out punch. The in punch stays as it is.',
      tone: AuraBannerTone.warning,
    );
    final Widget worked = _Worked(slotted: slotted, shift: shift);
    Widget gutter(Widget child) => Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.padScreen),
      child: child,
    );
    // Save the time given, or take the scheduled one in a tap.
    final Widget actions = AuraSheetActions(
      primary: const AuraSheetAction(label: 'Save out punch', onPressed: _none),
      secondary: AuraSheetAction(label: 'Use scheduled ${Persona.clock(shift.to)}', onPressed: _none),
    );
    return AuraSheet(
      initialDetent: AuraSheetDetent.full,
      head: slotted ? SceneSlot(id: 'head', child: head) : head,
      // A sheet's body runs edge to edge, so the cards keep the screen's own gutters. The note
      // comes after the shift, so the time to give shows as the sheet opens; its sheet body form
      // brings its own gutters.
      body: <Widget>[
        Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: aura.spacing.s3,
          children: <Widget>[
            gutter(slotted ? SceneSlot(id: 'worked', child: worked) : worked),
            slotted ? const SceneSlot(id: 'repair', child: repair) : repair,
            gutter(const AuraCard(child: ShiftAllocation())),
          ],
        ),
      ],
      footer: slotted ? SceneSlot(id: 'actions', child: actions) : actions,
    );
  }
}

/// The shift as the timecard holds it: what it was, when it began, and its punches as steps. The
/// last of them, out, was never made: it is the step that needs attention, and the time to give
/// it stands under it.
class _Worked extends StatelessWidget {
  const _Worked({required this.slotted, required this.shift});

  final bool slotted;
  final Shift shift;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    const Widget time = AuraTimePicker(use24HourFormat: false, onChanged: _timed);
    // The step names it, so the field's own label is spoken and not drawn.
    final Widget end = AuraField(
      label: 'Out time',
      requiredLabel: 'Required',
      showLabel: false,
      // No message under it: the card's own padding is the room there.
      collapseEmptyFoot: true,
      containerless: true,
      child: slotted ? const SceneSlot(id: 'time', child: time) : time,
    );
    final Widget punches = AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: 'Punches',
      announce: false,
      currentIndex: 3,
      steps: <AuraStep>[
        AuraStep(label: 'In', status: Persona.clock(shift.from)),
        const AuraStep(label: Persona.meal, status: Persona.mealTimes),
        const AuraStep(label: Persona.rest, status: Persona.restTimes),
        AuraStep(
          label: 'Out',
          status: 'Missing',
          error: true,
          body: slotted ? SceneSlot(id: 'end', child: end) : end,
        ),
      ],
    );
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          ShiftSummary(from: shift.from, to: null),
          slotted ? SceneSlot(id: 'punches', child: punches) : punches,
        ],
      ),
    );
  }
}
