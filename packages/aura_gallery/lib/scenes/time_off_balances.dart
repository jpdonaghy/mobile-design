import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Time off feature's main screen: someone's balances as of a day they pick, one bar split
/// by each kind of leave with its hours under it, the card that starts a request, and their
/// request history: a span of time to look across, and the requests that fall in it, day by
/// day. The leave and the requests are the persona's.
///
/// Shown plain, the span answers: a wider or a narrower one, and the requests under it follow.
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
    (id: 'requests', component: 'timeline'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  live: const <String>['history'],
  builder: (BuildContext context) => const _Chosen(),
);

/// A host comparing the two feature screens can link Start to the request
/// scene. Plain gallery specimens keep only the history range interactive.
Scene linkedBalances(VoidCallback onRequest) => Scene(
  id: scene.id,
  name: scene.name,
  slots: scene.slots,
  live: [...scene.live, 'request'],
  builder: (_) => _Chosen(onRequest: onRequest),
);

/// The span of the request history a page starts on, in months either side of today.
const (double, double) timeOffSpan = (-3, 6);

/// The page with its span held, so the scene's live place has something to change.
class _Chosen extends StatefulWidget {
  const _Chosen({this.onRequest});

  final VoidCallback? onRequest;

  @override
  State<_Chosen> createState() => _ChosenState();
}

class _ChosenState extends State<_Chosen> {
  (double, double) _span = timeOffSpan;

  @override
  Widget build(BuildContext context) => TimeOffBalancesPage(
    span: _span,
    request: widget.onRequest == null
        ? null
        : SceneSlot(id: 'request', child: TimeOffStart(onPressed: widget.onRequest)),
    onSpan: ((double, double) span) => setState(() => _span = span),
  );
}

void _none() {}

void _pick(String _) {}

void _moved((double, double) _) {}

/// The chart colour a kind of leave takes, by its place in the persona's list.
Color _colorOf(AuraChartsCategoricalColors colors, int index) => switch (index) {
  0 => colors.series1,
  1 => colors.series2,
  2 => colors.series3,
  3 => colors.series4,
  _ => colors.series5,
};

/// The names under the history's steps: a year either side of today, three months apart.
const Map<int, String> _spanNames = <int, String>{
  -12: '−1 year',
  -6: '−6 months',
  6: '+6 months',
  12: '+1 year',
};

/// A step of the history's span as a date: with its year when that is not this one.
String _spanDate(double months) {
  final DateTime day = Persona.monthsOn(months.round());
  return day.year == Persona.today.year ? Persona.day(day) : Persona.dated(day);
}

/// The card that starts a request. By itself it is a picture.
class TimeOffStart extends StatelessWidget {
  const TimeOffStart({super.key, this.onPressed});

  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => AuraActionRow(
    title: 'Request time off',
    sub: 'Choose your dates and ask for time away.',
    cta: 'Start',
    icon: AuraIconName.calendar,
    art: AuraActionRowArt.calendar,
    variant: AuraActionRowVariant.compact,
    onPressed: onPressed ?? _none,
  );
}

/// The whole screen. Other scenes may draw it again behind a sheet or a page, as a picture with
/// no places of its own ([slotted] false), so it is public.
///
/// By itself it is a picture: the span it starts on, and nothing answers. Whoever holds the span
/// hands it in ([span]) and hears of a move, and the requests under it follow.
class TimeOffBalancesPage extends StatelessWidget {
  const TimeOffBalancesPage({
    super.key,
    this.slotted = true,
    this.span = timeOffSpan,
    this.onSpan,
    this.sent = const <TimeOffLine>[],
    this.newest,
    this.request,
    this.places,
  });

  /// Whether each component stands in its slot. False behind another scene's overlay.
  final bool slotted;

  /// The span of the history shown, in months either side of today.
  final (double, double) span;
  final ValueChanged<(double, double)>? onSpan;

  /// The days of a request made on the page it stands behind, once it has been sent: they are
  /// in the history with the persona's own, waiting.
  final List<TimeOffLine> sent;

  /// The first day of the request sent last, one of [sent]: what [places] brings into view.
  final TimeOffLine? newest;

  /// What stands in place of the page's own card that starts a request: another scene's own.
  final Widget? request;

