import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Timecard feature, a pay period summed up: a page that has slid up over the app for the
/// last period, which is closed. The period's total, its pay codes, its weeks, and at the foot
/// that it is approved, with a way to take that back. Its hours are the persona's. Approving it
/// is the scene `timecard-approve`.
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
  builder: (BuildContext context) => const TimecardSummaryPage(),
);

/// The period the summary is of: the last one, closed and the persona's to approve.
List<DateTime> get timecardSummaryPeriod => Persona.period(-1);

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

/// The summary's page by itself, so that another scene can stand a sheet over the same one
/// ([slotted] false: it then stands in no scene's places). The approval is the foot of the
/// page; [foot] puts another scene's own there.
class TimecardSummaryPage extends StatelessWidget {
  const TimecardSummaryPage({super.key, this.slotted = true, this.foot});

  final bool slotted;

  /// What stands at the foot in place of the page's own approval, which is approved.
  final Widget? foot;

  @override
  Widget build(BuildContext context) {
    // The last pay period, and its two weeks.
    final List<DateTime> period = timecardSummaryPeriod;
    final List<DateTime> first = period.sublist(0, 7), second = period.sublist(7);
    final String total = Persona.hours(Persona.worked(period));
    final Widget number = AuraBigNumber(
      kicker: 'Period total',
      value: total,
      unit: AuraBigNumberUnit.plain,
      tween: false,
    );
    const Widget codesHeading = AuraSectionHeader(label: 'By pay code');
    final Widget hours = _code('Hours', 'Regular hours', total);
    final Widget codes = AuraSectionContainer(
      variant: AuraSectionContainerVariant.rows,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          slotted ? SceneSlot(id: 'hours', child: hours) : hours,
          _code('Miles', 'Mileage', '412 miles'),
          _code('Deliveries', 'Deliveries', '148 deliveries', last: true),
        ],
      ),
    );
    const Widget weeksHeading = AuraSectionHeader(label: 'By week');
    const Widget approval = TimecardApproval();
    final Widget page = AuraFullScreenModal(
      title: Persona.range(period),
      subtitle: 'Timecard period',
      badgeLabel: 'Closed',
      closeSemanticLabel: 'Close',
      onClose: _none,
      body: <Widget>[
        // A full first week, and a second cut short by the holiday.
        slotted ? SceneSlot(id: 'total', child: number) : number,
        slotted ? const SceneSlot(id: 'codes-heading', child: codesHeading) : codesHeading,
        slotted ? SceneSlot(id: 'codes', child: codes) : codes,
        slotted ? const SceneSlot(id: 'weeks-heading', child: weeksHeading) : weeksHeading,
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
      footer: foot ?? (slotted ? const SceneSlot(id: 'approved', child: approval) : approval),
    );
    return slotted ? SceneSlot(id: 'page', child: page) : page;
  }
}

/// The foot of a period's summary: that the period is approved, with a way to take that back,
/// or that it is not yet, with the way to approve it. By itself it is a picture, approved.
class TimecardApproval extends StatelessWidget {
  const TimecardApproval({super.key, this.approved = true, this.onApprove, this.onUnapprove});

  final bool approved;

  /// Opens what approving asks.
  final VoidCallback? onApprove;

  final VoidCallback? onUnapprove;

  @override
  Widget build(BuildContext context) => approved
      ? AuraActionRow(
          title: 'Approved',
          sub: 'You approved this time period.',
          cta: 'Unapprove',
          tone: AuraActionRowTone.settled,
          actionStyle: AuraActionRowActionStyle.text,
          onPressed: onUnapprove ?? _none,
        )
      : AuraActionRow(
          title: 'Not approved',
          sub: 'You have not approved this time period.',
          cta: 'Approve',
          // Something waiting to be done, in place of the mark a suggestion gets.
          icon: AuraIconName.pendingActions,
          onPressed: onApprove ?? _none,
        );
}
