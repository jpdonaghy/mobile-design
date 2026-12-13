import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The page where someone clocks in: not clocked in yet, the time to start, a slide to begin,
/// what is planned for today, where they work, and the app's navigation.
final Scene scene = Scene(
  id: 'clock',
  name: 'Clock',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'status', component: 'badge'),
    (id: 'big', component: 'big-value'),
    (id: 'slide', component: 'slide-confirm'),
    (id: 'heading', component: 'section-header'),
    (id: 'today', component: 'list'),
    (id: 'where', component: 'section-header'),
    (id: 'place', component: 'list-row'),
    (id: 'float', component: 'contrast-chip'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _Clock(),
);

void _none() {}

void _pick(String _) {}

void _confirm(int _) {}

class _Clock extends StatelessWidget {
  const _Clock();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Clock',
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
      fab: const SceneSlot(id: 'float', child: _Chip()),
      children: <Widget>[
        const Align(
          alignment: AlignmentDirectional.centerStart,
          child: SceneSlot(
            id: 'status',
            child: AuraBadge(
              label: 'Off the clock',
              tone: AuraBadgeTone.neutral,
              dot: true,
              size: AuraBadgeSize.md,
            ),
          ),
        ),
        const SceneSlot(
          id: 'big',
          child: AuraBigValue(
            value: AuraSemanticValue(
              visibleText: 'Not clocked in',
              spokenText: 'Not clocked in',
              direction: AuraSemanticValueDirection.contextual,
              kind: AuraSemanticValueKind.status,
            ),
          ),
        ),
        const _Note(),
        const SceneSlot(
          id: 'slide',
          child: AuraSlideConfirm<int>(
            model: AuraSlideConfirmModel<int>(
              value: 1,
              slideLabel: 'Slide to clock in',
              recordLabel: 'Records 8:02 AM',
              semanticLabel: 'Clock in',
            ),
            onConfirm: _confirm,
          ),
        ),
        const SceneSlot(
          id: 'heading',
          child: AuraSectionHeader(label: 'Today', level: AuraSectionHeaderLevel.h2),
        ),
        const SceneSlot(id: 'today', child: _Today()).fullBleed(),
        const SceneSlot(
          id: 'where',
          child: AuraSectionHeader(label: 'Where you work', level: AuraSectionHeaderLevel.h2),
        ),
        const SceneSlot(
          id: 'place',
          child: AuraListRow(
            icon: AuraIconName.location,
            title: 'Harbour Street depot',
            subtitle: 'Main site',
            onTap: _none,
            last: true,
          ),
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

/// The line under the big value.
class _Note extends StatelessWidget {
  const _Note();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Text(
      'Your shift starts at 8:00 AM',
      style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
    );
  }
}

/// Today as planned: start, break and end.
class _Today extends StatelessWidget {
  const _Today();

  @override
  Widget build(BuildContext context) => const AuraList(
    groups: <AuraListGroup>[
      AuraListGroup(
        entries: <Widget>[
          AuraListRow(title: 'Planned start', right: '8:00 AM', showChevron: false),
          AuraListRow(title: 'Break', right: '12:00 PM', showChevron: false),
          AuraListRow(title: 'Planned end', right: '4:30 PM', showChevron: false, last: true),
        ],
      ),
    ],
  );
}

/// A pill floating over the page: where they are in their day. A dot and two short words, which
/// is what fits the pill's 2.5 circles after a dot (fab.md, Content guidelines).
class _Chip extends StatelessWidget {
  const _Chip();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double glyph = AuraFab.glyphOf(context);
    return AuraFab.pill(
      leading: SizedBox.square(
        dimension: glyph,
        child: Center(
          child: DecoratedBox(
            decoration: BoxDecoration(color: aura.colors.contrast.muted, shape: BoxShape.circle),
            child: SizedBox.square(dimension: aura.spacing.s3),
          ),
        ),
      ),
      label: 'Off shift',
      onPressed: _none,
    );
  }
}
