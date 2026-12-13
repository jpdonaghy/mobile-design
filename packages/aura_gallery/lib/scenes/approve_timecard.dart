import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// A manager has opened one person's week from a list. A sheet stands over the list with that
/// week in it: the hours, a few facts, and the two things the manager can do. The list is
/// washed back under the sheet's scrim.
final Scene scene = Scene(
  id: 'approve-timecard',
  name: 'Approve a timecard',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'heading', component: 'section-header'),
    (id: 'row', component: 'list-row'),
    (id: 'status', component: 'badge'),
    (id: 'head', component: 'sheet-header'),
    (id: 'hours', component: 'big-value'),
    (id: 'line', component: 'divider'),
    (id: 'regular', component: 'definition-row'),
    (id: 'actions', component: 'sheet-actions'),
  ],
  builder: (BuildContext context) => const _ApproveTimecard(),
);

void _none() {}

class _ApproveTimecard extends StatelessWidget {
  const _ApproveTimecard();

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        const _List(),
        ColoredBox(color: AuraSheet.scrimOf(context)),
        const _Week(),
      ],
    );
  }
}

class _List extends StatelessWidget {
  const _List();

  @override
  Widget build(BuildContext context) => ScenePage(
    top: const SceneSlot(
      id: 'top',
      child: AuraTopNav(
        title: 'Team timecards',
        initials: 'JO',
        accountSemanticsLabel: 'Account',
        onAccountTap: _none,
        searchSemanticsLabel: 'Search',
        onSearchTap: _none,
      ),
    ),
    page: AuraScreen(
      children: <Widget>[
        const SceneSlot(
          id: 'heading',
          child: AuraSectionHeader(label: 'Waiting for you', level: AuraSectionHeaderLevel.h2),
        ),
        SceneSlot(
          id: 'row',
          child: AuraListRow(
            title: 'Maya Chen',
            subtitle: 'Dec 9 to Dec 15',
            right: '41:15',
            badge: const SceneSlot(
              id: 'status',
              child: AuraBadge(label: 'Waiting', tone: AuraBadgeTone.warning),
            ),
            onTap: _none,
          ),
        ).fullBleed(),
        AuraListRow(
          title: 'Luis Ortega',
          subtitle: 'Dec 9 to Dec 15',
          right: '38:00',
          onTap: _none,
        ).fullBleed(),
        AuraListRow(
          title: 'Priya Nair',
          subtitle: 'Dec 9 to Dec 15',
          right: '36:30',
          onTap: _none,
        ).fullBleed(),
        AuraListRow(
          title: 'Tom Becker',
          subtitle: 'Dec 9 to Dec 15',
          right: '40:00',
          onTap: _none,
        ).fullBleed(),
      ],
    ),
  );
}

class _Week extends StatelessWidget {
  const _Week();

  @override
  Widget build(BuildContext context) => AuraSheet(
    initialDetent: AuraSheetDetent.half,
    head: const SceneSlot(
      id: 'head',
      child: AuraSheetHeader(
        kicker: 'Dec 9 to Dec 15',
        title: 'Maya Chen',
        badgeLabel: 'Waiting',
        badgeTone: AuraBadgeTone.warning,
        closeSemanticLabel: 'Close',
        onClose: _none,
      ),
    ),
    bodySliver: SliverToBoxAdapter(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: context.aura.spacing.padScreen),
            child: const SceneSlot(
              id: 'hours',
              child: AuraBigValue(
                value: AuraSemanticValue(
                  visibleText: '41h 15m',
                  spokenText: '41 hours 15 minutes',
                  direction: AuraSemanticValueDirection.isolated,
                  kind: AuraSemanticValueKind.temporal,
                ),
              ),
            ),
          ),
          const SceneSlot(id: 'line', child: AuraDivider()),
          const SceneSlot(
            id: 'regular',
            child: AuraDefinitionRow(term: 'Regular hours', value: '40h 00m'),
          ),
          const AuraDefinitionRow(term: 'Overtime', value: '1h 15m'),
          const AuraDefinitionRow(term: 'Breaks', value: '3h 30m', last: true),
        ],
      ),
    ),
    footer: const SceneSlot(
      id: 'actions',
      child: AuraSheetActions(
        secondary: AuraSheetAction(label: 'Send back', onPressed: _none),
        primary: AuraSheetAction(label: 'Approve', onPressed: _none),
      ),
    ),
  );
}
