import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// One person's timecard for a week: things to follow up, last week waiting to be signed off,
/// the days worked so far, and the days coming up.
final Scene scene = Scene(
  id: 'timecard',
  name: 'Timecard',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'rail', component: 'chip-rail'),
    (id: 'action', component: 'action-row'),
    (id: 'heading', component: 'section-header'),
    (id: 'link', component: 'text-button'),
    (id: 'record', component: 'action-row'),
    (id: 'coming', component: 'section-header'),
    (id: 'timeline', component: 'timeline'),
    (id: 'date', component: 'date-block'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _Timecard(),
);

void _none() {}

void _pick(String _) {}

void _tap(AuraChipRailItem _) {}

class _Timecard extends StatelessWidget {
  const _Timecard();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return ScenePage(
      top: const SceneSlot(
        id: 'top',
        child: AuraTopNav(
          title: 'Timecard',
          initials: 'JO',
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
          const SceneSlot(
            id: 'rail',
            child: AuraChipRail(
              kicker: 'To follow up',
              onTap: _tap,
              items: <AuraChipRailItem>[
                AuraChipRailItem(label: 'Missing clock out', icon: AuraIconName.punchClock),
                AuraChipRailItem(label: 'Late start', icon: AuraIconName.clock),
                AuraChipRailItem(label: 'No break', icon: AuraIconName.clock),
                AuraChipRailItem(label: 'Thursday note', icon: AuraIconName.calendar),
              ],
            ),
          ).fullBleed(),
          SceneSlot(
            id: 'action',
            child: AuraActionRow(
              kicker: 'Last week',
              title: 'Sign off last week',
              sub: '37:45 worked. Your manager is waiting.',
              cta: 'Submit',
              icon: AuraIconName.calendar,
              art: AuraActionRowArt.calendar,
              variant: AuraActionRowVariant.card,
              onPressed: _none,
            ),
          ),
          const SceneSlot(
            id: 'heading',
            child: AuraSectionHeader(label: 'This week', level: AuraSectionHeaderLevel.h2),
          ),
          SceneSlot(id: 'timeline', child: _week()).fullBleed(),
          Align(
            alignment: AlignmentDirectional.centerStart,
            child: const SceneSlot(
              id: 'link',
              child: AuraTextButton(
                label: 'See earlier weeks',
                trailingIcon: AuraIconName.chevron,
                onPressed: _none,
              ),
            ),
          ),
          const SceneSlot(
            id: 'record',
            child: AuraActionRow(
              kicker: 'Done',
              title: 'Week of Dec 2 signed off',
              sub: '40:00 worked. Approved on Monday.',
              cta: 'Undo',
              tone: AuraActionRowTone.settled,
              actionStyle: AuraActionRowActionStyle.text,
              onPressed: _none,
            ),
          ).fullBleed(),
          const SceneSlot(
            id: 'coming',
            child: AuraSectionHeader(label: 'Coming up', level: AuraSectionHeaderLevel.h2),
          ),
          _Coming(
            first: const SceneSlot(
              id: 'date',
              child: AuraDateBlock(dow: 'Sat', date: 14, time: AuraDateBlockTime.future),
            ),
            gap: aura.spacing.s5,
          ).fullBleed(),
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

AuraSemanticValue _time(String shown, String spoken) => AuraSemanticValue(
  visibleText: shown,
  spokenText: spoken,
  direction: AuraSemanticValueDirection.isolated,
  kind: AuraSemanticValueKind.temporal,
  isolatedTextDirection: TextDirection.ltr,
);

AuraTimelineEntry _shift(String title, String range, String spokenRange, String hours, String spokenHours) =>
    AuraTimelineEntry(
      title: title,
      semanticSubtitle: _time(range, spokenRange),
      semanticValue: _time(hours, spokenHours),
      onTap: _none,
    );

Widget _week() => AuraTimeline(
  days: <AuraTimelineDay>[
    AuraTimelineDay(
      dow: 'Mon',
      date: 9,
      entries: <AuraTimelineEntry>[
        _shift('Front desk', '8:00 AM–4:30 PM', '8:00 AM to 4:30 PM', '8:30', '8 hours 30 minutes'),
      ],
    ),
    AuraTimelineDay(
      dow: 'Tue',
      date: 10,
      attention: true,
      entries: <AuraTimelineEntry>[
        _shift('Front desk', '8:41 AM–3:58 PM', '8:41 AM to 3:58 PM', '7:17', '7 hours 17 minutes'),
      ],
    ),
    AuraTimelineDay(
      dow: 'Wed',
      date: 11,
      time: AuraDateBlockTime.today,
      entries: <AuraTimelineEntry>[
        _shift('Front desk', '8:02 AM–now', '8:02 AM to now', '4:20', '4 hours 20 minutes'),
      ],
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

/// Days still to come: a date block, what is planned, and the place.
class _Coming extends StatelessWidget {
  const _Coming({required this.first, required this.gap});

  final Widget first;
  final double gap;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double side = aura.spacing.padScreen;
    Widget row(Widget block, String title, String detail) => Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: side, vertical: aura.spacing.s2),
      child: Row(
        spacing: gap,
        children: <Widget>[
          block,
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: aura.spacing.s1,
              children: <Widget>[
                Text(title, style: aura.typography.label(color: aura.colors.ink.primary)),
                Text(detail, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
              ],
            ),
          ),
        ],
      ),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        row(first, 'Day off', 'Back on Monday'),
        row(
          const AuraDateBlock(dow: 'Mon', date: 16, time: AuraDateBlockTime.future),
          'Front desk',
          '8:00 AM to 4:30 PM',
        ),
        row(
          const AuraDateBlock(dow: 'Tue', date: 17, time: AuraDateBlockTime.future),
          'Front desk',
          '8:00 AM to 4:30 PM',
        ),
      ],
    );
  }
}
