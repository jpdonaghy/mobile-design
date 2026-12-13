import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The clock, opened from the dashboard's running timer while on the clock: how long so far, the
/// last punch, today's punches, and the three punches that can come next, with the way back.
final Scene scene = Scene(
  id: 'clock-on',
  name: 'Clock, on the clock',
  slots: const <SceneSlotInfo>[
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-value'),
    (id: 'heading', component: 'section-header'),
    (id: 'punch', component: 'list-row'),
    (id: 'fab', component: 'fab'),
    (id: 'close', component: 'button'),
  ],
  builder: (BuildContext context) => ClockFrame(
    body: <Widget>[
      const Align(
        alignment: AlignmentDirectional.centerStart,
        child: SceneSlot(
          id: 'status',
          child: AuraBadge(label: 'On the clock', tone: AuraBadgeTone.success, dot: true, size: AuraBadgeSize.md),
        ),
      ),
      const ClockTime(
        big: SceneSlot(
          id: 'big',
          child: AuraBigValue(value: ClockSpan('3h 36m', '3 hours 36 minutes')),
        ),
        seconds: '16s',
        note: 'Last punch · Clock in · 2:02 PM',
      ),
      const SceneSlot(
        id: 'heading',
        child: AuraSectionHeader(label: 'Today', level: AuraSectionHeaderLevel.h3),
      ),
      const SceneSlot(
        id: 'punch',
        child: AuraListRow(title: 'Clock in', right: '2:02 PM', icon: AuraIconName.clock, bareIcon: true, last: true),
      ).fullBleed(),
    ],
    actions: const <Widget>[
      ClockAction(
        label: 'Clock out',
        floating: true,
        button: SceneSlot(
          id: 'fab',
          child: AuraFab.circle(icon: AuraIconName.clock, semanticLabel: 'Clock out', onPressed: clockNone),
        ),
      ),
      ClockAction(
        label: 'Meal out',
        button: AuraButton.iconOnly(
          icon: AuraIconName.coffee,
          semanticsLabel: 'Meal out',
          size: AuraButtonSize.lg,
          onPressed: clockNone,
        ),
      ),
      ClockAction(
        label: 'Break out',
        button: AuraButton.iconOnly(
          icon: AuraIconName.hand,
          semanticsLabel: 'Break out',
          size: AuraButtonSize.lg,
          onPressed: clockNone,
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

/// A tap that does nothing, so a control draws enabled.
void clockNone() {}

/// The clock's whole screen, shared by the clock scenes: a page that opens under the status bar
/// with no top bar of its own, and what can be done next standing at its foot, at the end edge,
/// where the dashboard's floating timer was. The scenes that use it write their own slots.
class ClockFrame extends StatelessWidget {
  const ClockFrame({super.key, required this.body, required this.actions});

  /// The page, from the top: the status, the time, today's punches.
  final List<Widget> body;

  /// What stands at the foot, one under another at the end edge: the punches that can come
  /// next and Close.
  final List<Widget> actions;

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    return ScenePage(
      page: AuraScreen(
        // No top bar: the page opens under the phone's status bar.
        padTop: MediaQuery.paddingOf(context).top + s.s7,
        fab: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          // Each circle stands in its tap padding: the circles themselves are `s3` apart.
          spacing: s.s3 - 2 * AuraFab.hitInsetOf(context),
          children: actions,
        ),
        children: body,
      ),
    );
  }
}

/// The time so far, its running seconds drawn small beside it (still: a scene does not tick),
/// and a line under it.
class ClockTime extends StatelessWidget {
  const ClockTime({super.key, required this.big, this.seconds, required this.note});

  /// The big value, in its slot.
  final Widget big;

  /// The seconds, drawn as a unit beside a figure is.
  final String? seconds;

  final String note;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: aura.spacing.s2,
      children: <Widget>[
        Row(
          crossAxisAlignment: CrossAxisAlignment.baseline,
          textBaseline: TextBaseline.alphabetic,
          spacing: aura.spacing.s2,
          children: <Widget>[
            Flexible(child: big),
            if (seconds != null)
              Text(seconds!, style: aura.typography.tabular(aura.typography.heroUnit).copyWith(color: aura.colors.ink.secondary)),
          ],
        ),
        Text(note, style: aura.typography.note(color: aura.colors.ink.secondary)),
      ],
    );
  }
}

/// One punch that can come next: its name, then its round button.
class ClockAction extends StatelessWidget {
  const ClockAction({super.key, required this.label, required this.button, this.floating = false});

  final String label;

  /// A circle as wide as a floating button.
  final Widget button;

  /// [button] is the page's floating button, which carries its own tap padding round it; any
  /// other circle is given the same, so the circles stand on one line.
  final bool floating;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double hit = AuraFab.hitInsetOf(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      spacing: aura.spacing.s3 - hit,
      children: <Widget>[
        // The button speaks the name; the words are for the eye.
        ExcludeSemantics(child: Text(label, style: aura.typography.bodyStrong(color: aura.colors.ink.primary))),
        if (floating) button else Padding(padding: EdgeInsets.all(hit), child: button),
      ],
    );
  }
}

/// Close, centred under the round buttons above it.
class ClockClose extends StatelessWidget {
  const ClockClose({super.key, required this.button});

  final Widget button;

  @override
  Widget build(BuildContext context) => SizedBox(
    width: AuraFab.extentOf(context) + 2 * AuraFab.hitInsetOf(context),
    child: Center(child: button),
  );
}

/// A span of time, drawn left to right in either reading direction and spoken in words.
class ClockSpan extends AuraSemanticValue {
  const ClockSpan(String shown, String spoken)
    : super(
        visibleText: shown,
        spokenText: spoken,
        direction: AuraSemanticValueDirection.isolated,
        kind: AuraSemanticValueKind.temporal,
        isolatedTextDirection: TextDirection.ltr,
      );
}
