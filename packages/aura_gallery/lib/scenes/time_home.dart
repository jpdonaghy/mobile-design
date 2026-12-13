import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// Someone's time page while they are at work: where they are working, how long until their
/// break, the places they go from here, the week so far, their pay cycles, a running clock and
/// the app's navigation.
final Scene scene = Scene(
  id: 'time-home',
  name: 'Time home',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-number'),
    (id: 'links', component: 'quick-links'),
    (id: 'view', component: 'segmented-control'),
    (id: 'timeline', component: 'timeline'),
    (id: 'heading', component: 'section-header'),
    (id: 'period', component: 'card'),
    (id: 'fab', component: 'fab'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _TimeHome(),
);

void _none() {}

void _pick(String _) {}

class _TimeHome extends StatelessWidget {
  const _TimeHome();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Time',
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
      fab: const SceneSlot(id: 'fab', child: _Clock()),
      children: <Widget>[
        const _Where(),
        const SceneSlot(
          id: 'big',
          child: AuraBigNumber(
            unit: AuraBigNumberUnit.plain,
            value: '1h 12m',
            tween: false,
            trail: 'Until your break at 12:30 PM',
          ),
        ),
        const SceneSlot(id: 'links', child: _Links()).fullBleed(),
        const SceneSlot(id: 'view', child: _View()),
        SceneSlot(id: 'timeline', child: _week()).fullBleed(),
        const SceneSlot(
          id: 'heading',
          child: AuraSectionHeader(
            label: 'Pay cycles',
            level: AuraSectionHeaderLevel.h2,
            actions: AuraSectionHeaderActions(
              items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'See all', onPressed: _none)],
            ),
          ),
        ),
        const _Periods().fullBleed(),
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

/// The places people go from here, under the hero. The first has work waiting and carries a
/// count; the second has something new.
class _Links extends StatelessWidget {
  const _Links();

  @override
  Widget build(BuildContext context) => const AuraQuickLinks(
    semanticLabel: 'Time shortcuts',
    links: <AuraQuickLink>[
      AuraQuickLink(
        label: 'Missing times',
        icon: AuraIconName.punchClock,
        count: 2,
        semanticLabel: 'Missing times, 2 to fix',
        onTap: _none,
      ),
      AuraQuickLink(
        label: 'Timecards',
        icon: AuraIconName.scheduleClock,
        unread: true,
        semanticLabel: 'Timecards, updated',
        onTap: _none,
      ),
      AuraQuickLink(label: 'Time off', icon: AuraIconName.plane, onTap: _none),
      AuraQuickLink(label: 'Schedule', icon: AuraIconName.calendar, onTap: _none),
    ],
  );
}

/// Whether they are at work, and where.
class _Where extends StatelessWidget {
  const _Where();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Row(
      spacing: aura.spacing.s2,
      children: <Widget>[
        const SceneSlot(
          id: 'status',
          child: AuraBadge(label: 'At work', tone: AuraBadgeTone.success, dot: true, size: AuraBadgeSize.md),
        ),
        Flexible(
          child: Text(
            'Harbour Street depot',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: aura.typography.label(color: aura.colors.ink.primary),
          ),
        ),
      ],
    );
  }
}

/// The week as planned, or as it was clocked.
class _View extends StatelessWidget {
  const _View();

  @override
  Widget build(BuildContext context) => AuraSegmentedControl(
    segments: const <AuraSegmentedControlSegment>[
      AuraSegmentedControlSegment(id: 'planned', label: 'Planned'),
      AuraSegmentedControlSegment(id: 'clocked', label: 'Clocked'),
    ],
    value: 'planned',
    onChange: _pick,
    semanticLabel: 'Show the week',
  );
}

/// A clock time, range or duration: drawn left to right in either reading direction, and spoken
/// in words.
AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

AuraTimelineEntry _shift(String title, String from, String to, String hours, String spokenHours) =>
    AuraTimelineEntry(
      title: title,
      semanticSubtitle: _time('$from–$to', '$from to $to'),
      semanticValue: _time(hours, spokenHours),
      onTap: _none,
    );

Widget _week() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Mon',
      date: 9,
      entries: <AuraTimelineEntry>[_shift('Day shift', '7:58 AM', '4:31 PM', '8:03', '8 hours 3 minutes')],
    ),
    AuraTimelineDay(
      dow: 'Tue',
      date: 10,
      entries: <AuraTimelineEntry>[
        _shift('Loading bay', '8:02 AM', '12:00 PM', '3:58', '3 hours 58 minutes'),
        _shift('Stock count', '12:30 PM', '4:30 PM', '4:00', '4 hours'),
      ],
    ),
    AuraTimelineDay(
      dow: 'Wed',
      date: 11,
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[_shift('Day shift', '8:06 AM', 'now', '3:12', '3 hours 12 minutes')],
    ),
    AuraTimelineDay(
      dow: 'Thu',
      date: 12,
      time: AuraDateBlockTime.future,
      entries: <AuraTimelineEntry>[
        AuraTimelineEntry(
          title: 'Planned',
          semanticSubtitle: _time('8:00 AM–4:30 PM', '8:00 AM to 4:30 PM'),
          semanticValue: _time('8:00', '8 hours'),
        ),
      ],
    ),
  ],
);

/// Three pay cycles side by side, the last cut by the screen's edge.
class _Periods extends StatelessWidget {
  const _Periods();

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: s.s3,
        children: const <Widget>[
          _Period(name: 'Last cycle', dates: 'Nov 17 to 30'),
          SceneSlot(
            id: 'period',
            child: _Period(name: 'This cycle', dates: 'Dec 1 to 14'),
          ),
          _Period(name: 'Next cycle', dates: 'Dec 15 to 28'),
        ],
      ),
    );
  }
}

class _Period extends StatelessWidget {
  const _Period({required this.name, required this.dates});

  final String name, dates;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return IntrinsicWidth(
      child: AuraCard(
        semanticLabel: '$name, $dates',
        onTap: _none,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          spacing: aura.spacing.s1,
          children: <Widget>[
            Text(name, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
            Text(dates, style: aura.typography.label(color: aura.colors.ink.primary)),
          ],
        ),
      ),
    );
  }
}

/// Where they are in their day: a floating pill with a live dot and two short words, which is
/// what fits the pill's 2.5 circles after a dot (fab.md, Content guidelines).
class _Clock extends StatelessWidget {
  const _Clock();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double glyph = AuraFab.glyphOf(context);
    return AuraFab.pill(
      leading: SizedBox.square(
        dimension: glyph,
        child: Center(
          child: DecoratedBox(
            decoration: BoxDecoration(color: aura.colors.contrast.positive, shape: BoxShape.circle),
            child: SizedBox.square(dimension: aura.spacing.s3),
          ),
        ),
      ),
      label: 'On shift',
      onPressed: _none,
    );
  }
}
