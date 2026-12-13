import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The filter sheet on a box that stands for the screen, the scrim behind it, over a list of
/// requests to approve: one long group of types, a sort order and statuses, all three groups,
/// ticks that leave nothing, everything at its start, and the sort menu open under its field.
/// Every one answers: a tick or a pick changes the count at once, and Reset puts it all back.
final Specimen specimen = Specimen(
  id: 'filter-sheet',
  variants: const <String>[
    'types',
    'sort-and-status',
    'three-groups',
    'no-matches',
    'nothing-to-reset',
    'menu-open',
  ],
  captions: const <String, String>{
    'types': 'Tick a few types and the button counts what is left.',
    'sort-and-status': 'An order to pick and statuses to tick.',
    'three-groups': 'Three groups, the most it holds.',
    'no-matches': 'When nothing is left, the button says so.',
    'nothing-to-reset': 'Reset waits until something changes.',
    'menu-open': 'The order opens a short menu under its field.',
  },
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'scrim', label: 'Scrim'),
    (id: 'surface', label: 'Surface'),
    (id: 'grabber', label: 'Grabber'),
    (id: 'title', label: 'Title'),
    (id: 'close', label: 'Close'),
    (id: 'group', label: 'Group'),
    (id: 'caption', label: 'Caption'),
    (id: 'row', label: 'Row'),
    (id: 'divider', label: 'Line'),
    (id: 'field', label: 'Field'),
    (id: 'footer', label: 'Footer'),
    (id: 'reset', label: 'Reset'),
    (id: 'results', label: 'Results button'),
    (id: 'catcher', label: 'Menu catcher'),
    (id: 'panel', label: 'Menu'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'body-side',
      label: 'Side padding',
      part: 'group',
      within: 'surface',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.gap(
      id: 'caption-gap',
      label: 'Gap',
      from: 'caption',
      to: 'row',
      axis: Axis.vertical,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.height(id: 'row-height', label: 'Row height', part: 'row', token: 'spacing.rowH'),
    const SpecimenMeasure.height(id: 'line', label: 'Line', part: 'divider'),
    const SpecimenMeasure.gap(
      id: 'group-gap',
      label: 'Between groups',
      from: 'field',
      to: 'caption',
      axis: Axis.vertical,
      token: 'spacing.s5',
      // Under the open menu the gap is covered.
      variants: <String>['sort-and-status', 'three-groups', 'nothing-to-reset'],
    ),
    const SpecimenMeasure.inset(
      id: 'footer-side',
      label: 'Footer padding',
      // At the end: Reset reaches s2 into the padding at the start, so its words meet the body's.
      part: 'results',
      within: 'footer',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-top',
      label: 'Footer padding',
      part: 'results',
      within: 'footer',
      edge: MeasureEdge.top,
      token: 'spacing.s5',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-bottom',
      label: 'Footer padding',
      part: 'results',
      within: 'footer',
      edge: MeasureEdge.bottom,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'reset-gap',
      label: 'Gap',
      from: 'reset',
      to: 'results',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget open = _Filtered(key: ValueKey<String>(args.variant), variant: args.variant);
    return args.slot == Scene.overlay ? open : PhoneScreen(child: open);
  },
);

/// The sheet open over what is behind it: the scrim, the sheet on it. The scrim is the sheet's
/// own.
class _Open extends StatelessWidget {
  const _Open({required this.sheet});

  final Widget sheet;

  @override
  Widget build(BuildContext context) => Stack(
    fit: StackFit.expand,
    children: <Widget>[
      const Scrim(AuraSheet.scrimOf),
      // Over a scene, the sheet's surface is what the page counts as lit.
      SceneLit(part: 'surface', child: sheet),
    ],
  );
}

// ---------------------------------------------------------------------------------------------
// Content: forty requests to approve, by type and status.

enum _Sort { soonest, latest, mostHours }

enum _Status { pending, approved, denied }

enum _Type { timeOff, expenses, timecards, overtime, shiftSwaps, training, travel, mileage }

const List<AuraSelectOption<_Sort>> _sorts = <AuraSelectOption<_Sort>>[
  AuraSelectOption<_Sort>(value: _Sort.soonest, label: 'Soonest first'),
  AuraSelectOption<_Sort>(value: _Sort.latest, label: 'Latest first'),
  AuraSelectOption<_Sort>(value: _Sort.mostHours, label: 'Most hours'),
];

const List<AuraFilterOption<_Status>> _statuses = <AuraFilterOption<_Status>>[
  AuraFilterOption<_Status>(value: _Status.pending, label: 'Pending'),
  AuraFilterOption<_Status>(value: _Status.approved, label: 'Approved'),
  AuraFilterOption<_Status>(value: _Status.denied, label: 'Denied'),
];

const List<AuraFilterOption<_Type>> _types = <AuraFilterOption<_Type>>[
  AuraFilterOption<_Type>(value: _Type.timeOff, label: 'Time off'),
  AuraFilterOption<_Type>(value: _Type.expenses, label: 'Expenses'),
  AuraFilterOption<_Type>(value: _Type.timecards, label: 'Timecards'),
  AuraFilterOption<_Type>(value: _Type.overtime, label: 'Overtime'),
  AuraFilterOption<_Type>(value: _Type.shiftSwaps, label: 'Shift swaps'),
  AuraFilterOption<_Type>(value: _Type.training, label: 'Training'),
  AuraFilterOption<_Type>(value: _Type.travel, label: 'Travel'),
  AuraFilterOption<_Type>(value: _Type.mileage, label: 'Mileage'),
];

const _Status _p = _Status.pending, _a = _Status.approved, _d = _Status.denied;

/// The status of each request, by type.
const Map<_Type, List<_Status>> _requests = <_Type, List<_Status>>{
  _Type.timeOff: <_Status>[_p, _p, _a, _a, _a, _d, _p],
  _Type.expenses: <_Status>[_p, _a, _a, _d, _p],
  _Type.timecards: <_Status>[_p, _p, _p, _a, _a, _a, _a, _d, _p],
  _Type.overtime: <_Status>[_p, _a, _a, _p],
  _Type.shiftSwaps: <_Status>[_a, _p, _p, _a, _d, _a],
  _Type.training: <_Status>[_a, _p, _a],
  _Type.travel: <_Status>[_p, _a, _a, _d],
  _Type.mileage: <_Status>[_p, _a],
};

/// The page's filters: what the sheet shows, changed by it at once.
class _Filters extends ChangeNotifier {
  _Filters({
    this.sort = _Sort.soonest,
    Set<_Status> statuses = const <_Status>{},
    Set<_Type> types = const <_Type>{},
  }) : statuses = <_Status>{...statuses},
       types = <_Type>{...types};

  _Sort sort;
  final Set<_Status> statuses;
  final Set<_Type> types;

  bool get atStart => sort == _Sort.soonest && statuses.isEmpty && types.isEmpty;

  int get count {
    int n = 0;
    for (final MapEntry<_Type, List<_Status>> e in _requests.entries) {
      if (types.isNotEmpty && !types.contains(e.key)) continue;
      n += e.value.where((_Status s) => statuses.isEmpty || statuses.contains(s)).length;
    }
    return n;
  }

  void setSort(_Sort value) {
    sort = value;
    notifyListeners();
  }

  void toggleStatus(_Status value) {
    if (!statuses.remove(value)) statuses.add(value);
    notifyListeners();
  }

  void toggleType(_Type value) {
    if (!types.remove(value)) types.add(value);
    notifyListeners();
  }

  void reset() {
    sort = _Sort.soonest;
    statuses.clear();
    types.clear();
    notifyListeners();
  }
}

typedef _Group = AuraFilterGroup Function(_Filters filters);

AuraFilterGroup _sortGroup(_Filters f) => AuraFilterGroup.value<_Sort>(
  caption: 'Sort by',
  options: _sorts,
  value: f.sort,
  placeholder: 'Choose an order',
  onChanged: f.setSort,
);

AuraFilterGroup _statusGroup(_Filters f) => AuraFilterGroup.options<_Status>(
  caption: 'Status',
  options: _statuses,
  selected: f.statuses,
  onToggle: f.toggleStatus,
);

AuraFilterGroup _typeGroup(_Filters f) => AuraFilterGroup.options<_Type>(
  caption: 'Request type',
  options: _types,
  selected: f.types,
  onToggle: f.toggleType,
);

String _results(int n) => n == 0 ? 'No matches' : 'Show $n ${n == 1 ? 'request' : 'requests'}';

/// Each form: where its filters start, and its groups.
(_Filters, List<_Group>) _form(String variant) => switch (variant) {
  'sort-and-status' => (
    _Filters(sort: _Sort.latest, statuses: <_Status>{_p}),
    <_Group>[_sortGroup, _statusGroup],
  ),
  'three-groups' => (
    _Filters(statuses: <_Status>{_p}, types: <_Type>{_Type.timeOff}),
    <_Group>[_sortGroup, _statusGroup, _typeGroup],
  ),
  'no-matches' => (
    _Filters(statuses: <_Status>{_d}, types: <_Type>{_Type.overtime}),
    <_Group>[_statusGroup, _typeGroup],
  ),
  'nothing-to-reset' => (_Filters(), <_Group>[_sortGroup, _statusGroup]),
  'menu-open' => (_Filters(statuses: <_Status>{_p}), <_Group>[_sortGroup, _statusGroup]),
  _ => (_Filters(types: <_Type>{_Type.timeOff, _Type.expenses}), <_Group>[_typeGroup]),
};

// ---------------------------------------------------------------------------------------------
// The sheet in place, over its own navigator so the sort menu opens inside the screen.

class _Filtered extends StatefulWidget {
  const _Filtered({super.key, required this.variant});

  final String variant;

  @override
  State<_Filtered> createState() => _FilteredState();
}

class _FilteredState extends State<_Filtered> {
  late final _Filters _filters;
  late final List<_Group> _groups;
  final GlobalKey _page = GlobalKey();

  @override
  void initState() {
    super.initState();
    final (_Filters filters, List<_Group> groups) = _form(widget.variant);
    _filters = filters;
    _groups = groups;
    if (widget.variant == 'menu-open') WidgetsBinding.instance.addPostFrameCallback(_openMenu);
  }

  @override
  void dispose() {
    _filters.dispose();
    super.dispose();
  }

  /// Presses the sort field, as a person would, once the sheet is laid out.
  void _openMenu(Duration _) {
    final BuildContext? page = _page.currentContext;
    if (!mounted || page == null) return;
    AuraSelectField<_Sort>? field;
    void visit(Element element) {
      final Widget w = element.widget;
      if (w is AuraSelectField<_Sort>) field = w;
      if (field == null) element.visitChildren(visit);
    }

    page.visitChildElements(visit);
    field?.onPressed?.call();
  }

  @override
  Widget build(BuildContext context) => LocalOverlay(
    page: (BuildContext context) => KeyedSubtree(
      key: _page,
      child: _Open(
        sheet: ListenableBuilder(
          listenable: _filters,
          builder: (BuildContext context, Widget? _) => AuraFilterSheet(
            title: 'Filters',
            closeSemanticLabel: 'Close filters',
            groups: <AuraFilterGroup>[for (final _Group g in _groups) g(_filters)],
            resultsLabel: _results(_filters.count),
            resetLabel: 'Reset filters',
            onReset: _filters.atStart ? null : _filters.reset,
          ),
        ),
      ),
    ),
  );
}