  /// Finds the bar, the history and [newest] in it, for a scene that brings them into view.
  final TimeOffPlaces? places;

  @override
  Widget build(BuildContext context) {
    const Widget top = AuraTopNav(
      title: 'Time off',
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
    const Widget heading = AuraSectionHeader(label: 'Balances as of', level: AuraSectionHeaderLevel.h2);
    final Widget asOf = AuraSequenceRail<String>(
      items: <AuraSequenceItem<String>>[
        AuraSequenceItem<String>(id: 'today', kicker: 'Today', label: Persona.day(Persona.today)),
        const AuraSequenceItem<String>(id: 'year-end', kicker: 'Year end', label: 'Dec 31'),
        const AuraSequenceItem<String>(id: 'custom', kicker: 'Custom', label: 'Choose date'),
      ],
      selectedId: 'today',
      onSelected: _pick,
      semanticLabel: 'Balances as of',
    );
    const Widget start = TimeOffStart();
    final Widget historyHeading = AuraSectionHeader(
      key: places?._history,
      label: 'Request history',
      level: AuraSectionHeaderLevel.h2,
    );
    final Widget history = AuraRangePicker(
      stops: <AuraRangeStop>[
        for (int m = -12; m <= 12; m += 3) AuraRangeStop(value: m.toDouble(), label: _spanNames[m]),
      ],
      values: span,
      anchor: const AuraRangeAnchor(value: 0, label: 'Today'),
      format: _spanDate,
      startLabel: 'From',
      endLabel: 'To',
      showStopLabels: true,
      showReadouts: false,
      onChanged: onSpan ?? _moved,
    );
    final List<TimeOffLine> shown = _shown(span, sent);
    final Widget requests = _requests(shown, newest: newest, mark: places?._newest);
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
      top: slotted ? const SceneSlot(id: 'top', child: top) : KeyedSubtree(key: places?._top, child: top),
      page: AuraScreen(
        children: <Widget>[
          if (slotted) const SceneSlot(id: 'heading', child: heading) else heading,
          (slotted ? SceneSlot(id: 'as-of', child: asOf) : asOf).fullBleed(),
          const _BalanceBar(),
          const _Kinds(),
          request ?? (slotted ? const SceneSlot(id: 'request', child: start) : start),
          if (slotted) SceneSlot(id: 'history-heading', child: historyHeading) else historyHeading,
          if (slotted) SceneSlot(id: 'history', child: history) else history,
          // Other requests come in as a narrowed list does: the old ones go first.
          AuraSwap(
            sortValue: span.$1 + span.$2 + sent.length / 100,
            child: KeyedSubtree(
              key: ValueKey<String>(shown.map((TimeOffLine r) => '${Persona.dated(r.day)} ${r.kind} ${r.part}').join()),
              child: slotted ? SceneSlot(id: 'requests', child: requests) : requests,
            ),
          ).fullBleed(),
        ],
      ),
      bar: slotted ? const SceneSlot(id: 'bottom', child: bottom) : bottom,
    );
  }
}

/// Finds the page's bar, its history's heading and the request sent last, so a scene that
/// stands the page behind something can bring the history into view when that goes.
class TimeOffPlaces {
  final GlobalKey _top = GlobalKey(debugLabel: 'time off bar');
  final GlobalKey _history = GlobalKey(debugLabel: 'time off history');
  final GlobalKey _newest = GlobalKey(debugLabel: 'time off newest request');

  /// Scrolls the page until the request sent last stands a third of the way down from the bar,
  /// clear of a toast at the foot; where the history does not show it, until the history's
  /// heading stands just under the bar. Either way, as near as the page's end allows.
  void showSent({required Duration duration, required Curve curve}) {
    final BuildContext? newest = _newest.currentContext;
    final BuildContext? mark = newest ?? _history.currentContext, top = _top.currentContext;
    if (mark == null || top == null) return;
    final ScrollableState page = Scrollable.of(mark);
    final RenderObject? view = page.context.findRenderObject();
    final RenderObject? marked = mark.findRenderObject(), bar = top.findRenderObject();
    if (view is! RenderBox || marked is! RenderBox || bar is! RenderBox) return;
    // All measured in the page's own box, so a phone drawn smaller than life changes nothing.
    final double under = bar.localToGlobal(Offset(0, bar.size.height), ancestor: view).dy;
    final double at = marked.localToGlobal(Offset.zero, ancestor: view).dy;
    final double want = newest == null ? under : under + (view.size.height - under) / 3;
    final ScrollPosition position = page.position;
    final double to = (position.pixels + at - want).clamp(position.minScrollExtent, position.maxScrollExtent);
    if (duration == Duration.zero) {
      position.jumpTo(to);
    } else {
      position.animateTo(to, duration: duration, curve: curve);
    }
  }
}

