import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The sequence rail: weeks in two lines, pay periods with their hours and a way to all of them,
/// pinned over a page of days that folds it as the page scrolls, one line, and a short row that
/// fits. Every form is live: a tap chooses. The gallery holds `hovered`, `pressed` and `focused`
/// itself, on the cell a person would be on.
final Specimen specimen = Specimen(
  id: 'sequence-rail',
  variants: const <String>['weeks', 'pay-periods', 'pinned', 'one-line', 'fits'],
  labels: const <String, String>{'fits': 'All in view'},
  captions: const <String, String>{
    'weeks': 'Move from week to week.',
    'pay-periods': 'Each period with its hours, and a way to see them all.',
    'pinned': 'It stays at the top and folds as the page scrolls.',
    'one-line': 'Just the name of each record.',
    'fits': 'When every record fits, the row stays still.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front: the band behind a pinned rail, the strip, each cell and its lines, the press
  // layer and the focus ring over a cell, then the actions under the strip.
  parts: const <SpecimenPart>[
    (id: 'band', label: 'Band'),
    (id: 'strip', label: 'Strip'),
    (id: 'cell', label: 'Cell'),
    (id: 'kicker', label: 'Small line'),
    (id: 'label', label: 'Label'),
    (id: 'amount', label: 'Amount'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'actions', label: 'Actions'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'cell-height', label: 'Cell', part: 'cell'),
    const SpecimenMeasure.inset(
      id: 'above',
      label: 'Above the cells',
      part: 'cell',
      within: 'strip',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
    ),
    // Only where nothing scrolls does the first cell stand at the margin.
    const SpecimenMeasure.inset(
      id: 'side-margin',
      label: 'Side margin',
      part: 'cell',
      within: 'strip',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
      variants: <String>['fits'],
    ),
    const SpecimenMeasure.gap(
      id: 'kicker-gap',
      label: 'Gap',
      from: 'kicker',
      to: 'label',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.gap(
      id: 'amount-gap',
      label: 'Gap',
      from: 'label',
      to: 'amount',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'cell',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
    ),
    const SpecimenMeasure.height(id: 'actions', label: 'Actions', part: 'actions', token: 'affordance.touchTarget'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    // In a scene's slot, the bare rail to the slot's width: the scene is the page.
    if (args.slot != null) return _Live(key: ValueKey<String>(args.variant), variant: args.variant);
    final Size screen = args.screen?.size ?? phoneScreen;
    if (args.variant != 'pinned') {
      // It runs from edge to edge of the phone, so the cells overflow as they would there.
      return SizedBox(
        width: screen.width,
        child: _Live(key: ValueKey<String>(args.variant), variant: args.variant),
      );
    }
    // A whole screen of its own: on a page of tiles the page scrolls, not the screen in a tile.
    return IgnorePointer(
      ignoring: !args.byHand,
      child: SizedBox.fromSize(size: screen, child: const _Timesheet()),
    );
  },
);

const String _dash = ' – ';

const List<AuraSequenceItem<int>> _weeks = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, kicker: '2 weeks ago', label: 'Nov 17${_dash}23'),
  AuraSequenceItem<int>(id: 1, kicker: 'Last week', label: 'Nov 24${_dash}30'),
  AuraSequenceItem<int>(id: 2, kicker: 'This week', label: 'Dec 1${_dash}7'),
  AuraSequenceItem<int>(id: 3, kicker: 'Next week', label: 'Dec 8${_dash}14'),
  AuraSequenceItem<int>(id: 4, kicker: 'In 2 weeks', label: 'Dec 15${_dash}21'),
];

const List<AuraSequenceItem<int>> _periods = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, kicker: 'Past period', label: 'Oct 30${_dash}Nov 12', amount: '78:30 hours'),
  AuraSequenceItem<int>(id: 1, kicker: 'Last period', label: 'Nov 13${_dash}26', amount: '80:00 hours'),
  AuraSequenceItem<int>(id: 2, kicker: 'Current period', label: 'Nov 27${_dash}Dec 10', amount: '64:00 hours'),
  AuraSequenceItem<int>(id: 3, kicker: 'Next period', label: 'Dec 11${_dash}24'),
];

