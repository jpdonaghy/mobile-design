import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// One chosen day of a person's week: the week strip, the day's hours, one card for each shift,
/// what else is on that day, and the app's navigation. The Schedule feature's own screen is
/// `schedule.dart`; this one is where the week strip and a shift's card stand.
final Scene scene = Scene(
  id: 'shifts',
  name: 'Shifts',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'week', component: 'week-picker'),
    (id: 'kicker', component: 'kicker'),
    (id: 'heading', component: 'section-header'),
    (id: 'shift', component: 'card'),
    (id: 'lead', component: 'avatar'),
    (id: 'role', component: 'badge'),
    (id: 'also', component: 'section-header'),
    (id: 'event', component: 'list-row'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _Shifts(),
);

void _none() {}

void _pick(String _) {}

const Locale _en = Locale('en', 'US');

DateTime _d(int day) => DateTime(2026, 12, day);

/// Wednesday 9 December 2026.
final DateTime _today = _d(9);

/// Thursday 10 December: the chosen day.
final DateTime _chosen = _d(10);

String _short(DateTime d) =>
    AuraDateRangeFormat.compactVisible(d, d, locale: _en, includeYearWithinSameYear: false);

String _full(DateTime d) =>
    AuraDateRangeFormat.fullSpoken(d, d, rangeSeparator: 'to', locale: _en, isolateEndpoints: false);

String _weekLabel(DateTime start) => AuraDateRangeFormat.compactVisible(
  start,
  AuraDateSelectionPolicy.shiftCalendarDate(start, DateTime.daysPerWeek - 1),
  locale: _en,
  includeYearWithinSameYear: false,
);

class _Shifts extends StatelessWidget {
  const _Shifts();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return ScenePage(
      top: const SceneSlot(
        id: 'top',
        child: AuraTopNav(
          title: 'Shifts',
          initials: 'RM',
          accountSemanticsLabel: 'Account',
          onAccountTap: _none,
          searchSemanticsLabel: 'Search',
          onSearchTap: _none,
          todoSemanticsLabel: 'To-dos',
          onTodoTap: _none,
          assistantSemanticsLabel: 'Ask the assistant',
          onAssistantTap: _none,
        ),
      ),
      page: AuraScreen(
        children: <Widget>[
          SceneSlot(
            id: 'week',
            child: AuraWeekPicker(
              mode: AuraDatePickerMode.single,
              value: AuraDatePickerValue(start: _chosen),
              onChanged: (AuraDatePickerValue _) {},
              visibleWeek: _today,
              onVisibleWeekChanged: (DateTime _) {},
              weekdayLabels: const <String>['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
              weekLabelBuilder: _weekLabel,
              dayLabel: _short,
              dayAccessibilityLabel: _full,
              selectionSummary: _short(_chosen),
              previousWeekSemanticLabel: 'Previous week',
              nextWeekSemanticLabel: 'Next week',
              rangeCrossesBlackoutPrefix: 'Your dates cross',
              unavailableSemanticLabel: 'Unavailable',
              blackoutSemanticLabel: 'Closed',
              selectedSemanticLabel: 'Selected',
              rangeStartSemanticLabel: 'Start of range',
              rangeEndSemanticLabel: 'End of range',
              rangeSpanSemanticLabel: 'In range',
              todaySemanticLabel: 'Today',
              today: _today,
            ),
          ),
          SceneSlot(
            id: 'kicker',
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: aura.spacing.s2,
              children: <Widget>[
                const AuraKicker(text: 'Planned for Thursday'),
                Text('8 hours', style: aura.typography.title(color: aura.colors.ink.primary)),
              ],
            ),
          ),
          const SceneSlot(
            id: 'heading',
            child: AuraSectionHeader(label: 'Your shifts', level: AuraSectionHeaderLevel.h2),
          ),
          const SceneSlot(
            id: 'shift',
            child: _Shift(
              place: 'Harbour Cafe',
              times: '7:00 to 11:00',
              lead: 'Priya Nair',
              initials: 'PN',
              role: 'Opening',
              spotted: true,
            ),
          ),
          const _Shift(
            place: 'Market Street Store',
            times: '12:30 to 16:30',
            lead: 'Tom Alvarez',
            initials: 'TA',
            role: 'Cover',
          ),
          const SceneSlot(
            id: 'also',
            child: AuraSectionHeader(label: 'Also on Thursday', level: AuraSectionHeaderLevel.h2),
          ),
          _events().fullBleed(),
        ],
      ),
      bar: const SceneSlot(
        id: 'bottom',
        child: AuraNavPill(
          destinations: <AuraNavDestination>[
            AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
            AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
            AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
            AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
            AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
          ],
          active: 'time',
          onSelect: _pick,
          onConfigTap: _none,
        ),
      ),
    );
  }
}

/// One shift: where, when, and who leads it.
class _Shift extends StatelessWidget {
  const _Shift({
    required this.place,
    required this.times,
    required this.lead,
    required this.initials,
    required this.role,
    this.spotted = false,
  });

  final String place, times, lead, initials, role;

  /// The first shift holds the scene's avatar and badge slots; the second is plain.
  final bool spotted;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Widget avatar = AuraAvatar(semanticLabel: null, initials: initials, size: 28);
    final Widget badge = AuraBadge(label: role);
    return AuraCard(
      semanticLabel: '$place, $times, led by $lead',
      onTap: _none,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: aura.spacing.s3,
        children: <Widget>[
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: aura.spacing.s1,
            children: <Widget>[
              Text(place, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
              Text(times, style: aura.typography.body(color: aura.colors.ink.secondary)),
            ],
          ),
          Row(
            spacing: aura.spacing.s2,
            children: <Widget>[
              if (spotted) SceneSlot(id: 'lead', child: avatar) else avatar,
              Flexible(
                child: Text(
                  'Led by $lead',
                  style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
                ),
              ),
              if (spotted) SceneSlot(id: 'role', child: badge) else badge,
            ],
          ),
        ],
      ),
    );
  }
}

/// What else is on the day.
Widget _events() => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.stretch,
  children: const <Widget>[
    SceneSlot(
      id: 'event',
      child: AuraListRow(
        title: 'Team huddle',
        subtitle: '11:15 to 11:30',
        icon: AuraIconName.team,
        showChevron: false,
      ),
    ),
    AuraListRow(
      title: 'Food safety course',
      subtitle: '16:45 to 17:30',
      icon: AuraIconName.learning,
      showChevron: false,
      last: true,
    ),
  ],
);