/// One day of a request as the history shows it: the day, the kind of leave, how much of the
/// day in words, the hours it counts for where they are known, and whether it is approved yet.
typedef TimeOffLine = ({DateTime day, String kind, String part, int? hours, bool approved});

/// The days the history shows: those the persona asked for before, each a full day, and those
/// just [sent], that fall inside [span]. The earliest first.
List<TimeOffLine> _shown((double, double) span, List<TimeOffLine> sent) {
  final List<TimeOffLine> all = <TimeOffLine>[
    for (final TimeOff past in Persona.timeOff)
      (day: past.day, kind: past.kind, part: 'Full day', hours: past.hours, approved: past.approved),
    ...sent,
  ]..sort((TimeOffLine a, TimeOffLine b) => a.day.compareTo(b.day));
  return <TimeOffLine>[
    for (final TimeOffLine line in all)
      if (Persona.monthsFrom(line.day) >= span.$1 && Persona.monthsFrom(line.day) <= span.$2) line,
  ];
}

/// Requests day by day, the first of each month under its name. A day asked for twice is one
/// day with both under it. The badge of [newest], the first time it comes, carries [mark].
Widget _requests(List<TimeOffLine> shown, {TimeOffLine? newest, Key? mark}) {
  if (shown.isEmpty) return const AuraList(groups: <AuraListGroup>[], emptyLabel: 'No requests');
  final int marked = newest == null ? -1 : shown.indexOf(newest);
  final List<DateTime> days = <DateTime>[
    for (final (int i, TimeOffLine line) in shown.indexed)
      if (i == 0 || line.day != shown[i - 1].day) line.day,
  ];
  bool opens(int i) => i == 0 || days[i].month != days[i - 1].month || days[i].year != days[i - 1].year;
  return AuraTimeline(
    days: <AuraTimelineDay>[
      for (final (int i, DateTime day) in days.indexed)
        AuraTimelineDay(
          dow: Persona.dow(day),
          date: day.day,
          monthKicker: opens(i) ? Persona.month(day) : null,
          time: Persona.timeOf(day),
          entries: <AuraTimelineEntry>[
            for (final (int n, TimeOffLine line) in shown.indexed)
              if (line.day == day)
                AuraTimelineEntry(
                  title: line.kind,
                  subtitle: line.part,
                  badge: line.approved
                      ? const AuraBadge(label: 'Approved', tone: AuraBadgeTone.success)
                      : AuraBadge(key: n == marked ? mark : null, label: 'Pending', tone: AuraBadgeTone.warning),
                  value: switch (line.hours) {
                    final int hours => Persona.hours(hours),
                    null => null,
                  },
                  onTap: _none,
                ),
          ],
        ),
    ],
  );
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
            for (final (int i, Leave kind) in Persona.leave.indexed)
              Expanded(
                flex: kind.hours,
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: _colorOf(aura.colors.charts.categorical, i),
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
        for (final (int i, Leave kind) in Persona.leave.indexed)
          MergeSemantics(
            child: Padding(
              padding: EdgeInsets.symmetric(vertical: s.s2),
              child: Row(
                spacing: s.s3,
                children: <Widget>[
                  DecoratedBox(
                    decoration: BoxDecoration(
                      color: _colorOf(aura.colors.charts.categorical, i),
                      shape: BoxShape.circle,
                    ),
                    child: SizedBox.square(dimension: s.badgeDotLarge),
                  ),
                  Expanded(
                    child: Text(kind.name, style: aura.typography.body(color: aura.colors.ink.primary)),
                  ),
                  Text('${kind.hours} hours', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
