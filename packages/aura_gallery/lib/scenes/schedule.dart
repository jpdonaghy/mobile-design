import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The Schedule feature's main screen: one person's shifts for a week. The weeks are a rail
/// pinned under the top bar, which folds to one line as the page scrolls; under it the filters,
/// then the days of the chosen week, and the app's navigation.
final Scene scene = Scene(
  id: 'schedule',
  name: 'Schedule',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'weeks', component: 'sequence-rail'),
    (id: 'filters', component: 'filter-bar'),
    (id: 'days', component: 'timeline'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const SchedulePage(),
);

void _none() {}

void _pick(String _) {}

void _week(int _) {}

void _filter(String _) {}

AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

/// The whole screen. `schedule_day.dart` draws it again under a day's sheet, as a picture with
/// no places of its own ([slotted] false), so it is public.
class SchedulePage extends StatelessWidget {
  const SchedulePage({super.key, this.slotted = true});

  /// Whether each component stands in its slot. False under another scene's sheet: that scene
  /// lists its own slots, and this page is only what is behind them.
  final bool slotted;

  @override
  Widget build(BuildContext context) {
    const Widget top = AuraTopNav(
      title: 'Schedule',
      initials: 'MA',
      accountSemanticsLabel: 'Account',
      onAccountTap: _none,
      actions: <Widget>[
        AuraButton.iconOnly(icon: AuraIconName.filter, semanticsLabel: 'Filters', onPressed: _none),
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
      selectedId: 0,
      onSelected: _week,
      semanticLabel: 'Weeks',
      positionLabelBuilder: (int index, int count) => '${index + 1} of $count',
    );
    final Widget filters = AuraFilterBar<String>(
      semanticLabel: 'Show',
      options: const <AuraFilterOption<String>>[
        AuraFilterOption<String>(value: 'all', label: 'All'),
        // No counts: with them the three do not fit one line on a screen 360 wide, and the row wraps.
        AuraFilterOption<String>(value: 'scheduled', label: 'Scheduled'),
        AuraFilterOption<String>(value: 'free', label: 'Not scheduled'),
      ],
      selected: const <String>{'all'},
      onToggle: _filter,
    );
    final Widget days = _days();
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
          (slotted ? SceneSlot(id: 'filters', child: filters) : filters).fullBleed(),
          (slotted ? SceneSlot(id: 'days', child: days) : days).fullBleed(),
        ],
      ),
      bar: slotted ? const SceneSlot(id: 'bottom', child: bottom) : bottom,
    );
  }
}

AuraTimelineEntry _off() => const AuraTimelineEntry(title: 'Not scheduled', quiet: true);

AuraTimelineEntry _shift(String range, String spokenRange, String hours, String spokenHours) => AuraTimelineEntry(
  title: 'Delivery route',
  semanticSubtitle: _time(range, spokenRange),
  semanticValue: _time(hours, spokenHours),
  onTap: _none,
);

/// Sunday 6 to Saturday 12 December 2026. Friday is today.
Widget _days() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(dow: 'Sun', date: 6, monthKicker: 'December 2026', entries: <AuraTimelineEntry>[_off()]),
    AuraTimelineDay(dow: 'Mon', date: 7, entries: <AuraTimelineEntry>[_off()]),
    AuraTimelineDay(
      dow: 'Tue',
      date: 8,
      entries: <AuraTimelineEntry>[_shift('08:00 – 16:00', '8 to 16', '8:00', '8 hours')],
    ),
    AuraTimelineDay(
      dow: 'Wed',
      date: 9,
      entries: <AuraTimelineEntry>[_shift('08:00 – 16:00', '8 to 16', '8:00', '8 hours')],
    ),
    AuraTimelineDay(
      dow: 'Thu',
      date: 10,
      entries: <AuraTimelineEntry>[_shift('07:00 – 17:00', '7 to 17', '10:00', '10 hours')],
    ),
    AuraTimelineDay(
      dow: 'Fri',
      date: 11,
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[_shift('09:00 – 16:00', '9 to 16', '7:00', '7 hours')],
    ),
    AuraTimelineDay(dow: 'Sat', date: 12, time: AuraDateBlockTime.future, entries: <AuraTimelineEntry>[_off()]),
  ],
);
