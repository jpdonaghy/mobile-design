import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// Someone's time off balances: the days they have left, what is left of each kind of leave,
/// the facts of the year, the next time off they have booked, and the app's navigation.
final Scene scene = Scene(
  id: 'time-off',
  name: 'Time off',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'ring', component: 'progress-ring'),
    (id: 'heading', component: 'section-header'),
    (id: 'bar', component: 'progress-bar'),
    (id: 'facts', component: 'group'),
    (id: 'fact', component: 'definition-row'),
    (id: 'next', component: 'card'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _TimeOff(),
);

void _none() {}

void _pick(String _) {}

class _TimeOff extends StatelessWidget {
  const _TimeOff();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Time off',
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
      children: <Widget>[
        const _Summary(),
        const SceneSlot(
          id: 'heading',
          child: AuraSectionHeader(label: 'Your leave', level: AuraSectionHeaderLevel.h2),
        ),
        const _Leave(name: 'Holiday', left: '12 days left', value: 0.52, first: true),
        const _Leave(name: 'Sick', left: '8 days left', value: 0.2),
        const _Leave(name: 'Personal', left: '2 days left', value: 0.6),
        SceneSlot(id: 'facts', child: _facts()).fullBleed(),
        const SceneSlot(id: 'next', child: _Next()),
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

/// The ring with the days left in its middle, and a line beside it.
class _Summary extends StatelessWidget {
  const _Summary();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Row(
      spacing: aura.spacing.s4,
      children: <Widget>[
        SceneSlot(
          id: 'ring',
          child: AuraProgressRing(
            value: 58,
            size: 120,
            semanticLabel: 'Time off left',
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                Text('22', style: aura.typography.title(color: aura.colors.ink.primary)),
                Text('days left', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
              ],
            ),
          ),
        ),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: aura.spacing.s1,
            children: <Widget>[
              Text('Time off this year', style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
              Text(
                'You have used 16 of 38 days.',
                style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

/// One kind of leave: its name, what is left, and a bar.
class _Leave extends StatelessWidget {
  const _Leave({required this.name, required this.left, required this.value, this.first = false});

  final String name, left;
  final double value;
  final bool first;

  @override
  Widget build(BuildContext context) {
    final Widget bar = AuraProgressBar(value: value, label: name, valueText: left);
    return first ? SceneSlot(id: 'bar', child: bar) : bar;
  }
}

/// The facts of the year, under a heading kept close to them.
Widget _facts() => AuraGroup(
  header: const AuraSectionHeader(label: 'This year'),
  children: <Widget>[
    Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: const <Widget>[
        AuraDefinitionRow(term: 'Earned', value: '30 days'),
        AuraDefinitionRow(term: 'Taken', value: '16 days'),
        AuraDefinitionRow(term: 'Booked', value: '4 days'),
        SceneSlot(
          id: 'fact',
          child: AuraDefinitionRow(term: 'Carried over', value: '8 days', last: true),
        ),
      ],
    ).fullBleed(),
  ],
);

/// The next time off they have booked.
class _Next extends StatelessWidget {
  const _Next();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return AuraCard(
      semanticLabel: 'Next time off, Dec 22 to 24',
      onTap: _none,
      child: Row(
        spacing: aura.spacing.s3,
        children: <Widget>[
          AuraIcon(name: AuraIconName.calendar, color: aura.colors.ink.secondary),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: aura.spacing.s1,
              children: <Widget>[
                Text('Next time off', style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
                Text(
                  'Dec 22 to 24, 3 days',
                  style: aura.typography.bodyStrong(color: aura.colors.ink.primary),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
