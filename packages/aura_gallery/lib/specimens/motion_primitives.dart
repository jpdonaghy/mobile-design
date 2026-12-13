import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The four ways Aura moves a change, each live: a list that assembles when it opens and again
/// on refresh, a month readout that swaps the way you moved, a three-step task that clears,
/// resizes and reveals, and a full page that opens as the view does, goes back, and opens again.
final Specimen specimen = Specimen(
  id: 'motion-primitives',
  variants: const <String>['stagger', 'swap', 'step', 'route'],
  labels: const <String, String>{'stagger': 'Reveal', 'swap': 'Swap', 'step': 'Steps', 'route': 'New page'},
  captions: const <String, String>{
    'stagger': 'Brings a set in, one item after another.',
    'swap': 'Swaps one view for the next, the way you moved.',
    'step': 'Turns one step of a task into the next.',
    'route': 'Opens a full page over the one before.',
  },
  // The page's pieces, back to front. Only the new page has any: the other three draw nothing of
  // their own.
  parts: const <SpecimenPart>[
    (id: 'surface', label: 'Page'),
    (id: 'top-bar', label: 'Top bar'),
    (id: 'back', label: 'Tap area'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'chevron', label: 'Back'),
    (id: 'title', label: 'Title'),
    (id: 'body', label: 'Body'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'bar-height',
      label: 'Top bar',
      part: 'top-bar',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.height(
      id: 'tap-area',
      label: 'Tap area',
      part: 'back',
      token: 'affordance.standardTapTarget',
    ),
    SpecimenMeasure.width(id: 'chevron-size', label: 'Back', part: 'chevron'),
    SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'back',
      to: 'title',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.inset(
      id: 'end-padding',
      label: 'End padding',
      part: 'title',
      within: 'top-bar',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => switch (args.variant) {
    'swap' => const _SwapDemo(),
    'step' => const _StepDemo(),
    'route' => const _RouteDemo(),
    _ => const _StaggerDemo(),
  },
);

/// The width of the list, the task card and the readout row: a phone column's content.
const double _column = 320;

/// The readout between the arrows: wide enough for the longest month at twice the text size.
const double _readout = 176;

/// The new page's box.
const Size _page = Size(360, 440);

// ---------------------------------------------------------------------------------------------
// Reveal

typedef _Task = ({String title, String time, AuraIconName icon});

const List<_Task> _tasks = <_Task>[
  (title: 'Water the plants', time: '8:00', icon: AuraIconName.home),
  (title: 'Call the dentist', time: '10:30', icon: AuraIconName.chat),
  (title: 'Pay the electric bill', time: '12:00', icon: AuraIconName.pay),
  (title: 'Pick up the dry cleaning', time: '17:30', icon: AuraIconName.bell),
];

class _StaggerDemo extends StatefulWidget {
  const _StaggerDemo();

  @override
  State<_StaggerDemo> createState() => _StaggerDemoState();
}

class _StaggerDemoState extends State<_StaggerDemo> {
  // A new scope for each refresh, so the list assembles again.
  int _round = 0;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return SizedBox(
      width: _column,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: Text('Today', style: aura.typography.title(color: aura.colors.ink.primary)),
              ),
              AuraButton.iconOnly(
                icon: AuraIconName.cycle,
                semanticsLabel: 'Refresh',
                size: AuraButtonSize.sm,
                onPressed: () => setState(() => _round++),
              ),
            ],
          ),
          SizedBox(height: aura.spacing.s2),
          AuraStaggerScope(
            key: ValueKey<int>(_round),
            itemCount: _tasks.length,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: aura.spacing.s2,
              children: <Widget>[
                for (int i = 0; i < _tasks.length; i++)
                  AuraStaggerItem(
                    index: i,
                    child: _TaskTile(task: _tasks[i]),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _TaskTile extends StatelessWidget {
  const _TaskTile({required this.task});

  final _Task task;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final AuraCardTokens card = aura.card;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: card.background,
        border: card.border,
        borderRadius: BorderRadius.circular(aura.radii.md),
        boxShadow: card.shadow,
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s4, vertical: aura.spacing.s3),
        child: Row(
          children: <Widget>[
            AuraIcon(name: task.icon, color: aura.colors.ink.secondary),
            SizedBox(width: aura.spacing.s3),
            Expanded(
              child: Text(task.title, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
            ),
            SizedBox(width: aura.spacing.s3),
            Text(task.time, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
          ],
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Swap

const List<(String month, String steps)> _months = <(String, String)>[
  ('January', '6,240'),
  ('February', '6,980'),
  ('March', '7,415'),
  ('April', '8,102'),
  ('May', '8,950'),
  ('June', '9,318'),
  ('July', '9,804'),
  ('August', '9,120'),
  ('September', '8,412'),
  ('October', '7,655'),
  ('November', '6,870'),
  ('December', '6,105'),
];

class _SwapDemo extends StatefulWidget {
  const _SwapDemo();

  @override
  State<_SwapDemo> createState() => _SwapDemoState();
}

class _SwapDemoState extends State<_SwapDemo> {
  int _month = 5;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final (String month, String steps) = _months[_month];
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        AuraButton.iconOnly(
          icon: AuraIconName.chevronLeft,
          semanticsLabel: 'Previous month',
          onPressed: _month > 0 ? () => setState(() => _month--) : null,
        ),
        SizedBox(width: aura.spacing.s2),
        SizedBox(
          width: _readout,
          child: AuraSwap(
            sortValue: _month.toDouble(),
            child: _Readout(key: ValueKey<int>(_month), month: month, steps: steps),
          ),
        ),
        SizedBox(width: aura.spacing.s2),
        AuraButton.iconOnly(
          icon: AuraIconName.chevron,
          semanticsLabel: 'Next month',
          onPressed: _month < _months.length - 1 ? () => setState(() => _month++) : null,
        ),
      ],
    );
  }
}

class _Readout extends StatelessWidget {
  const _Readout({super.key, required this.month, required this.steps});

  final String month;
  final String steps;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color quiet = aura.colors.ink.secondary;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(
          month,
          textAlign: TextAlign.center,
          style: aura.typography.bodySmall(color: quiet),
        ),
        SizedBox(height: aura.spacing.s1),
        Text(
          steps,
          textAlign: TextAlign.center,
          style: aura.typography.figure(color: aura.colors.ink.primary),
        ),
        Text(
          'steps a day',
          textAlign: TextAlign.center,
          style: aura.typography.note(color: quiet),
        ),
      ],
    );
  }
}

// ---------------------------------------------------------------------------------------------
// Steps

const List<String> _days = <String>['Monday 12', 'Tuesday 13', 'Wednesday 14'];

class _StepDemo extends StatefulWidget {
  const _StepDemo();

  @override
  State<_StepDemo> createState() => _StepDemoState();
}

class _StepDemoState extends State<_StepDemo> with SingleTickerProviderStateMixin {
  late final AuraStepTransitionController _steps = AuraStepTransitionController(vsync: this);
  int _step = 0;
  int _day = 1;

  @override
  void dispose() {
    _steps.dispose();
    super.dispose();
  }

  // Title, body and actions change together, in one setState.
  void _go(int step) => _steps.transition(context, () => setState(() => _step = step));

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final AuraCardTokens card = aura.card;
    return SizedBox(
      width: _column,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: card.background,
          border: card.border,
          borderRadius: BorderRadius.circular(aura.radii.lg),
          boxShadow: card.shadow,
        ),
        child: Padding(
          padding: EdgeInsets.all(aura.spacing.padCard),
          child: AuraStepTransition(
            controller: _steps,
            child: KeyedSubtree(key: ValueKey<int>(_step), child: _content(context)),
          ),
        ),
      ),
    );
  }

  Widget _content(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final Color ink = aura.colors.ink.primary;
    final Color quiet = aura.colors.ink.secondary;
    final (String kicker, String title) = switch (_step) {
      0 => ('Step 1 of 3', 'Pick a delivery day'),
      1 => ('Step 2 of 3', 'Leave a note'),
      _ => ('Step 3 of 3', 'All set'),
    };
    final List<Widget> body = switch (_step) {
      0 => <Widget>[
        for (int i = 0; i < _days.length; i++) ...<Widget>[
          if (i > 0) SizedBox(height: spacing.s2),
          _DayOption(label: _days[i], selected: i == _day, onTap: () => setState(() => _day = i)),
        ],
        SizedBox(height: spacing.s5),
        AuraButton(label: 'Continue', full: true, onPressed: () => _go(1)),
      ],
      1 => <Widget>[
        Text('Leave it by the side gate, please.', style: aura.typography.body(color: quiet)),
        SizedBox(height: spacing.s5),
        Row(
          children: <Widget>[
            Expanded(
              child: AuraButton(
                label: 'Back',
                variant: AuraButtonVariant.ghost,
                full: true,
                onPressed: () => _go(0),
              ),
            ),
            SizedBox(width: spacing.s3),
            Expanded(
              child: AuraButton(label: 'Confirm', full: true, onPressed: () => _go(2)),
            ),
          ],
        ),
      ],
      _ => <Widget>[
        Text(
          'It arrives on ${_days[_day].split(' ').first} between 9 and 11.',
          style: aura.typography.body(color: quiet),
        ),
        SizedBox(height: spacing.s5),
        AuraButton(label: 'Done', variant: AuraButtonVariant.ghost, full: true, onPressed: () => _go(0)),
      ],
    };
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        AuraKicker(text: kicker),
        SizedBox(height: spacing.s1),
        Text(title, style: aura.typography.sheetTitle(color: ink)),
        SizedBox(height: spacing.s4),
        ...body,
      ],
    );
  }
}

