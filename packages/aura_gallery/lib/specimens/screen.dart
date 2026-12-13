import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The screen holding a short page: plain, in sections, with headings, with its floating button
/// (alone and raised above a floating bar), and with a pinned bar that shrinks as the page
/// scrolls, by itself and with the page swipe.
///
/// The headings, groups, cards and floating bar are the real components. The pinned week bar is a
/// plain stand-in built on the screen's pinned slot, until the sequence rail exists.
final Specimen specimen = Specimen(
  id: 'screen',
  variants: const <String>[
    'plain',
    'sectioned',
    'headings',
    'floating-button',
    'pinned',
    'page-swipe',
    'above-a-bar',
  ],
  captions: const <String, String>{
    'plain': 'Blocks with even space between them and a margin at each side.',
    'sectioned': 'A line between topics.',
    'headings': 'A heading brings its own space below it.',
    'floating-button': 'One floating button, in the bottom corner.',
    'pinned': 'A bar at the top that shrinks as the page scrolls.',
    'page-swipe': 'Swipe the page sideways to change the day.',
    'above-a-bar': 'The button rises above a floating bar.',
  },
  // Back to front: the scroll area, the column in it, each child in its margin, the space between
  // them, then the bar and the button laid over the page.
  parts: const <SpecimenPart>[
    (id: 'scroll-container', label: 'Scroll area'),
    (id: 'column', label: 'Column'),
    (id: 'per-child-gutter', label: 'Side margin'),
    (id: 'child', label: 'Child'),
    (id: 'gap-or-boundary', label: 'Space between'),
    (id: 'pinned-slot', label: 'Pinned bar'),
    (id: 'fab-slot', label: 'Floating button'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.inset(
      id: 'side-margin',
      label: 'Side margin',
      part: 'child',
      within: 'per-child-gutter',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
      variants: <String>['plain', 'floating-button', 'pinned', 'page-swipe', 'above-a-bar'],
    ),
    SpecimenMeasure.inset(
      id: 'top',
      label: 'Top',
      part: 'child',
      within: 'column',
      edge: MeasureEdge.top,
      token: 'spacing.s4',
      variants: <String>['plain', 'sectioned', 'headings', 'floating-button', 'above-a-bar'],
    ),
    SpecimenMeasure.height(
      id: 'gap',
      label: 'Space between',
      part: 'gap-or-boundary',
      token: 'spacing.gapList',
      variants: <String>['plain', 'headings', 'floating-button', 'pinned', 'page-swipe', 'above-a-bar'],
    ),
    SpecimenMeasure.height(
      id: 'section-space',
      label: 'Section space',
      part: 'gap-or-boundary',
      variants: <String>['sectioned'],
    ),
    SpecimenMeasure.height(
      id: 'bar',
      label: 'Bar',
      part: 'pinned-slot',
      variants: <String>['pinned', 'page-swipe'],
    ),
    SpecimenMeasure.inset(
      id: 'button-side',
      label: 'From the side',
      part: 'fab-slot',
      within: 'scroll-container',
      edge: MeasureEdge.end,
    ),
    SpecimenMeasure.inset(
      id: 'button-bottom',
      label: 'From the bottom',
      part: 'fab-slot',
      within: 'scroll-container',
      edge: MeasureEdge.bottom,
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget page = SizedBox(
      width: _width,
      height: _height,
      child: switch (args.variant) {
        'sectioned' => const _Sectioned(),
        'headings' => const _Headings(),
        'floating-button' => const _WithButton(),
        'above-a-bar' => const _AboveABar(),
        'pinned' => const _Week(key: ValueKey<String>('pinned'), swipe: false),
        'page-swipe' => const _Week(key: ValueKey<String>('page-swipe'), swipe: true),
        _ => const _Plain(),
      },
    );
    // On a page of tiles the page scrolls, not the screen inside a tile.
    return IgnorePointer(ignoring: !args.byHand, child: page);
  },
);

/// Where the navigation pill's capsule ends above the bottom of the pill's dock, and how tall the
/// dock is (nav-pill.md, Sizes / Dimensions: 12 inset, a 64 row holding a 60 capsule, 88 + 24).
const double _pillCapsuleTop = 74;
const double _pillDock = 112;

/// A phone's width and a little less than its height, so the page reads as a page.
const double _width = 360;
const double _height = 600;

/// A plan or a note: a title and one line.
typedef _Item = (String, String);

class _Plain extends StatelessWidget {
  const _Plain();

  @override
  Widget build(BuildContext context) => AuraScreen(
    children: <Widget>[
      const _Intro(kicker: 'Tuesday', title: 'Good morning'),
      const _Note(('Next payment', 'Rent, 950.00 on the 1st.')),
      const _Figures().fullBleed(),
      const _Note(('Car service', 'Booked for Thursday at 9:00.')),
      const _Note(('Library books', 'Two due back on Friday.')),
    ],
  );
}

class _Sectioned extends StatelessWidget {
  const _Sectioned();

  @override
  Widget build(BuildContext context) => AuraScreen(
    sectioned: true,
    children: <Widget>[
      _section('Today', const <_Item>[
        ('Dentist', 'Main Street clinic at 9:30.'),
        ('Yoga', 'Community hall at 18:00.'),
      ]),
      _section('Tomorrow', const <_Item>[('Car service', 'City garage at 8:00.')]),
      _section('Later this week', const <_Item>[('Book club', 'Library, room 2, on Thursday.')]),
    ],
  );
}

class _Headings extends StatelessWidget {
  const _Headings();

  @override
  Widget build(BuildContext context) => const AuraScreen(
    children: <Widget>[
      AuraSectionHeader(label: 'This month', level: AuraSectionHeaderLevel.h2),
      _Note(('Spending', 'You are on track, with 320.00 left.')),
      _Note(('Savings', 'Up 45.00 since last month.')),
      AuraSectionHeader(label: 'Bills'),
      _Note(('Phone', '30.00, paid on the 3rd.')),
      _Note(('Electricity', '64.20, due on the 18th.')),
    ],
  );
}

const List<_Item> _notes = <_Item>[
  ('Groceries', 'Milk, eggs, bread and apples.'),
  ('Birthday', 'Get a card for Sam before Saturday.'),
  ('Garden', 'Water the tomatoes in the evening.'),
  ('Kitchen', 'The tap still drips. Call a plumber.'),
  ('Holiday', 'Check the train times for August.'),
  ('Books', 'Return two to the library on Friday.'),
];

class _WithButton extends StatelessWidget {
  const _WithButton();

  @override
  Widget build(BuildContext context) => AuraScreen(
    fab: const _Fab(),
    children: <Widget>[
      const _Intro(kicker: '6 notes', title: 'Notes'),
      for (final _Item note in _notes) _Note(note),
    ],
  );
}

class _AboveABar extends StatelessWidget {
  const _AboveABar();

  @override
  Widget build(BuildContext context) {
    final AuraSpacing s = context.aura.spacing;
    // The shell lays its bar over the page and tells the screen where the button goes: the
    // capsule's top, then a step of air.
    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        AuraFabAnchor(
          bottom: _pillCapsuleTop + s.s3,
          child: AuraScreen(
            fab: const _Fab(),
            children: <Widget>[
              const _Intro(kicker: '6 notes', title: 'Notes'),
              for (final _Item note in _notes) _Note(note),
            ],
          ),
        ),
        const PositionedDirectional(start: 0, end: 0, bottom: 0, height: _pillDock, child: _Bar()),
      ],
    );
  }
}

