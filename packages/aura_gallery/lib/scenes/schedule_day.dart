import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';
import '../src/stage.dart';
import 'schedule.dart' show SchedulePage;

/// The Schedule feature, one day opened: the week's page with a sheet over it for Friday's
/// shift, its hours, and when it starts and ends.
final Scene scene = Scene(
  id: 'schedule-day',
  name: 'Schedule, a day',
  slots: const <SceneSlotInfo>[
    (id: 'head', component: 'sheet-header'),
    (id: 'shift', component: 'card'),
    (id: 'times', component: 'step-indicator'),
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
    const Widget head = AuraSheetHeader(
      title: 'Fri, Dec 11',
      subtitle: 'Work shift',
      badgeLabel: 'Scheduled',
      closeSemanticLabel: 'Close',
      onClose: _none,
    );
    final Widget shift = _Shift(slotted: slotted);
    return AuraSheet(
      head: slotted ? const SceneSlot(id: 'head', child: head) : head,
      // A sheet's body runs edge to edge, so the card keeps the screen's own gutters.
      body: <Widget>[
        Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: context.aura.spacing.padScreen),
          child: slotted ? SceneSlot(id: 'shift', child: shift) : shift,
        ),
      ],
    );
  }
}

void _none() {}

/// The shift: what it is, its hours, and its three times as steps.
class _Shift extends StatelessWidget {
  const _Shift({required this.slotted});

  final bool slotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    const Widget times = AuraStepIndicator(
      layout: AuraStepLayout.list,
      semanticLabel: 'Shift times',
      announce: false,
      currentIndex: 1,
      steps: <AuraStep>[
        AuraStep(label: 'In', status: '09:00'),
        AuraStep(label: 'Now', status: '09:02'),
        AuraStep(label: 'Out', status: '16:00'),
      ],
    );
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: aura.spacing.s1,
            children: <Widget>[
              Text('Delivery route', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
              Row(
                children: <Widget>[
                  Expanded(
                    child: Text('09:00 – 16:00', style: aura.typography.body(color: aura.colors.ink.secondary)),
                  ),
                  Text('7:00 hours', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
                ],
              ),
            ],
          ),
          // In, now and out: the shift as three steps, with the one it has reached as current.
          slotted ? const SceneSlot(id: 'times', child: times) : times,
        ],
      ),
    );
  }
}
