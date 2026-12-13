import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The Schedule feature's main screen: one person's shifts for a week. The weeks are a rail
/// pinned under the top bar, which folds to one line as the page scrolls; under it the
/// choice of scheduled days or the others, then the chosen week's days, and the app's navigation.
///
/// Shown plain, the rail and the control answer: another week, or the other days, and the list
/// under them follows.
final Scene scene = Scene(
  id: 'schedule',
  name: 'Schedule',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'weeks', component: 'sequence-rail'),
    (id: 'filters', component: 'segmented-control'),
    (id: 'days', component: 'timeline'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  live: const <String>['weeks', 'filters'],
  builder: (BuildContext context) => const _Chosen(),
);

/// The page with its two choices held, so the scene's live places have something to change.
class _Chosen extends StatefulWidget {
  const _Chosen();

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  int _week = 0;
  bool _scheduled = true;

  @override
  Widget build(BuildContext context) => SchedulePage(
    week: _week,
    scheduled: _scheduled,
    onWeek: (int week) => setState(() => _week = week),
    onScheduled: (bool scheduled) => setState(() => _scheduled = scheduled),
  );
}

void _none() {}

void _pick(String _) {}

void _week(int _) {}

AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

/// The whole screen. `schedule_day.dart` draws it again under a day's sheet, as a picture with
/// no places of its own ([slotted] false), so it is public.
///
/// By itself it is a picture: this week, its scheduled days, and nothing answers. Whoever holds
/// the choices hands them in ([week], [scheduled]) and hears of a tap, and then the rail, the
/// control and the days follow, each with its own motion. The scene holds them itself.
class SchedulePage extends StatelessWidget {
  const SchedulePage({
    super.key,
    this.slotted = true,
    this.week = 0,
    this.scheduled = true,
    this.onWeek,
    this.onScheduled,
    this.onDay,
  });

  /// Whether each component stands in its slot. False under another scene's sheet: that scene
  /// lists its own slots, and this page is only what is behind them.
  final bool slotted;

  /// The chosen week, counted from this one: -1 to 2.
  final int week;

  /// Whether the days shown are the scheduled ones, or the others.
  final bool scheduled;

  final ValueChanged<int>? onWeek;
  final ValueChanged<bool>? onScheduled;

  /// A tap on a scheduled day, with its date.
  final ValueChanged<int>? onDay;

  @override
  Widget build(BuildContext context) {
    const Widget top = AuraTopNav(
      title: 'Schedule',
      initials: 'MA',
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
    final Widget weeks = AuraSequenceRail<int>(
      variant: AuraSequenceRailVariant.pinned,
      items: const <AuraSequenceItem<int>>[
        AuraSequenceItem<int>(id: -1, kicker: 'Last week', label: 'Nov 29 – Dec 5'),
        AuraSequenceItem<int>(id: 0, kicker: 'This week', label: 'Dec 6 – 12'),
        AuraSequenceItem<int>(id: 1, kicker: 'Next week', label: 'Dec 13 – 19'),
        AuraSequenceItem<int>(id: 2, kicker: 'In 2 weeks', label: 'Dec 20 – 26'),
      ],
      selectedId: week,
      onSelected: onWeek ?? _week,
      semanticLabel: 'Weeks',
      positionLabelBuilder: (int index, int count) => '${index + 1} of $count',
    );
    final ValueChanged<bool>? choose = onScheduled;
    final Widget filters = AuraSegmentedControl(
      semanticLabel: 'Show',
      segments: const <AuraSegmentedControlSegment>[
        // Two, as the owner asked. A third, All, cuts "Not scheduled" short on a screen 360 wide.
        AuraSegmentedControlSegment(id: 'scheduled', label: 'Scheduled'),
        AuraSegmentedControlSegment(id: 'free', label: 'Not scheduled'),
      ],
      value: scheduled ? 'scheduled' : 'free',
      onChange: choose == null ? _pick : (String id) => choose(id == 'scheduled'),
    );
    final Widget days = _days(week, scheduled: scheduled, onDay: onDay);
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
        pinned: slotted ? SceneSlot(id: 'weeks', child: weeks) : weeks,
        children: <Widget>[
          slotted ? SceneSlot(id: 'filters', child: filters) : filters,
          // Another week, or the other days, come in as a period does: the old ones go first.
          AuraSwap(
            sortValue: week * 2 + (scheduled ? 0 : 1),
            child: KeyedSubtree(
              key: ValueKey<String>('$week $scheduled'),
              child: slotted ? SceneSlot(id: 'days', child: days) : days,
            ),
          ).fullBleed(),
        ],
      ),
      bar: slotted ? const SceneSlot(id: 'bottom', child: bottom) : bottom,
    );
  }
}

