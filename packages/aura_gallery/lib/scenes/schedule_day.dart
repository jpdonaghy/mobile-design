import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import '../src/trim_bottom.dart';
import 'schedule.dart' show SchedulePage;

/// The Schedule feature, one day opened: the week's page with a sheet over it for Friday's
/// shift: its hours, and its day as steps from in to out with the meal and the break on the
/// way; under it, in a card of their own, where its hours are charged.
final Scene scene = Scene(
  id: 'schedule-day',
  name: 'Schedule, a day',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'shift', component: 'card'),
    (id: 'times', component: 'step-indicator'),
    (id: 'location', component: 'definition-row'),
  ],
  builder: (BuildContext context) => const Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The week's page, as a picture: its places belong to the `schedule` scene.
      SchedulePage(slotted: false),
      Scrim(AuraSheet.scrimOf),
      ScheduleDaySheet(),
    ],
  ),
);

/// The day's sheet by itself, so that what opens it for real can show the same one ([slotted]
/// false: it then stands in no scene's places).
class ScheduleDaySheet extends StatelessWidget {
  const ScheduleDaySheet({super.key, this.slotted = true});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final Widget head = AuraSheetHeader(
      title: Persona.title(Persona.today),
      subtitle: 'Work shift',
      badgeLabel: 'Scheduled',
      closeSemanticLabel: 'Close',
      onClose: _none,
    );
    final AuraThemeData aura = context.aura;
    final Widget shift = _Shift(slotted: slotted);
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
              slotted ? SceneSlot(id: 'shift', child: shift) : shift,
              AuraCard(child: ShiftAllocation(slotted: slotted)),
            ],
          ),
        ),
      ],
    );
  }
}

void _none() {}

/// What a shift's card leads with: the work, then its times and how long it is. A timecard's
/// day leads with the same; one with no out time says when it began, and has no hours yet.
class ShiftSummary extends StatelessWidget {
  const ShiftSummary({super.key, required this.from, required this.to});

  /// The hours of the day it starts and ends at. No [to]: it was never clocked out of.
  final int from;
  final int? to;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final int? to = this.to;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: aura.spacing.s1,
      children: <Widget>[
        Text(Persona.work, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
        Row(
          children: <Widget>[
            Expanded(
              child: Text(
                to == null ? 'In ${Persona.clock(from)}' : Persona.span(from, to),
                style: aura.typography.body(color: aura.colors.ink.secondary),
              ),
            ),
            if (to == null)
              Text('No hours yet', style: aura.typography.body(color: aura.colors.ink.secondary))
            else
              Text(
                '${Persona.hours(to - from)} hours',
                style: aura.typography.bodyStrong(color: aura.colors.ink.primary),
              ),
          ],
        ),
      ],
    );
  }
}

/// Where a shift's hours are charged: a name and its value to the line, under their title. A
/// timecard's day shows the same ([slotted] false there: the place is this scene's).
class ShiftAllocation extends StatelessWidget {
  const ShiftAllocation({super.key, this.slotted = false});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    const Widget location = AuraDefinitionRow(term: 'Location', value: Persona.location, contained: true);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        Text('Labor allocation', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
        slotted ? const SceneSlot(id: 'location', child: location) : location,
        // The last row keeps room under its words for a line it does not draw. The card's own
        // padding is the room there, so the row gives that much back.
        TrimBottom(
          by: aura.spacing.s3,
          child: const AuraDefinitionRow(
            term: 'Department',
            value: Persona.department,
            contained: true,
            last: true,
          ),
        ),
      ],
    );
  }
}

/// The shift: what it is, its hours, and its day as steps, the meal and the break among them.
class _Shift extends StatelessWidget {
  const _Shift({required this.slotted});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Shift shift = Persona.shiftOn(Persona.today)!;
    final Widget times = AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: 'Shift times',
      announce: false,
      currentIndex: 1,
      steps: <AuraStep>[
        AuraStep(label: 'In', status: Persona.clock(shift.from)),
        const AuraStep(label: 'Now', status: Persona.now),
        const AuraStep(label: Persona.meal, status: Persona.mealTimes),
        const AuraStep(label: Persona.rest, status: Persona.restTimes),
        AuraStep(label: 'Out', status: Persona.clock(shift.to)),
      ],
    );
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          ShiftSummary(from: shift.from, to: shift.to),
          // The day as steps, with the one it has reached as current: in, now, the meal, the
          // break and out.
          slotted ? SceneSlot(id: 'times', child: times) : times,
        ],
      ),
    );
  }
}