const List<AuraSequenceItem<int>> _months = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, label: 'August'),
  AuraSequenceItem<int>(id: 1, label: 'September'),
  AuraSequenceItem<int>(id: 2, label: 'October'),
  AuraSequenceItem<int>(id: 3, label: 'November'),
  AuraSequenceItem<int>(id: 4, label: 'December'),
];

/// A leave balance read on three dates.
const List<AuraSequenceItem<int>> _readings = <AuraSequenceItem<int>>[
  AuraSequenceItem<int>(id: 0, label: 'Today', amount: '32:00 hours'),
  AuraSequenceItem<int>(id: 1, label: 'Year end', amount: '48:00 hours'),
  AuraSequenceItem<int>(id: 2, label: 'Custom'),
];

String _place(int index, int count) => '${index + 1} of $count';

AuraSectionHeaderActions _allPeriods() => const AuraSectionHeaderActions(
  items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'All periods', onPressed: noop)],
);

/// One rail that a tap moves, as a page would.
class _Live extends StatefulWidget {
  const _Live({super.key, required this.variant});

  final String variant;

  @override
  State<_Live> createState() => _LiveState();
}

class _LiveState extends State<_Live> {
  late int _chosen = switch (widget.variant) {
    'one-line' => 3,
    'fits' => 0,
    _ => 2,
  };

  @override
  Widget build(BuildContext context) {
    final (List<AuraSequenceItem<int>> items, String name, bool actions) = switch (widget.variant) {
      'weeks' => (_weeks, 'Weeks', false),
      'one-line' => (_months, 'Months', false),
      'fits' => (_readings, 'Balance on', false),
      _ => (_periods, 'Pay periods', true),
    };
    return AuraSequenceRail<int>(
      items: items,
      selectedId: _chosen,
      onSelected: (int id) => setState(() => _chosen = id),
      semanticLabel: name,
      variant: widget.variant == 'pinned' ? AuraSequenceRailVariant.pinned : AuraSequenceRailVariant.inline,
      actions: actions ? _allPeriods() : null,
      positionLabelBuilder: _place,
    );
  }
}

/// A timesheet: the pay periods pinned at the top, and the days of the chosen one under them. A
/// sideways swipe on the days moves to the next or the last period.
class _Timesheet extends StatefulWidget {
  const _Timesheet();

  @override
  State<_Timesheet> createState() => _TimesheetState();
}

class _TimesheetState extends State<_Timesheet> {
  int _period = 2;

  @override
  Widget build(BuildContext context) => AuraScreen(
    pageSwipe: true,
    pinned: AuraSequenceRail<int>(
      items: _periods,
      selectedId: _period,
      onSelected: (int id) => setState(() => _period = id),
      semanticLabel: 'Pay periods',
      variant: AuraSequenceRailVariant.pinned,
      actions: _allPeriods(),
      positionLabelBuilder: _place,
    ),
    children: <Widget>[
      const AuraSectionHeader(label: 'Days', level: AuraSectionHeaderLevel.h2),
      for (final _Day day in _days(_period))
        AuraListRow(title: day.title, subtitle: day.where, right: day.hours).fullBleed(),
    ],
  );
}

typedef _Day = ({String title, String where, String hours});

const List<String> _weekdays = <String>['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const List<String> _monthNames = <String>['Oct', 'Nov', 'Dec'];

/// The ten weekdays of a period: worked, one short, or still to come.
List<_Day> _days(int period) {
  // Each period runs two weeks from a Friday: Oct 30, Nov 13, Nov 27, Dec 11.
  final DateTime start = DateTime(2026, 10, 30).add(Duration(days: 14 * period));
  final List<_Day> days = <_Day>[];
  for (int i = 0; i < 14; i++) {
    final DateTime date = start.add(Duration(days: i));
    if (date.weekday > DateTime.friday) continue;
    final String title = '${_weekdays[date.weekday - 1]}, ${_monthNames[date.month - 10]} ${date.day}';
    final int n = days.length;
    final _Day day = switch (period) {
      // Past: one short day.
      0 when n == 4 => (title: title, where: 'Office, left early', hours: '6:30'),
      // Current: two days still to come.
      2 when n >= 8 => (title: title, where: 'Scheduled', hours: '8:00'),
      // Next: all to come.
      3 => (title: title, where: 'Scheduled', hours: '8:00'),
      _ => (title: title, where: n.isEven ? 'Office' : 'From home', hours: '8:00'),
    };
    days.add(day);
  }
  return days;
}