/// The shell's navigation pill, holding which workspace is open.
class _Bar extends StatefulWidget {
  const _Bar();

  @override
  State<_Bar> createState() => _BarState();
}

class _BarState extends State<_Bar> {
  String _active = 'notes';

  @override
  Widget build(BuildContext context) => AuraNavPill(
    destinations: const <AuraNavDestination>[
      AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
      AuraNavDestination(key: 'notes', icon: AuraIconName.pencil, label: 'Notes'),
      AuraNavDestination(key: 'profile', icon: AuraIconName.profile, label: 'Profile'),
    ],
    active: _active,
    onSelect: (String key) => setState(() => _active = key),
  );
}

/// A week of plans under a pinned week bar. With [swipe], a sideways swipe on the page changes
/// the day.
class _Week extends StatefulWidget {
  const _Week({super.key, required this.swipe});

  final bool swipe;

  @override
  State<_Week> createState() => _WeekState();
}

class _WeekState extends State<_Week> {
  int _day = 1;

  @override
  Widget build(BuildContext context) {
    final _Day day = _week[_day];
    return AuraScreen(
      pageSwipe: widget.swipe,
      pinned: _WeekBar(selected: _day, onChanged: (int d) => setState(() => _day = d)),
      children: <Widget>[
        _Intro(kicker: '${day.plans.length} plans', title: day.name),
        for (final _Item plan in day.plans) _Note(plan),
      ],
    );
  }
}

