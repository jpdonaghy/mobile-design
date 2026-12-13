import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Timecard feature's main screen: one pay period, to read. The periods are a rail pinned
/// under the top bar, with a way to all of them; under it the period's hours with a way to
/// review them, the choice of worked days or exceptions, then those days as the timecard holds
/// them. One of them, yesterday, is missing its out punch, and today is still on the clock.
///
/// Shown plain, the rail and the control answer: another period, or its exceptions, and what
/// is under them follows.
final Scene scene = Scene(
  id: 'timecard-period',
  name: 'Timecard, a pay period',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'periods', component: 'sequence-rail'),
    (id: 'hours', component: 'action-row'),
    (id: 'filters', component: 'segmented-control'),
    (id: 'days', component: 'timeline'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  live: const <String>['periods', 'filters'],
  builder: (BuildContext context) => const _Chosen(),
);

/// Which of a period's days the page shows: those with time on them, or those with something
/// wrong. A day with no time is in neither.
enum TimecardDays { worked, exceptions }

/// The page with its two choices held, so the scene's live places have something to change.
class _Chosen extends StatefulWidget {
  const _Chosen();

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  int _period = 0;
  TimecardDays _show = TimecardDays.worked;

  @override
  Widget build(BuildContext context) => TimecardPeriodPage(
    period: _period,
    show: _show,
    onPeriod: (int period) => setState(() => _period = period),
    onShow: (TimecardDays show) => setState(() => _show = show),
  );
}

void _none() {}

void _pick(String _) {}

void _period(int _) {}

AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

/// The whole screen. A day's sheet draws it again under itself, as a picture with no places of
/// its own ([slotted] false), so it is public.
///
/// By itself it is a picture: the current period, its worked days, and nothing answers. Whoever
/// holds the choices hands them in ([period], [show]) and hears of a tap, and then the rail,
/// the control and what is under them follow. The scene holds them itself.
class TimecardPeriodPage extends StatelessWidget {
  const TimecardPeriodPage({
    super.key,
    this.slotted = true,
    this.period = 0,
    this.show = TimecardDays.worked,
    this.onPeriod,
    this.onShow,
    this.onDay,
    this.onReview,
  });

  /// Whether each component stands in its slot. False under another scene's sheet: that scene
  /// lists its own slots, and this page is only what is behind them.
  final bool slotted;

  /// The chosen pay period, counted from the current one: -2 to 1.
  final int period;

  /// Which of its days are shown.
  final TimecardDays show;

  final ValueChanged<int>? onPeriod;
  final ValueChanged<TimecardDays>? onShow;

  /// A tap on a day the timecard holds time for.
  final ValueChanged<DateTime>? onDay;

  /// The hours card's button: it opens the chosen period's summary, where a closed one is
  /// approved.
  final VoidCallback? onReview;

