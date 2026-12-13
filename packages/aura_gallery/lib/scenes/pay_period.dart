import 'package:aura/aura.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// The summary of one pay period: the totals, a few facts, the weeks as a table, and when the
/// period closes.
final Scene scene = Scene(
  id: 'pay-period',
  name: 'Pay period',
  slots: const <SceneSlotInfo>[
    (id: 'top', component: 'top-nav'),
    (id: 'stat', component: 'stat'),
    (id: 'heading', component: 'section-header'),
    (id: 'section', component: 'section-container'),
    (id: 'weeks', component: 'table'),
    (id: 'footer', component: 'section-footer'),
    (id: 'closing', component: 'section-header'),
    (id: 'note', component: 'inline-alert'),
    (id: 'bottom', component: 'nav-pill'),
  ],
  builder: (BuildContext context) => const _PayPeriod(),
);

void _none() {}

void _pick(String _) {}

const List<AuraTableColumn> _columns = <AuraTableColumn>[
  AuraTableColumn(key: 'week', label: 'Week'),
  AuraTableColumn(key: 'hours', label: 'Hours', align: AuraTableAlign.end, mono: true),
  AuraTableColumn(key: 'over', label: 'Overtime', align: AuraTableAlign.end, mono: true),
];

const List<Map<String, String>> _rows = <Map<String, String>>[
  {'week': 'Nov 25', 'hours': '38:15', 'over': '0:00'},
  {'week': 'Dec 2', 'hours': '44:30', 'over': '4:30'},
  {'week': 'Dec 9', 'hours': '40:00', 'over': '0:00'},
];

class _PayPeriod extends StatelessWidget {
  const _PayPeriod();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return ScenePage(
      top: const SceneSlot(
        id: 'top',
        child: AuraTopNav(
          title: 'Pay period',
          initials: 'AK',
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
          Row(
            spacing: aura.spacing.s3,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const <Widget>[
              Expanded(
                child: SceneSlot(
                  id: 'stat',
                  child: AuraStat(label: 'Hours', value: '122:45'),
                ),
              ),
              Expanded(
                child: AuraStat(label: 'Overtime', value: '4:30'),
              ),
            ],
          ),
          Row(
            spacing: aura.spacing.s3,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const <Widget>[
              Expanded(
                child: AuraStat(label: 'Days worked', value: '15'),
              ),
              Expanded(
                child: AuraStat(label: 'Paid breaks', value: '7:30'),
              ),
            ],
          ),
          const SceneSlot(
            id: 'heading',
            child: AuraSectionHeader(label: 'By week', level: AuraSectionHeaderLevel.h2),
          ),
          SceneSlot(
            id: 'section',
            child: AuraSectionContainer(
              variant: AuraSectionContainerVariant.rows,
              footer: const SceneSlot(
                id: 'footer',
                child: AuraSectionFooter(
                  label: 'See every day',
                  leadingIcon: AuraIconName.calendar,
                  trailingMetadata: '15 days',
                  onPressed: _none,
                ),
              ),
              child: _EdgeToEdge(
                child: const SceneSlot(
                  id: 'weeks',
                  child: AuraTable(columns: _columns, rows: _rows),
                ),
              ),
            ),
          ),
          const SceneSlot(
            id: 'closing',
            child: AuraSectionHeader(label: 'Closing', level: AuraSectionHeaderLevel.h2),
          ),
          const SceneSlot(
            id: 'note',
            child: AuraInlineAlert(
              message: 'The period closes Friday at 5:00 PM. Fix any missing punches before then.',
              actionLabel: 'See punches',
              onAction: _none,
            ),
          ),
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
          active: 'pay',
          onSelect: _pick,
          onConfigTap: _none,
        ),
      ),
    );
  }
}

/// Lets a table run to the container's edges: the container pads its body, the table is
/// meant to run edge to edge, so it is given back the container's side padding.
class _EdgeToEdge extends StatelessWidget {
  const _EdgeToEdge({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final double pad = context.aura.spacing.padCard;
    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) {
        final double width = box.maxWidth + 2 * pad;
        return OverflowBox(minWidth: width, maxWidth: width, fit: OverflowBoxFit.deferToChild, child: child);
      },
    );
  }
}
