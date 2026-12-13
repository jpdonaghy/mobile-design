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
  builder: (BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      // The week's page, as a picture: its places belong to the `schedule` scene.
      const SchedulePage(slotted: false),
      const Scrim(AuraSheet.scrimOf),
      AuraSheet(
        head: const SceneSlot(
          id: 'head',
          child: AuraSheetHeader(
            title: 'Fri, Dec 11',
            subtitle: 'Work shift',
            badgeLabel: 'Scheduled',
            closeSemanticLabel: 'Close',
            onClose: _none,
          ),
        ),
        // A sheet's body runs edge to edge, so the card keeps the screen's own gutters.
        body: <Widget>[
          Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: context.aura.spacing.padScreen),
            child: const SceneSlot(id: 'shift', child: _Shift()),
          ),
        ],
      ),
    ],
  ),
);

void _none() {}

/// The shift: what it is, its hours, and its three times as steps.
class _Shift extends StatelessWidget {
  const _Shift();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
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
          const SceneSlot(
            id: 'times',
            child: AuraStepIndicator(
              layout: AuraStepLayout.list,
              semanticLabel: 'Shift times',
              announce: false,
              currentIndex: 1,
              steps: <AuraStep>[
                AuraStep(label: 'In', status: '09:00'),
                AuraStep(label: 'Now', status: '09:02'),
                AuraStep(label: 'Out', status: '16:00'),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