  @override
  Widget build(BuildContext context) {
    const Widget top = AuraTopNav(
      title: 'Timecard',
      initials: Persona.initials,
      accountSemanticsLabel: 'Account',
      onAccountTap: _none,
      // The page's own tool: the mark alone (decision `top-bar-page-tool`).
      tools: <AuraTopNavTool>[
        AuraTopNavTool(icon: AuraIconName.filter, semanticsLabel: 'Filters', onTap: _none),
      ],
      searchSemanticsLabel: 'Search',
      onSearchTap: _none,
      todoSemanticsLabel: 'To-dos',
      onTodoTap: _none,
      assistantSemanticsLabel: 'Ask the assistant',
      onAssistantTap: _none,
    );
    final Widget periods = AuraSequenceRail<int>(
      variant: AuraSequenceRailVariant.pinned,
      items: <AuraSequenceItem<int>>[
        for (final (int n, String name) in const <(int, String)>[
          (-2, '2 periods ago'),
          (-1, 'Last period'),
          (0, 'Current period'),
          (1, 'Next period'),
        ])
          AuraSequenceItem<int>(id: n, kicker: name, label: Persona.range(Persona.period(n))),
      ],
      selectedId: period,
      onSelected: onPeriod ?? _period,
      semanticLabel: 'Pay periods',
      actions: const AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'All periods', onPressed: _none)],
      ),
      positionLabelBuilder: (int index, int count) => '${index + 1} of $count',
    );
    // The period's hours so far: a day with no out time is not in them. Compact: the page
    // already names its subject, so the card draws no kicker.
    final Widget hours = AuraActionRow(
      title: '${Persona.hours(Persona.worked(Persona.period(period)))} Hours',
      sub: period < 0 ? 'Closed' : (period == 0 ? 'Open' : 'Not open yet'),
      cta: 'Review',
      icon: AuraIconName.calendar,
      art: AuraActionRowArt.chart,
      variant: AuraActionRowVariant.compact,
      onPressed: onReview ?? _none,
    );
    final ValueChanged<TimecardDays>? choose = onShow;
    final Widget filters = AuraSegmentedControl(
      semanticLabel: 'Show',
      segments: const <AuraSegmentedControlSegment>[
        // Two, as on Schedule.
        AuraSegmentedControlSegment(id: 'worked', label: 'Worked'),
        AuraSegmentedControlSegment(id: 'exceptions', label: 'Exceptions'),
      ],
      value: show.name,
      onChange: choose == null ? _pick : (String id) => choose(TimecardDays.values.byName(id)),
    );
    final Widget days = _days(period, show, onDay);
    const Widget bottom = AuraNavPill(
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
    );
    return ScenePage(
      top: slotted ? const SceneSlot(id: 'top', child: top) : top,
      page: AuraScreen(
        pinned: slotted ? SceneSlot(id: 'periods', child: periods) : periods,
        children: <Widget>[
          slotted ? SceneSlot(id: 'hours', child: hours) : hours,
          slotted ? SceneSlot(id: 'filters', child: filters) : filters,
          // Another period, or other days of it, come in as a period does: the old ones go first.
          AuraSwap(
            sortValue: (period * TimecardDays.values.length + show.index).toDouble(),
            child: KeyedSubtree(
              key: ValueKey<String>('$period ${show.name}'),
              child: slotted ? SceneSlot(id: 'days', child: days) : days,
            ),
          ).fullBleed(),
        ],
      ),
      bar: slotted ? const SceneSlot(id: 'bottom', child: bottom) : bottom,
    );
  }
}

/// A [period]'s days as the timecard holds them, those [show] asks for, the first of each month
/// under its name. The days and their hours are the persona's.
Widget _days(int period, TimecardDays show, ValueChanged<DateTime>? onDay) {
  final List<DateTime> shown = <DateTime>[
    for (final DateTime day in Persona.period(period))
      if (switch (show) {
        TimecardDays.worked => Persona.recordedOn(day) != null,
        TimecardDays.exceptions => day == Persona.missed,
      })
        day,
  ];
  if (shown.isEmpty) {
    return AuraList(
      groups: const <AuraListGroup>[],
      emptyLabel: show == TimecardDays.exceptions ? 'No exceptions' : 'No time recorded',
    );
  }
  VoidCallback open(DateTime day) => onDay == null ? _none : () => onDay(day);
  return AuraTimeline(
    days: <AuraTimelineDay>[
      for (final (int i, DateTime day) in shown.indexed)
        AuraTimelineDay(
          dow: Persona.dow(day),
          date: day.day,
          monthKicker: i == 0 || day.month != shown[i - 1].month ? Persona.month(day) : null,
          time: Persona.timeOf(day),
          attention: day == Persona.missed,
          entries: <AuraTimelineEntry>[
            switch (Persona.recordedOn(day)) {
              null => const AuraTimelineEntry(title: 'No time recorded', quiet: true),
              (:final int from, :final int to?) => AuraTimelineEntry(
                title: 'Hours worked',
                semanticSubtitle: _time(Persona.span(from, to), '${Persona.said(from)} to ${Persona.said(to)}'),
                semanticValue: _time(Persona.hours(to - from), '${to - from} hours'),
                onTap: open(day),
              ),
              // Today, still on the clock: its hours are not in yet.
              (:final int from, to: null) when day == Persona.today => AuraTimelineEntry(
                title: 'Hours worked',
                subtitle: 'In ${Persona.clock(from)}',
                badge: const AuraBadge(label: 'On the clock', tone: AuraBadgeTone.success),
                value: '—',
                onTap: open(day),
              ),
              // An in punch and no out punch.
              _ => AuraTimelineEntry(
                title: 'Hours worked',
                badge: const AuraBadge(label: 'Missing out punch', tone: AuraBadgeTone.danger),
                value: '—',
                onTap: open(day),
              ),
            },
          ],
        ),
    ],
  );
}
