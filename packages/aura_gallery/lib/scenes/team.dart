import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// A manager's page for their team, with more of the list still on its way: sections, a search,
/// people with their roles and a status, three rows still loading, a spinner where more is being
/// fetched, and the app's navigation.
final Scene scene = Scene(
  id: 'team',
  name: 'Team',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'tabs', component: 'tabs'),
    (id: 'search', component: 'search-field'),
    (id: 'chip', component: 'chip'),
    (id: 'cover', component: 'list-row'),
    (id: 'avatar', component: 'avatar'),
    (id: 'status', component: 'badge'),
    (id: 'loading', component: 'skeleton'),
    (id: 'more', component: 'spinner'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _Team(),
);

void _none() {}

void _pick(String _) {}

class _Team extends StatelessWidget {
  const _Team();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Team',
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
      padTop: 0,
      children: <Widget>[
        SceneSlot(
          id: 'tabs',
          child: AuraTabs(
            items: const <AuraTabsItem>[
              AuraTabsItem(id: 'people', label: 'People'),
              AuraTabsItem(id: 'shifts', label: 'Shifts'),
              AuraTabsItem(id: 'requests', label: 'Requests', count: 3),
            ],
            value: 'people',
            onChange: _pick,
            semanticLabel: 'Team sections',
          ),
        ).fullBleed(),
        const SceneSlot(id: 'search', child: _Search()),
        const _Filters(),
        const SceneSlot(
          id: 'cover',
          child: AuraListRow(
            title: 'Shifts to cover',
            subtitle: 'This week',
            icon: AuraIconName.calendar,
            right: '3',
            onTap: _none,
          ),
        ).fullBleed(),
        const _People().fullBleed(),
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
        active: 'team',
        onSelect: _pick,
        onConfigTap: _none,
      ),
    ),
  );
}

/// The search field narrows the list below it. It needs a controller of its own.
class _Search extends StatefulWidget {
  const _Search();

  @override
  State<_Search> createState() => _SearchState();
}

class _SearchState extends State<_Search> {
  final TextEditingController _controller = TextEditingController();

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AuraSearchField(
    controller: _controller,
    semanticLabel: 'Search the team',
    placeholder: 'Search people',
    clearSemanticLabel: 'Clear',
  );
}

/// Filters for the list below: who is at work, who is away. The first is on.
class _Filters extends StatelessWidget {
  const _Filters();

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    return Wrap(
      spacing: s.s2,
      // Rows of pills 12 apart: the chips' tap areas touch.
      runSpacing: 0,
      children: const <Widget>[
        SceneSlot(
          id: 'chip',
          child: AuraChip(label: 'Clocked in', active: true, onTap: _none),
        ),
        AuraChip(label: 'On leave', active: false, onTap: _none),
        AuraChip(label: 'Off today', active: false, onTap: _none),
      ],
    );
  }
}

class _People extends StatelessWidget {
  const _People();

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        const _Person(name: 'Maya Okafor', role: 'Shift lead', initials: 'MO', slotted: true),
        const _Person(
          name: 'Tomas Berg',
          role: 'Loading bay',
          initials: 'TB',
          badge: SceneSlot(
            id: 'status',
            child: AuraBadge(label: 'On leave', tone: AuraBadgeTone.warning, dot: true),
          ),
        ),
        const _Person(
          name: 'Lena Voss',
          role: 'Driver',
          initials: 'LV',
          badge: AuraBadge(label: 'Clocked in', tone: AuraBadgeTone.success, dot: true),
        ),
        const _Loading(),
        Padding(
          padding: EdgeInsets.symmetric(vertical: s.s4),
          child: const Center(
            child: SceneSlot(id: 'more', child: _More()),
          ),
        ),
      ],
    );
  }
}

/// One person: initials, name, role, and for some a status.
class _Person extends StatelessWidget {
  const _Person({
    required this.name,
    required this.role,
    required this.initials,
    this.badge,
    this.slotted = false,
  });

  final String name, role, initials;
  final bool slotted;
  final Widget? badge;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    return DecoratedBox(
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: aura.colors.hairlines.line)),
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen, vertical: s.s3),
        child: Row(
          spacing: s.s3,
          children: <Widget>[
            if (slotted)
              SceneSlot(
                id: 'avatar',
                child: AuraAvatar(semanticLabel: null, initials: initials, size: s.s8),
              )
            else
              AuraAvatar(semanticLabel: null, initials: initials, size: s.s8),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[
                  Text(
                    name,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: aura.typography.label(color: aura.colors.ink.primary),
                  ),
                  Text(
                    role,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
                  ),
                ],
              ),
            ),
            ?badge,
          ],
        ),
      ),
    );
  }
}

/// Three rows still on their way, each in the shape of a person's row. They hold still unless
/// the page has lit them.
class _Loading extends StatelessWidget {
  const _Loading();

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (int i = 0; i < 3; i++)
          Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen, vertical: s.s3),
            child: i == 0 ? SceneSlot(id: 'loading', child: _row(s, i)) : _row(s, i),
          ),
      ],
    );
  }

  Widget _row(AuraSpacing s, int i) => Row(
    spacing: s.s3,
    children: <Widget>[
      AuraSkeleton(width: s.s8, height: s.s8, radius: BorderRadius.circular(s.s8 / 2), animated: false),
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: s.s2,
        children: <Widget>[
          AuraSkeleton(width: s.s8 * (3.5 - i * 0.5), height: s.s4, animated: false),
          AuraSkeleton(width: s.s8 * 2, height: s.s3, animated: false),
        ],
      ),
    ],
  );
}

/// A spinner with its words at the foot of the list, held on its still frame.
class _More extends StatelessWidget {
  const _More();

  @override
  Widget build(BuildContext context) {
    return MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: true),
      child: const AuraSpinner.status(label: 'Loading more', delay: Duration.zero),
    );
  }
}