class _DayOption extends StatelessWidget {
  const _DayOption({required this.label, required this.selected, required this.onTap});

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final BorderRadius corners = BorderRadius.circular(aura.radii.md);
    return AuraPressable(
      onTap: onTap,
      borderRadius: corners,
      enforceMinTapTarget: false,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: selected ? colors.selection.container : null,
          border: Border.all(
            color: selected ? colors.selection.outline : colors.hairlines.line,
            width: aura.card.borderWidth,
          ),
          borderRadius: corners,
        ),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
          child: Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.s4),
            child: Row(
              children: <Widget>[
                Expanded(
                  child: Text(
                    label,
                    style: aura.typography.body(
                      color: selected ? colors.selection.onContainer : colors.ink.primary,
                    ),
                  ),
                ),
                if (selected) AuraIcon(name: AuraIconName.check, color: colors.selection.indicator),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ---------------------------------------------------------------------------------------------
// New page

typedef _Section = ({String heading, List<(String, String)> rows});

const Map<String, List<_Section>> _pages = <String, List<_Section>>{
  'Notifications': <_Section>[
    (heading: 'Reminders', rows: <(String, String)>[('Daily summary', 'On'), ('Bills due', 'On')]),
    (heading: 'Sounds', rows: <(String, String)>[('Alert sound', 'Chime'), ('Vibrate', 'Off')]),
    (heading: 'Quiet hours', rows: <(String, String)>[('From', '22:00'), ('Until', '7:00')]),
  ],
  'Privacy': <_Section>[
    (heading: 'Sharing', rows: <(String, String)>[('Location', 'Off'), ('Contacts', 'Ask')]),
    (heading: 'History', rows: <(String, String)>[('Keep for', '30 days'), ('Search history', 'On')]),
    (heading: 'Sign in', rows: <(String, String)>[('Face unlock', 'On'), ('Passcode', 'Set')]),
  ],
  'Language': <_Section>[
    (heading: 'App', rows: <(String, String)>[('Language', 'English'), ('Spelling', 'British')]),
    (heading: 'Region', rows: <(String, String)>[('Dates', '9 Dec'), ('Week starts', 'Monday')]),
    (heading: 'Units', rows: <(String, String)>[('Distance', 'Kilometres'), ('Temperature', '°C')]),
  ],
};

class _RouteDemo extends StatefulWidget {
  const _RouteDemo();

  @override
  State<_RouteDemo> createState() => _RouteDemoState();
}

class _RouteDemoState extends State<_RouteDemo> {
  final GlobalKey<NavigatorState> _navigator = GlobalKey<NavigatorState>();

  @override
  void initState() {
    super.initState();
    // The page opens as the view does; back shows the list it came from.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) _navigator.currentState?.push(_open(_pages.keys.first));
    });
  }

  @override
  Widget build(BuildContext context) => SizedBox.fromSize(
    size: _page,
    child: ClipRect(
      child: LocalOverlay(navigatorKey: _navigator, page: (BuildContext context) => const _List()),
    ),
  );
}