typedef _Day = ({String short, String date, String name, List<_Item> plans});

const List<_Day> _week = <_Day>[
  (
    short: 'Mon',
    date: '3',
    name: 'Monday',
    plans: <_Item>[
      ('Dentist', 'Main Street clinic at 9:30.'),
      ('Team lunch', 'The corner cafe at 12:30.'),
      ('Pick up parcel', 'Post office, before 17:00.'),
      ('Yoga', 'Community hall at 18:00.'),
      ('Call Mum', 'After dinner.'),
    ],
  ),
  (
    short: 'Tue',
    date: '4',
    name: 'Tuesday',
    plans: <_Item>[
      ('Car service', 'City garage at 8:00.'),
      ('Pay rent', '950.00 to the landlord.'),
      ('Haircut', 'Park Road at 13:00.'),
      ('Groceries', 'Milk, eggs, bread and apples.'),
      ('Book club', 'Library, room 2, at 19:00.'),
    ],
  ),
  (
    short: 'Wed',
    date: '5',
    name: 'Wednesday',
    plans: <_Item>[
      ('Swimming', 'Leisure centre at 7:00.'),
      ('Plumber', 'Between 10:00 and 12:00.'),
      ('Parents evening', 'School hall at 17:30.'),
      ('Water the garden', 'In the evening.'),
      ('Pack for the trip', 'Bags by the door.'),
    ],
  ),
  (
    short: 'Thu',
    date: '6',
    name: 'Thursday',
    plans: <_Item>[
      ('Train to the coast', 'Platform 4 at 8:15.'),
      ('Lunch with Sam', 'Harbour kitchen at 13:00.'),
      ('Museum', 'Open until 17:00.'),
      ('Check in', 'Sea View guest house.'),
      ('Dinner', 'Fish market at 20:00.'),
    ],
  ),
  (
    short: 'Fri',
    date: '7',
    name: 'Friday',
    plans: <_Item>[
      ('Beach walk', 'Low tide at 9:40.'),
      ('Postcards', 'Buy stamps at the shop.'),
      ('Train home', 'Platform 2 at 15:10.'),
      ('Unpack', 'Washing on first.'),
      ('Pizza night', 'Order at 19:00.'),
    ],
  ),
  (
    short: 'Sat',
    date: '8',
    name: 'Saturday',
    plans: <_Item>[
      ('Farmers market', 'Town square from 9:00.'),
      ('Bike ride', 'River path, about two hours.'),
      ('Birthday card', 'For Sam, by tonight.'),
      ('Clean the car', 'If the rain holds off.'),
      ('Cinema', 'Screen 3 at 20:15.'),
    ],
  ),
  (
    short: 'Sun',
    date: '9',
    name: 'Sunday',
    plans: <_Item>[
      ('Long walk', 'Meet at the gate at 10:00.'),
      ('Roast lunch', 'At Gran\'s at 13:00.'),
      ('Read', 'Two chapters left.'),
      ('Iron shirts', 'Five for the week.'),
      ('Plan next week', 'At 17:00.'),
    ],
  ),
];

/// A stand-in for the pinned sequence rail: a title that folds away as the page scrolls over a
/// strip of days. It binds to the screen as the rail will: it reports its open and compact
/// heights, lets the page swipe step it, and tells the screen when the day changes.
class _WeekBar extends StatefulWidget {
  const _WeekBar({required this.selected, required this.onChanged});

  final int selected;
  final ValueChanged<int> onChanged;

  @override
  State<_WeekBar> createState() => _WeekBarState();
}

