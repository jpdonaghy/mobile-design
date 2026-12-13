import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';
import '../src/stage.dart';
import 'schedule.dart' show SchedulePage;

/// The Schedule feature, one day opened: the week's page with a sheet over it for Friday's
/// shift, in its segments. The work comes first, with its hours, when it starts and ends, and
/// where its hours are charged; then the meal and the break.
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
    const Widget head = AuraSheetHeader(
      title: 'Fri, Dec 11',
      subtitle: 'Work shift',
      badgeLabel: 'Scheduled',
      closeSemanticLabel: 'Close',
      onClose: _none,
    );
    final AuraThemeData aura = context.aura;
    final Widget shift = _Shift(slotted: slotted);
    return AuraSheet(
      head: slotted ? const SceneSlot(id: 'head', child: head) : head,
      // As tall as the shift's segments, so the last of them shows.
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
              const AuraCard(child: _Segment(name: 'Meal', times: '12:00 PM – 12:30 PM', hours: '0:30')),
              const AuraCard(child: _Segment(name: 'Break', times: '2:30 PM – 2:45 PM', hours: '0:15')),
            ],
          ),
        ),
      ],
    );
  }
}

/// What every segment of a shift leads with: its name, then its times and how long it is.
class _Segment extends StatelessWidget {
  const _Segment({required this.name, required this.times, required this.hours});

  final String name;
  final String times;
  final String hours;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: aura.spacing.s1,
      children: <Widget>[
        Text(name, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
        Row(
          children: <Widget>[
            Expanded(
              child: Text(times, style: aura.typography.body(color: aura.colors.ink.secondary)),
            ),
            Text('$hours hours', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
          ],
        ),
      ],
    );
  }
}

void _none() {}

/// The work: what it is, its hours, its three times as steps, and where the hours are charged.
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
        AuraStep(label: 'In', status: '9:00 AM'),
        AuraStep(label: 'Now', status: '9:02 AM'),
        AuraStep(label: 'Out', status: '4:00 PM'),
      ],
    );
    const Widget location = AuraDefinitionRow(term: 'Location', value: 'North depot', contained: true);
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        spacing: aura.spacing.s3,
        children: <Widget>[
          const _Segment(name: 'Delivery route', times: '9:00 AM – 4:00 PM', hours: '7:00'),
          // In, now and out: the shift as three steps, with the one it has reached as current.
          slotted ? const SceneSlot(id: 'times', child: times) : times,
          // Where the work's hours are charged, a name and its value to the line.
          Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              const AuraKicker(text: 'Labor allocation'),
              slotted ? const SceneSlot(id: 'location', child: location) : location,
              // The last row keeps room under its words for a line it does not draw. The card's
              // own padding is the room there, so the row gives that much back.
              _Foot(
                by: aura.spacing.s3,
                child: const AuraDefinitionRow(term: 'Department', value: 'Delivery', contained: true, last: true),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

/// [child], laid out as it is and counted [by] shorter at its foot.
class _Foot extends SingleChildRenderObjectWidget {
  const _Foot({required this.by, required super.child});

  final double by;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderFoot(by);

  @override
  void updateRenderObject(BuildContext context, _RenderFoot renderObject) => renderObject.by = by;
}

class _RenderFoot extends RenderProxyBox {
  _RenderFoot(this._by);

  double _by;
  set by(double value) {
    if (value == _by) return;
    _by = value;
    markNeedsLayout();
  }

  Size _less(BoxConstraints constraints, Size child) =>
      constraints.constrain(Size(child.width, math.max(0, child.height - _by)));

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      _less(constraints, child?.getDryLayout(constraints) ?? Size.zero);

  @override
  double computeMinIntrinsicHeight(double width) => math.max(0, super.computeMinIntrinsicHeight(width) - _by);

  @override
  double computeMaxIntrinsicHeight(double width) => math.max(0, super.computeMaxIntrinsicHeight(width) - _by);

  @override
  void performLayout() {
    final RenderBox? child = this.child;
    child?.layout(constraints, parentUsesSize: true);
    size = _less(constraints, child?.size ?? Size.zero);
  }
}