/// One day of a week: its weekday and date and, when a shift is scheduled, the hours it starts
/// and ends at.
class _Day {
  const _Day(this.dow, this.date, [this.from, this.to]) : november = false;
  const _Day.november(this.dow, this.date, [this.from, this.to]) : november = true;

  final String dow;
  final int date;
  final int? from;
  final int? to;
  final bool november;

  /// Today is Friday 11 December 2026.
  AuraDateBlockTime get time => november || date < 11
      ? AuraDateBlockTime.past
      : (date == 11 ? AuraDateBlockTime.today : AuraDateBlockTime.future);
}

/// Four weeks, Sunday to Saturday, from 29 November 2026.
const Map<int, List<_Day>> _weeks = <int, List<_Day>>{
  -1: <_Day>[
    _Day.november('Sun', 29),
    _Day.november('Mon', 30, 8, 16),
    _Day('Tue', 1, 8, 16),
    _Day('Wed', 2, 8, 16),
    _Day('Thu', 3, 7, 17),
    _Day('Fri', 4, 8, 15),
    _Day('Sat', 5),
  ],
  0: <_Day>[
    _Day('Sun', 6),
    _Day('Mon', 7),
    _Day('Tue', 8, 8, 16),
    _Day('Wed', 9, 8, 16),
    _Day('Thu', 10, 7, 17),
    _Day('Fri', 11, 9, 16),
    _Day('Sat', 12, 9, 13),
  ],
  1: <_Day>[
    _Day('Sun', 13),
    _Day('Mon', 14, 8, 16),
    _Day('Tue', 15, 8, 16),
    _Day('Wed', 16, 7, 17),
    _Day('Thu', 17),
    _Day('Fri', 18, 8, 16),
    _Day('Sat', 19),
  ],
  2: <_Day>[
    _Day('Sun', 20),
    _Day('Mon', 21, 8, 16),
    _Day('Tue', 22, 8, 16),
    _Day('Wed', 23, 8, 14),
    _Day('Thu', 24),
    _Day('Fri', 25),
    _Day('Sat', 26),
  ],
};

/// An hour of the day as a clock with two halves shows it: `8:00 AM`, `12:00 PM`.
String _clock(int hour) => '${hour % 12 == 0 ? 12 : hour % 12}:00 ${hour < 12 ? 'AM' : 'PM'}';

/// The same hour, said: `8 AM`.
String _said(int hour) => '${hour % 12 == 0 ? 12 : hour % 12} ${hour < 12 ? 'AM' : 'PM'}';

/// A [week]'s days, the [scheduled] ones or the others, the first of each month under its name.
Widget _days(int week, {required bool scheduled, ValueChanged<int>? onDay}) {
  final List<_Day> shown = <_Day>[
    for (final _Day day in _weeks[week]!)
      if ((day.from != null) == scheduled) day,
  ];
  return AuraTimeline(
    days: <AuraTimelineDay>[
      for (final (int i, _Day day) in shown.indexed)
        AuraTimelineDay(
          dow: day.dow,
          date: day.date,
          monthKicker: i == 0 || day.november != shown[i - 1].november
              ? (day.november ? 'November 2026' : 'December 2026')
              : null,
          time: day.time,
          entries: <AuraTimelineEntry>[
            if (day.from case final int from)
              AuraTimelineEntry(
                title: 'Delivery route',
                semanticSubtitle: _time('${_clock(from)} – ${_clock(day.to!)}', '${_said(from)} to ${_said(day.to!)}'),
                semanticValue: _time('${day.to! - from}:00', '${day.to! - from} hours'),
                onTap: onDay == null ? _none : () => onDay(day.date),
              )
            else
              const AuraTimelineEntry(title: 'Not scheduled', quiet: true),
          ],
        ),
    ],
  );
}
