import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';
import 'clock_on.dart' show ClockClose, ClockFrame, ClockTime, clockNone;

/// The clock before the shift starts: off the clock, no time yet, no punches today, and a slide
/// to clock in at its foot, with the way back.
final Scene scene = Scene(
  id: 'clock-off',
  name: 'Clock, off the clock',
  slots: const <SceneSlotInfo>[
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-value'),
    (id: 'heading', component: 'section-header'),
    (id: 'today', component: 'list'),
    (id: 'slide', component: 'slide-confirm'),
    (id: 'close', component: 'button'),
  ],
  builder: (BuildContext context) => const ClockFrame(
    body: <Widget>[
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: SceneSlot(
          id: 'status',
          child: AuraBadge(label: 'Off the clock', tone: AuraBadgeTone.neutral, dot: true, size: AuraBadgeSize.md),
        ),
      ),
      ClockTime(
        big: SceneSlot(
          id: 'big',
          child: AuraBigValue(
            value: AuraSemanticValue(
              visibleText: '—',
              spokenText: 'No time yet',
              direction: AuraSemanticValueDirection.isolated,
              kind: AuraSemanticValueKind.absence,
              isolatedTextDirection: TextDirection.ltr,
            ),
          ),
        ),
        note: 'Start your shift when you are ready.',
      ),
      SceneSlot(
        id: 'heading',
        child: AuraSectionHeader(label: 'Today', level: AuraSectionHeaderLevel.h3),
      ),
      AuraFullBleed(
        child: SceneSlot(
          id: 'today',
          child: AuraList(groups: <AuraListGroup>[], emptyLabel: 'No punches yet'),
        ),
      ),
    ],
    actions: <Widget>[
      _Slide(),
      ClockClose(
        button: SceneSlot(
          id: 'close',
          child: AuraButton.iconOnly(icon: AuraIconName.close, semanticsLabel: 'Close', onPressed: clockNone),
        ),
      ),
    ],
  ),
);

void _confirm(int _) {}

/// The slide to clock in, across the page between its gutters, with the time it will record.
class _Slide extends StatelessWidget {
  const _Slide();

  @override
  Widget build(BuildContext context) {
    final double hit = AuraFab.hitInsetOf(context);
    // The foot stands at the end edge and sizes itself: the slide takes the page's width less
    // its gutters, and the tap padding its round neighbours have, so its end lines up with theirs.
    return Padding(
      padding: EdgeInsets.all(hit),
      child: SizedBox(
        width: MediaQuery.sizeOf(context).width - 2 * context.aura.spacing.padScreen,
        child: const SceneSlot(
          id: 'slide',
          child: AuraSlideConfirm<int>(
            model: AuraSlideConfirmModel<int>(
              value: 1,
              slideLabel: 'Slide to clock in',
              recordLabel: 'Records 2:02 PM',
              semanticLabel: 'Clock in',
            ),
            onConfirm: _confirm,
          ),
        ),
      ),
    );
  }
}
