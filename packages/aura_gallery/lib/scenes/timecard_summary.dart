import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Timecard feature, a pay period summed up: a page that has slid up over the app for the
/// last period, which is closed. The period's total, its pay codes, its weeks, and at the foot
/// that it is approved, with a way to take that back. Its hours are the persona's.
final Scene scene = Scene(
  id: 'timecard-summary',
  name: 'Timecard, period summary',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'total', component: 'big-number'),
    (id: 'codes-heading', component: 'section-header'),
    (id: 'codes', component: 'section-container'),
    (id: 'hours', component: 'list-row'),
    (id: 'weeks-heading', component: 'section-header'),
    (id: 'approved', component: 'action-row'),
  ],
  builder: (BuildContext context) => const _Summary(),
);

void _none() {}

/// One pay code: its group, its name, and the period's amount.
AuraListRow _code(String group, String name, String amount, {bool last = false}) => AuraListRow(
  title: group,
  subtitle: name,
  right: amount,
  showChevron: false,
  contained: true,
  last: last,
);

/// One week: its dates, its pay code, and its hours. It opens to the week's days.
AuraListRow _week(String dates, String hours, {bool last = false}) => AuraListRow(
  title: dates,
  subtitle: 'Regular hours',
  right: hours,
  contained: true,
  last: last,
  onTap: _none,
);

class _Summary extends StatelessWidget {
  const _Summary();

  @override
  Widget build(BuildContext context) {
    // The last pay period, and its two weeks.
    final List<DateTime> period = Persona.period(-1);
    final List<DateTime> first = period.sublist(0, 7), second = period.sublist(7);
    final String total = Persona.hours(Persona.worked(period));
    return SceneSlot(
    id: 'page',
    child: AuraFullScreenModal(
      title: Persona.range(period),
      subtitle: 'Timecard period',
      badgeLabel: 'Closed',
      closeSemanticLabel: 'Close',
      onClose: _none,
      body: <Widget>[
        // A full first week, and a second cut short by the holiday.
        SceneSlot(
          id: 'total',
          child: AuraBigNumber(
            kicker: 'Period total',
            value: total,
            unit: AuraBigNumberUnit.plain,
            tween: false,
          ),
        ),
        const SceneSlot(
          id: 'codes-heading',
          child: AuraSectionHeader(label: 'By pay code'),
        ),
        SceneSlot(
          id: 'codes',
          child: AuraSectionContainer(
            variant: AuraSectionContainerVariant.rows,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                SceneSlot(id: 'hours', child: _code('Hours', 'Regular hours', total)),
                _code('Miles', 'Mileage', '412 miles'),
                _code('Deliveries', 'Deliveries', '148 deliveries', last: true),
              ],
            ),
          ),
        ),
        const SceneSlot(
          id: 'weeks-heading',
          child: AuraSectionHeader(label: 'By week'),
        ),
        AuraSectionContainer(
          variant: AuraSectionContainerVariant.rows,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              _week(Persona.range(first), Persona.hours(Persona.worked(first))),
              _week(Persona.range(second), Persona.hours(Persona.worked(second)), last: true),
            ],
          ),
        ),
      ],
      // The approval is the foot of the page: the strip stands where a page footer would, and
      // draws its own lines.
      footer: const SceneSlot(
        id: 'approved',
        child: AuraActionRow(
          title: 'Approved',
          sub: 'You approved this time period.',
          cta: 'Unapprove',
          tone: AuraActionRowTone.settled,
          actionStyle: AuraActionRowActionStyle.text,
          onPressed: _none,
        ),
      ),
    ),
  );
  }
}
