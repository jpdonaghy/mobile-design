import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';
import '../src/stage.dart';
import 'timecard_period.dart' show TimecardPeriodPage;

/// The Timecard feature, one day put right: the pay period's page with a sheet over it for
/// yesterday, which has an in time and no out time. The sheet shows what was recorded, says
/// what needs repair, and asks for the out time, with the scheduled end offered. The day and
/// its hours are the persona's.
final Scene scene = Scene(
  id: 'timecard-fix',
  name: 'Timecard, fixing a day',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'recorded', component: 'section-header'),
    (id: 'out', component: 'definition-row'),
    (id: 'repair', component: 'banner'),
    (id: 'end', component: 'field'),
    (id: 'time', component: 'time-picker'),
    (id: 'comment', component: 'text-input'),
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

/// The day's sheet by itself, so that what opens it for real can show the same one ([slotted]
/// false: it then stands in no scene's places).
class TimecardFixSheet extends StatelessWidget {
  const TimecardFixSheet({super.key, this.slotted = true});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final Widget head = AuraSheetHeader(
      title: Persona.title(Persona.missed),
      subtitle: 'Complete this workday',
      badgeLabel: 'Needs attention',
      badgeTone: AuraBadgeTone.warning,
      closeSemanticLabel: 'Close',
      onClose: _none,
    );
    const Widget actions = AuraSheetActions(
      primary: AuraSheetAction(label: 'Submit correction', onPressed: _none),
    );
    return AuraSheet(
      initialDetent: AuraSheetDetent.full,
      head: slotted ? SceneSlot(id: 'head', child: head) : head,
      body: <Widget>[_Day(slotted: slotted)],
      footer: slotted ? const SceneSlot(id: 'actions', child: actions) : actions,
    );
  }
}

void _none() {}

void _timed(AuraTimeOfDay? _) {}

/// What was recorded, what needs repair, and the correction.
class _Day extends StatelessWidget {
  const _Day({required this.slotted});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    // A sheet's body runs edge to edge: what has no gutter of its own keeps the screen's.
    Widget gutter(Widget child) => Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.padScreen),
      child: child,
    );
    const Widget recorded = AuraSectionHeader(label: 'Recorded', first: true);
    const Widget out = AuraDefinitionRow(term: 'Out', value: 'Missing', last: true);
    const Widget repair = AuraBanner.sheetBody(
      title: 'What needs repair',
      message: 'Add the out time. The in time stays as is.',
      tone: AuraBannerTone.warning,
    );
    // Yesterday's shift: in as recorded, and the end it was scheduled to have.
    final Shift shift = Persona.shiftOn(Persona.missed)!;
    final Widget time = AuraTimePicker(
      use24HourFormat: false,
      onChanged: _timed,
      suggestions: <AuraTimeSuggestion>[
        AuraTimeSuggestion(
          source: 'Scheduled',
          label: Persona.clock(shift.to),
          time: AuraTimeOfDay(hour: shift.to, minute: 0),
        ),
      ],
    );
    final Widget end = AuraField(
      label: 'End work',
      requiredLabel: 'Required',
      containerless: true,
      child: time,
    );
    const Widget comment = AuraTextInput(
      contentType: AuraTextInputContentType.prose,
      placeholder: 'Why the out time was missed',
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        // A section header keeps the screen's gutter itself. This one opens the sheet's body.
        if (slotted) const SceneSlot(id: 'recorded', child: recorded) else recorded,
        AuraDefinitionRow(
          term: 'In',
          value: Persona.clock(shift.from),
          format: AuraDefinitionRowFormat.amount,
          valueDirection: AuraDefinitionRowDirection.isolated,
        ),
        if (slotted) const SceneSlot(id: 'out', child: out) else out,
        SizedBox(height: aura.spacing.s4),
        // The sheet body banner draws no gutter of its own here, so it is given the screen's.
        // The banner's sheet body form brings its own gutters.
        slotted ? const SceneSlot(id: 'repair', child: repair) : repair,
        const AuraSectionHeader(label: 'Your correction'),
        gutter(
          slotted
              ? SceneSlot(
                  id: 'end',
                  child: AuraField(
                    label: 'End work',
                    requiredLabel: 'Required',
                    containerless: true,
                    child: SceneSlot(id: 'time', child: time),
                  ),
                )
              : end,
        ),
        gutter(
          AuraField(
            label: 'Comment',
            child: slotted ? const SceneSlot(id: 'comment', child: comment) : comment,
          ),
        ),
      ],
    );
  }
}