AuraRoute<void> _open(String title) => AuraRoute<void>(
  title: title,
  builder: (BuildContext context) => _Settings(sections: _pages[title]!),
);

class _List extends StatelessWidget {
  const _List();

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    return ColoredBox(
      color: aura.colors.surfaces.paper,
      child: ListView(
        padding: EdgeInsets.symmetric(vertical: spacing.s3),
        children: <Widget>[
          Padding(
            padding: EdgeInsetsDirectional.fromSTEB(
              spacing.padScreen,
              spacing.s3,
              spacing.padScreen,
              spacing.s4,
            ),
            child: Text('Settings', style: aura.typography.headlineSmall(color: aura.colors.ink.primary)),
          ),
          for (final String title in _pages.keys)
            AuraPressable(
              onTap: () => Navigator.of(context).push(_open(title)),
              enforceMinTapTarget: false,
              // A full-bleed row, so it takes the row recipe (a wash and a bar at the start,
              // as list_row.dart draws it) in place of a square ring.
              focusBuilder: (BuildContext context, bool focusVisible, Widget child) => Stack(
                children: <Widget>[
                  DecoratedBox(
                    decoration: BoxDecoration(color: focusVisible ? aura.colors.brand.soft : null),
                    position: DecorationPosition.background,
                    child: child,
                  ),
                  if (focusVisible)
                    PositionedDirectional(
                      start: 0,
                      top: 0,
                      bottom: 0,
                      width: spacing.listRowAccentWidth,
                      child: ColoredBox(color: aura.colors.brand.primary),
                    ),
                ],
              ),
              child: ConstrainedBox(
                constraints: BoxConstraints(minHeight: spacing.rowH),
                child: Padding(
                  padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
                  child: Row(
                    children: <Widget>[
                      Expanded(
                        child: Text(title, style: aura.typography.body(color: aura.colors.ink.primary)),
                      ),
                      AuraIcon(name: AuraIconName.chevron, color: aura.colors.ink.tertiary),
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// A full page's body: its sections assemble once the page has arrived.
class _Settings extends StatelessWidget {
  const _Settings({required this.sections});

  final List<_Section> sections;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    return AuraStaggerScope(
      itemCount: sections.length,
      step: aura.motion.routeContentStagger,
      child: ListView(
        padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s3, spacing.padScreen, spacing.s6),
        children: <Widget>[
          for (int i = 0; i < sections.length; i++)
            AuraStaggerItem(
              index: i,
              child: Padding(
                padding: EdgeInsets.only(bottom: spacing.s6),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[
                    AuraKicker(text: sections[i].heading),
                    SizedBox(height: spacing.s1),
                    for (final (String label, String value) in sections[i].rows)
                      Padding(
                        padding: EdgeInsets.symmetric(vertical: spacing.s2),
                        child: Row(
                          children: <Widget>[
                            Expanded(
                              child: Text(label, style: aura.typography.body(color: aura.colors.ink.primary)),
                            ),
                            SizedBox(width: spacing.s3),
                            Text(value, style: aura.typography.body(color: aura.colors.ink.secondary)),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }
}
