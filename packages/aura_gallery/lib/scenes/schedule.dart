import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Schedule feature's main screen: one person's shifts for a week, and the days off they
/// have asked for in it. The weeks are a rail pinned under the top bar, which folds to one line
/// as the page scrolls; under it the choice of scheduled days or the others, then the chosen
/// week's days, and the app's navigation.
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
    final Widget weeks = AuraSequenceRail<int>(
      variant: AuraSequenceRailVariant.pinned,
      items: <AuraSequenceItem<int>>[
        for (final (int n, String name) in const <(int, String)>[
          (-1, 'Last week'),
          (0, 'This week'),
          (1, 'Next week'),
          (2, 'In 2 weeks'),
        ])
          AuraSequenceItem<int>(id: n, kicker: name, label: Persona.range(Persona.week(n))),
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
        // Two: the owner's pick. A third, All, cuts "Not scheduled" short on a screen 360 wide.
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

/// A week's days as this page draws them, for a page that is made by hand and has no page of
/// this kind under it (`lib/src/compose.dart`).
Widget scheduleDays(int week, {required bool scheduled}) => _days(week, scheduled: scheduled);

/// A [week]'s days, the [scheduled] ones or the others, the first of each month under its name.
/// A day with a shift or a day off asked for is a scheduled one: it has something on it. The
/// day off stands under the shift while it waits, and by itself once the shift is gone. The
/// days, their shifts and their days off are the persona's.
Widget _days(int week, {required bool scheduled, ValueChanged<int>? onDay}) {
  final List<DateTime> shown = <DateTime>[
    for (final DateTime day in Persona.week(week))
      if ((Persona.shiftOn(day) != null || Persona.offOn(day) != null) == scheduled) day,
  ];
  return AuraTimeline(
    days: <AuraTimelineDay>[
      for (final (int i, DateTime day) in shown.indexed)
        AuraTimelineDay(
          dow: Persona.dow(day),
          date: day.day,
          monthKicker: i == 0 || day.month != shown[i - 1].month ? Persona.month(day) : null,
          time: Persona.timeOf(day),
          entries: <AuraTimelineEntry>[
            if (Persona.shiftOn(day) case final Shift shift)
              AuraTimelineEntry(
                title: Persona.work,
                semanticSubtitle: _time(
                  Persona.span(shift.from, shift.to),
                  '${Persona.said(shift.from)} to ${Persona.said(shift.to)}',
                ),
                semanticValue: _time(Persona.hours(shift.to - shift.from), '${shift.to - shift.from} hours'),
                onTap: onDay == null ? _none : () => onDay(day.day),
              ),
            if (Persona.offOn(day) case final TimeOff off)
              AuraTimelineEntry(
                title: off.kind,
                subtitle: 'Full day',
                badge: off.approved
                    ? const AuraBadge(label: 'Approved', tone: AuraBadgeTone.success)
                    : const AuraBadge(label: 'Pending', tone: AuraBadgeTone.warning),
                semanticValue: _time(Persona.hours(off.hours), '${off.hours} hours'),
                onTap: _none,
              ),
            if (Persona.shiftOn(day) == null && Persona.offOn(day) == null)
              const AuraTimelineEntry(title: 'Not scheduled', quiet: true),
          ],
        ),
    ],
  );
}
