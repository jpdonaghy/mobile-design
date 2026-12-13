import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The Time off feature's main screen: someone's balances as of a day they pick, one bar split
/// by each kind of leave with its hours under it, the card that starts a request, and the span
/// of their request history.
final Scene scene = Scene(
  id: 'time-off-balances',
  name: 'Time off, balances',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'heading', component: 'section-header'),
    (id: 'as-of', component: 'sequence-rail'),
    (id: 'request', component: 'action-row'),
    (id: 'history-heading', component: 'section-header'),
    (id: 'history', component: 'range-picker'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const TimeOffBalancesPage(),
);

void _none() {}

void _pick(String _) {}

void _moved((double, double) _) {}

/// One kind of leave: its name, the hours left, and which of the chart colours it takes.
typedef _Kind = ({String name, String hours, int hoursLeft, Color Function(AuraChartsCategoricalColors) color});

final List<_Kind> _kinds = <_Kind>[
  (name: 'Vacation', hours: '96 hours', hoursLeft: 96, color: (AuraChartsCategoricalColors c) => c.series1),
  (name: 'Jury duty', hours: '80 hours', hoursLeft: 80, color: (AuraChartsCategoricalColors c) => c.series2),
  (name: 'Sick', hours: '56 hours', hoursLeft: 56, color: (AuraChartsCategoricalColors c) => c.series3),
  (name: 'Bereavement', hours: '40 hours', hoursLeft: 40, color: (AuraChartsCategoricalColors c) => c.series4),
  (name: 'Volunteer service', hours: '16 hours', hoursLeft: 16, color: (AuraChartsCategoricalColors c) => c.series5),
];

/// The request history's steps: a year either side of Dec 10 2026, three months apart.
const Map<int, String> _historyDates = <int, String>{
  -12: 'Dec 10, 2025',
  -9: 'Mar 10',
  -6: 'Jun 10',
  -3: 'Sep 10',
  0: 'Dec 10',
  3: 'Mar 10, 2027',
  6: 'Jun 10, 2027',
  9: 'Sep 10, 2027',
  12: 'Dec 10, 2027',
};

const Map<int, String> _historyNames = <int, String>{
  -12: '−1 year',
  -6: '−6 months',
  6: '+6 months',
  12: '+1 year',
};

/// The whole screen. Other scenes may draw it again behind a sheet or a page, as a picture with
/// no places of its own ([slotted] false), so it is public.
class TimeOffBalancesPage extends StatelessWidget {
  const TimeOffBalancesPage({super.key, this.slotted = true});

  /// Whether each component stands in its slot. False behind another scene's overlay.
  final bool slotted;

  @override
  Widget build(BuildContext context) {
    const Widget top = AuraTopNav(
      title: 'Time off',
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
    const Widget heading = AuraSectionHeader(label: 'Balances as of', level: AuraSectionHeaderLevel.h2);
    final Widget asOf = AuraSequenceRail<String>(
      items: const <AuraSequenceItem<String>>[
        AuraSequenceItem<String>(id: 'today', kicker: 'Today', label: 'Dec 10'),
        AuraSequenceItem<String>(id: 'year-end', kicker: 'Year end', label: 'Dec 31'),
        AuraSequenceItem<String>(id: 'custom', kicker: 'Custom', label: 'Choose date'),
      ],
      selectedId: 'today',
      onSelected: _pick,
      semanticLabel: 'Balances as of',
    );
    const Widget request = AuraActionRow(
      title: 'Request time off',
      sub: 'Choose your dates and ask for time away.',
      cta: 'Start',
      icon: AuraIconName.calendar,
      art: AuraActionRowArt.calendar,
      variant: AuraActionRowVariant.compact,
      onPressed: _none,
    );
    const Widget historyHeading = AuraSectionHeader(label: 'Request history', level: AuraSectionHeaderLevel.h2);
    final Widget history = AuraRangePicker(
      stops: <AuraRangeStop>[
        for (int m = -12; m <= 12; m += 3) AuraRangeStop(value: m.toDouble(), label: _historyNames[m]),
      ],
      values: (-3, 6),
      anchor: const AuraRangeAnchor(value: 0, label: 'Today'),
      format: (double v) => _historyDates[v.round()] ?? '',
      startLabel: 'From',
      endLabel: 'To',
      showStopLabels: true,
      showReadouts: false,
      onChanged: _moved,
    );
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
        children: <Widget>[
          if (slotted) const SceneSlot(id: 'heading', child: heading) else heading,
          (slotted ? SceneSlot(id: 'as-of', child: asOf) : asOf).fullBleed(),
          const _BalanceBar(),
          const _Kinds(),
          if (slotted) const SceneSlot(id: 'request', child: request) else request,
          if (slotted) const SceneSlot(id: 'history-heading', child: historyHeading) else historyHeading,
          if (slotted) SceneSlot(id: 'history', child: history) else history,
        ],
      ),
      bar: slotted ? const SceneSlot(id: 'bottom', child: bottom) : bottom,
    );
  }
}

/// The hours left of every kind, as one bar cut in proportion. No Aura component draws a bar of
/// several parts; this one is a progress bar's standard track, in the chart colours.
class _BalanceBar extends StatelessWidget {
  const _BalanceBar();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double height = aura.spacing.progressBarTrackHeight;
    return ExcludeSemantics(
      child: SizedBox(
        height: height,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          spacing: aura.spacing.s1 / 2,
          children: <Widget>[
            for (final _Kind kind in _kinds)
              Expanded(
                flex: kind.hoursLeft,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: kind.color(aura.colors.charts.categorical),
                    borderRadius: BorderRadius.circular(height / 2),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Each kind of leave with its colour and its hours: the bar's key. A definition row is the
/// nearest Aura row, but it is a full row of facts (56 tall, no mark of colour); the key is
/// lighter, so it is laid out here from the theme's text styles.
class _Kinds extends StatelessWidget {
  const _Kinds();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (final _Kind kind in _kinds)
          MergeSemantics(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: s.s2),
              child: Row(
                spacing: s.s3,
                children: <Widget>[
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: kind.color(aura.colors.charts.categorical),
                      shape: BoxShape.circle,
                    ),
                    child: SizedBox.square(dimension: s.badgeDotLarge),
                  ),
                  Expanded(
                    child: Text(kind.name, style: aura.typography.body(color: aura.colors.ink.primary)),
                  ),
                  Text(kind.hours, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
