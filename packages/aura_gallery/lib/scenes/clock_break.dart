import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';
import 'clock_on.dart' show ClockAction, ClockClose, ClockFrame, ClockSpan, ClockTime, clockNone;

/// The clock two minutes after going on break: how long the break has run, the last punch,
/// today's two punches, and the one punch that can come next, with the way back.
final Scene scene = Scene(
  id: 'clock-break',
  name: 'Clock, on break',
  slots: const <SceneSlotInfo>[
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-value'),
    (id: 'heading', component: 'section-header'),
    (id: 'punch', component: 'list-row'),
    (id: 'fab', component: 'fab'),
    (id: 'close', component: 'button'),
  ],
  builder: (BuildContext context) => const ClockFrame(
    body: <Widget>[
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: SceneSlot(
          id: 'status',
          child: AuraBadge(label: 'On break', tone: AuraBadgeTone.warning, dot: true, size: AuraBadgeSize.md),
        ),
      ),
      ClockTime(
        big: SceneSlot(
          id: 'big',
          child: AuraBigValue(value: ClockSpan('1m', '1 minute')),
        ),
        seconds: '16s',
        note: 'Last punch · Break out · 5:40 PM',
      ),
      SceneSlot(
        id: 'heading',
        child: AuraSectionHeader(label: 'Today', level: AuraSectionHeaderLevel.h3),
      ),
      AuraFullBleed(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            SceneSlot(
              id: 'punch',
              child: AuraListRow(title: 'Clock in', right: '2:02 PM', icon: AuraIconName.clock, bareIcon: true),
            ),
            AuraListRow(title: 'Break out', right: '5:40 PM', icon: AuraIconName.hand, bareIcon: true, last: true),
          ],
        ),
      ),
    ],
    actions: <Widget>[
      ClockAction(
        label: 'Break return',
        floating: true,
        button: SceneSlot(
          id: 'fab',
          child: AuraFab.circle(icon: AuraIconName.hand, semanticLabel: 'Break return', onPressed: clockNone),
        ),
      ),
      ClockClose(
        button: SceneSlot(
          id: 'close',
          child: AuraButton.iconOnly(icon: AuraIconName.close, semanticsLabel: 'Close', onPressed: clockNone),
        ),
      ),
    ],
  ),
);
