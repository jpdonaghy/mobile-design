import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/persona.dart';
import '../src/scene.dart';

/// The Time feature's dashboard two minutes into the persona's shift, on the clock: two
/// shortcuts, where they work and how long until their meal, the day as planned, the pay
/// periods, a running clock floating over the page and the app's navigation. The place, the
/// hours and the periods are the persona's.
final Scene scene = Scene(
  id: 'time-dashboard',
  name: 'Time dashboard',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'links', component: 'quick-links'),
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-value'),
    (id: 'view', component: 'segmented-control'),
    (id: 'punches', component: 'step-indicator'),
    (id: 'heading', component: 'section-header'),
    (id: 'periods', component: 'sequence-rail'),
    (id: 'fab', component: 'fab'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _Dashboard(),
);

void _none() {}

void _pick(String _) {}

void _period(int _) {}

class _Dashboard extends StatelessWidget {
  const _Dashboard();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Time',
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
      ),
    ),
    page: AuraScreen(
      fab: const SceneSlot(id: 'fab', child: _Clock()),
      children: <Widget>[
        const SceneSlot(id: 'links', child: _Links()).fullBleed(),
        const _Where(),
        const _Until(),
        const SceneSlot(id: 'view', child: _View()),
        SceneSlot(id: 'punches', child: _punches()),
        const SceneSlot(
          id: 'heading',
          child: AuraSectionHeader(
            label: 'Pay periods',
            level: AuraSectionHeaderLevel.h2,
            actions: AuraSectionHeaderActions(
              items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'All periods', onPressed: _none)],
            ),
          ),
        ),
        SceneSlot(id: 'periods', child: _periods()).fullBleed(),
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

/// Two places to go from here: yesterday's punch to fix, and the timecard to sign.
class _Links extends StatelessWidget {
  const _Links();

  @override
  Widget build(BuildContext context) => const AuraQuickLinks(
    semanticLabel: 'Time shortcuts',
    links: <AuraQuickLink>[
      AuraQuickLink(
        label: 'Missed punches',
        icon: AuraIconName.clock,
        count: 1,
        semanticLabel: 'Missed punches, 1 to fix',
        onTap: _none,
      ),
      AuraQuickLink(label: 'Approve timecard', icon: AuraIconName.checkCircle, onTap: _none),
    ],
  );
}

/// On the clock, and where.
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
          child: AuraBadge(label: 'On the clock', tone: AuraBadgeTone.success, dot: true, size: AuraBadgeSize.md),
        ),
        Flexible(
          child: Text(
            Persona.location,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: aura.typography.label(color: aura.colors.ink.primary),
          ),
        ),
      ],
    );
  }
}

/// How long until the meal break, and when it starts: noon, from two minutes past nine.
class _Until extends StatelessWidget {
  const _Until();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: aura.spacing.s2,
      children: <Widget>[
        const SceneSlot(
          id: 'big',
          child: AuraBigValue(value: _Time('2h 58m', '2 hours 58 minutes')),
        ),
        Text('Until meal · ${Persona.clock(12)}', style: aura.typography.body(color: aura.colors.ink.secondary)),
      ],
    );
  }
}

/// The day as planned, or as it was punched.
class _View extends StatelessWidget {
  const _View();

  @override
  Widget build(BuildContext context) => AuraSegmentedControl(
    segments: const <AuraSegmentedControlSegment>[
      AuraSegmentedControlSegment(id: 'schedule', label: 'Schedule'),
      AuraSegmentedControlSegment(id: 'recorded', label: 'Recorded'),
    ],
    value: 'schedule',
    onChange: _pick,
    semanticLabel: 'Show the day',
  );
}

/// Today's shift: in, now, the meal, the break and out, with now as the step it has reached.
Widget _punches() {
  final Shift shift = Persona.shiftOn(Persona.today)!;
  return AuraStepIndicator(
    layout: AuraStepLayout.list,
    semanticLabel: 'Today',
    announce: false,
    currentIndex: 1,
    steps: <AuraStep>[
      AuraStep(label: 'In', status: Persona.clock(shift.from)),
      const AuraStep(label: 'Now', status: Persona.now),
      const AuraStep(label: Persona.meal, status: Persona.mealTimes),
      const AuraStep(label: Persona.rest, status: Persona.restTimes),
      AuraStep(label: 'Out', status: Persona.clock(shift.to)),
    ],
  );
}

/// Three pay periods, the current one chosen.
Widget _periods() => AuraSequenceRail<int>(
  items: <AuraSequenceItem<int>>[
    for (final (int n, String name) in const <(int, String)>[
      (-1, 'Last period'),
      (0, 'Current period'),
      (1, 'Next period'),
    ])
      AuraSequenceItem<int>(id: n, kicker: name, label: Persona.range(Persona.period(n))),
  ],
  selectedId: 0,
  onSelected: _period,
  semanticLabel: 'Pay periods',
  positionLabelBuilder: (int index, int count) => '${index + 1} of $count',
);

/// A span of time, drawn left to right in either reading direction and spoken in words.
class _Time extends AuraSemanticValue {
  const _Time(String shown, String spoken)
    : super(
        visibleText: shown,
        spokenText: spoken,
        direction: AuraSemanticValueDirection.isolated,
        kind: AuraSemanticValueKind.temporal,
        isolatedTextDirection: TextDirection.ltr,
      );
}

/// The running clock, drawn still: a live dot and the time on the clock so far.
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
      label: '2m',
      semanticLabel: 'On the clock, 2 minutes',
      onPressed: _none,
    );
  }
}