class _WeekBarState extends State<_WeekBar> implements AuraPinnedStepper {
  AuraPinnedHost? _host;
  double _title = 0, _strip = 0;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final AuraPinnedHost? host = AuraPinnedScope.maybeOf(context);
    if (identical(host, _host)) return;
    _host?.detachStepper(this);
    _host = host?..attachStepper(this);
    _report();
  }

  @override
  void didUpdateWidget(_WeekBar oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selected != widget.selected) _host?.selectionChanged();
  }

  @override
  void dispose() {
    _host?.detachStepper(this);
    super.dispose();
  }

  @override
  bool canStep(int direction) {
    final int next = widget.selected + direction;
    return next >= 0 && next < _week.length;
  }

  @override
  void step(int direction) {
    if (canStep(direction)) widget.onChanged(widget.selected + direction);
  }

  void _report() {
    if (_title > 0 && _strip > 0) _host?.reportExtents(_title + _strip, _strip);
  }

  @override
  Widget build(BuildContext context) {
    final ScrollController? controller = _host?.controller;
    if (controller == null) return _bar(context, 0);
    return ListenableBuilder(
      listenable: controller,
      builder: (BuildContext context, Widget? _) {
        final double offset = controller.hasClients ? controller.offset : 0;
        return _bar(context, auraPinnedProgress(offset, _title + _strip, _strip));
      },
    );
  }

  /// The bar at collapse [p]: 0 open, 1 compact.
  Widget _bar(BuildContext context, double p) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final AuraColors colors = aura.colors;
    final double open = 1 - p;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: colors.surfaces.paper,
        border: Border(bottom: BorderSide(color: colors.hairlines.line)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          ExcludeSemantics(
            excluding: p >= 1,
            child: AuraFold(
              factor: open,
              child: AuraMeasureSize(
                onSize: (Size size) {
                  _title = size.height;
                  _report();
                },
                child: Opacity(
                  opacity: open,
                  child: Padding(
                    padding: EdgeInsetsDirectional.fromSTEB(s.padScreen, s.s3, s.padScreen, 0),
                    child: Text('This week', style: aura.typography.title(color: colors.ink.primary)),
                  ),
                ),
              ),
            ),
          ),
          AuraMeasureSize(
            onSize: (Size size) {
              _strip = size.height;
              _report();
            },
            child: Padding(
              padding: EdgeInsets.symmetric(horizontal: s.s2, vertical: s.s2),
              child: Row(
                children: <Widget>[
                  for (int i = 0; i < _week.length; i++)
                    Expanded(
                      child: _DayCell(
                        day: _week[i],
                        selected: i == widget.selected,
                        onTap: () => widget.onChanged(i),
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

class _DayCell extends StatelessWidget {
  const _DayCell({required this.day, required this.selected, required this.onTap});

  final _Day day;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors colors = aura.colors;
    final double mark = aura.spacing.s7;
    return Semantics(
      button: true,
      selected: selected,
      label: day.name,
      excludeSemantics: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Text(day.short, style: aura.typography.labelSmall(color: colors.ink.secondary)),
            SizedBox(height: aura.spacing.s1),
            Container(
              constraints: BoxConstraints(minWidth: mark, minHeight: mark),
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: selected ? colors.selection.indicator : null,
                shape: BoxShape.circle,
              ),
              child: Text(
                day.date,
                style: aura.typography.label(
                  color: selected ? colors.selection.onIndicator : colors.ink.primary,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The screen's one floating button.
class _Fab extends StatelessWidget {
  const _Fab();

  @override
  Widget build(BuildContext context) =>
      AuraFab.circle(icon: AuraIconName.plus, semanticLabel: 'New note', onPressed: () {});
}

/// A short opening: a small line over a title.
class _Intro extends StatelessWidget {
  const _Intro({required this.kicker, required this.title});

  final String kicker, title;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        AuraKicker(text: kicker),
        SizedBox(height: aura.spacing.s1),
        Text(title, style: aura.typography.headline(color: aura.colors.ink.primary)),
      ],
    );
  }
}

class _Note extends StatelessWidget {
  const _Note(this.item);

  final _Item item;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(item.$1, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
          SizedBox(height: aura.spacing.s1),
          Text(item.$2, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
        ],
      ),
    );
  }
}

/// Two figures in a table that runs edge to edge.
class _Figures extends StatelessWidget {
  const _Figures();

  @override
  Widget build(BuildContext context) => const AuraTable(
    columns: <AuraTableColumn>[
      AuraTableColumn(key: 'what', label: 'This week'),
      AuraTableColumn(key: 'amount', label: 'Amount', align: AuraTableAlign.end, mono: true),
    ],
    rows: <Map<String, String>>[
      <String, String>{'what': 'Spent', 'amount': '212.40'},
      <String, String>{'what': 'Left to spend', 'amount': '87.60'},
    ],
  );
}

/// A group: a main heading over its notes, `grouped` apart.
Widget _section(String label, List<_Item> items) => AuraGroup(
  header: AuraSectionHeader(label: label, level: AuraSectionHeaderLevel.h2),
  children: <Widget>[for (final _Item item in items) _Note(item)],
).fullBleed();
