import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The Timecard feature's main screen: one pay period. The periods are a rail pinned under the
/// top bar, with a way to all of them; under it the period's hours with a way to review them,
/// the filters, then the period's days, one of them missing its out time.
final Scene scene = Scene(
  id: 'timecard-period',
  name: 'Timecard, a pay period',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'periods', component: 'sequence-rail'),
    (id: 'hours', component: 'action-row'),
    (id: 'filters', component: 'filter-bar'),
    (id: 'days', component: 'timeline'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const TimecardPeriodPage(),
);

void _none() {}

void _pick(String _) {}

void _period(int _) {}

void _filter(String _) {}

AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

/// The whole screen. `timecard_fix.dart` draws it again under a day's sheet, as a picture with
/// no places of its own ([slotted] false), so it is public.
class TimecardPeriodPage extends StatelessWidget {
  const TimecardPeriodPage({super.key, this.slotted = true, this.onFix});

  /// Whether each component stands in its slot. False under another scene's sheet: that scene
  /// lists its own slots, and this page is only what is behind them.
  final bool slotted;

  /// A tap on the day that is missing its out time. As a scene nothing answers.
  final VoidCallback? onFix;

  @override
  Widget build(BuildContext context) {
    const Widget top = AuraTopNav(
      title: 'Timecard',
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
    final Widget periods = AuraSequenceRail<int>(
      variant: AuraSequenceRailVariant.pinned,
      items: const <AuraSequenceItem<int>>[
        AuraSequenceItem<int>(id: -2, kicker: '2 periods ago', label: 'Oct 30 – Nov 12'),
        AuraSequenceItem<int>(id: -1, kicker: 'Last period', label: 'Nov 13 – 26'),
        AuraSequenceItem<int>(id: 0, kicker: 'Current period', label: 'Nov 27 – Dec 10'),
        AuraSequenceItem<int>(id: 1, kicker: 'Next period', label: 'Dec 11 – 24'),
      ],
      selectedId: 0,
      onSelected: _period,
      semanticLabel: 'Pay periods',
      actions: const AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'All periods', onPressed: _none)],
      ),
      positionLabelBuilder: (int index, int count) => '${index + 1} of $count',
    );
    // The period's hours so far: Friday the 27th has no out time yet, so its hours are not in.
    // Compact: the page already names its subject, so the card draws no kicker.
    const Widget hours = AuraActionRow(
      title: '60:30 Hours',
      sub: 'Open',
      cta: 'Review',
      icon: AuraIconName.calendar,
      art: AuraActionRowArt.chart,
      variant: AuraActionRowVariant.compact,
      onPressed: _none,
    );
    final Widget filters = AuraFilterBar<String>(
      semanticLabel: 'Show',
      options: const <AuraFilterOption<String>>[
        // No counts, and no "No time": with them the row does not fit one line on a screen 360
        // wide, and wraps.
        AuraFilterOption<String>(value: 'all', label: 'All'),
        AuraFilterOption<String>(value: 'worked', label: 'Worked'),
        AuraFilterOption<String>(value: 'exceptions', label: 'Exceptions'),
      ],
      selected: const <String>{'all'},
      onToggle: _filter,
    );
    final Widget days = _days(onFix ?? _none);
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
          slotted ? const SceneSlot(id: 'hours', child: hours) : hours,
          (slotted ? SceneSlot(id: 'filters', child: filters) : filters).fullBleed(),
          (slotted ? SceneSlot(id: 'days', child: days) : days).fullBleed(),
        ],
      ),
      bar: slotted ? const SceneSlot(id: 'bottom', child: bottom) : bottom,
    );
  }
}

AuraTimelineEntry _empty() => const AuraTimelineEntry(title: 'No time recorded', quiet: true, onTap: _none);

AuraTimelineEntry _worked(String title, String hours, String spokenHours, {String? entries}) => AuraTimelineEntry(
  title: title,
  subtitle: entries,
  semanticValue: _time(hours, spokenHours),
  onTap: _none,
);

/// Friday 27 November to Thursday 10 December 2026, the first days of it. Friday the 27th has
/// an in time at 12:00 PM and no out time: `timecard_fix.dart` puts it right.
Widget _days(VoidCallback onFix) => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Fri',
      date: 27,
      monthKicker: 'November 2026',
      attention: true,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Hours worked',
          badge: const AuraBadge(label: 'Missing hours', tone: AuraBadgeTone.danger),
          value: '—',
          onTap: onFix,
        ),
      ],
    ),
    AuraTimelineDay(dow: 'Sat', date: 28, entries: <AuraTimelineEntry>[_empty()]),
    AuraTimelineDay(dow: 'Sun', date: 29, entries: <AuraTimelineEntry>[_empty()]),
    AuraTimelineDay(
      dow: 'Mon',
      date: 30,
      entries: <AuraTimelineEntry>[_worked('Regular hours', '7:00', '7 hours')],
    ),
    AuraTimelineDay(
      dow: 'Tue',
      date: 1,
      monthKicker: 'December 2026',
      entries: <AuraTimelineEntry>[_worked('Hours worked', '7:00', '7 hours', entries: '3 entries')],
    ),
    AuraTimelineDay(
      dow: 'Wed',
      date: 2,
      entries: <AuraTimelineEntry>[_worked('Regular hours', '7:00', '7 hours')],
    ),
    AuraTimelineDay(
      dow: 'Thu',
      date: 3,
      entries: <AuraTimelineEntry>[_worked('Hours worked', '6:30', '6 hours 30 minutes', entries: '2 entries')],
    ),
  ],
);
