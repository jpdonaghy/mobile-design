import 'dart:async';

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The multi-select sheet on a box that stands for the screen, the scrim behind it: a long list
/// with search and filters, standing as tall as a sheet goes; a short one, and so a short sheet;
/// search alone with the picks listed first, every row picked, nothing picked with its note, rows
/// that cannot be changed, nothing matching, the sheet keeping the height it opened at, and a
/// live one to open, pick and save. `data-state` of `committing` or `failed` presses the save
/// button for you, against an answer that never comes or one that fails.
final Specimen specimen = Specimen(
  id: 'multi-select-sheet',
  variants: const <String>[
    'search-and-filters',
    'short-list',
    'search-only',
    'all-selected',
    'nothing-picked',
    'locked',
    'no-matches',
    'live',
  ],
  captions: const <String, String>{
    'search-and-filters': 'A long list fills the sheet, with search, filters and its picks on top.',
    'short-list': 'A short list makes a short sheet.',
    'search-only': 'Search alone, with the names already picked listed first.',
    'all-selected': 'With every row picked, Select all shows a check.',
    'nothing-picked': 'With nothing picked, a note says what Apply will do.',
    'locked': 'Some rows cannot be changed.',
    'no-matches': 'When nothing matches, the sheet keeps its height.',
    'live': 'Open it, pick a few and save.',
  },
  states: const <SpecimenState>[(id: 'committing', label: 'Saving'), (id: 'failed', label: 'Not saved')],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'scrim', label: 'Scrim'),
    (id: 'surface', label: 'Surface'),
    (id: 'grabber', label: 'Grabber'),
    (id: 'kicker', label: 'Kicker'),
    (id: 'title', label: 'Title'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'close', label: 'Close'),
    (id: 'failure-banner', label: 'Failure'),
    (id: 'search-field', label: 'Search'),
    (id: 'filter-chip', label: 'Filter'),
    (id: 'select-all', label: 'Select all'),
    (id: 'select-all-checkbox', label: 'Select all box'),
    (id: 'select-all-label', label: 'Select all label'),
    (id: 'count', label: 'Count'),
    (id: 'clear', label: 'Clear'),
    (id: 'row', label: 'Row'),
    (id: 'applied-divider', label: 'Picks line'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'checkbox', label: 'Checkbox'),
    (id: 'check', label: 'Check'),
    (id: 'label', label: 'Label'),
    (id: 'description', label: 'Description'),
    (id: 'supporting-line', label: 'Extra line'),
    (id: 'trailing', label: 'Value'),
    (id: 'trailing-label', label: 'Value label'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'empty-results', label: 'No matches'),
    (id: 'status-line', label: 'Hint'),
    (id: 'primary', label: 'Save button'),
    (id: 'secondary', label: 'Cancel'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'row-height',
      label: 'Row height',
      part: 'row',
      token: 'spacing.rowH',
      // Rows of one line rest at the minimum; rows with a second line or a figure's label grow past it.
      variants: <String>['search-only'],
    ),
    const SpecimenMeasure.inset(
      id: 'row-side',
      label: 'Side padding',
      part: 'checkbox',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.width(id: 'checkbox-size', label: 'Checkbox', part: 'checkbox'),
    const SpecimenMeasure.gap(
      id: 'checkbox-gap',
      label: 'Gap',
      from: 'checkbox',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'value-side',
      label: 'Side padding',
      part: 'trailing',
      within: 'row',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.height(
      id: 'select-all-height',
      label: 'Select all row',
      part: 'select-all',
      token: 'spacing.rowH',
    ),
    const SpecimenMeasure.inset(
      id: 'select-all-side',
      label: 'Side padding',
      part: 'select-all-checkbox',
      within: 'select-all',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.gap(
      id: 'select-all-gap',
      label: 'Gap',
      from: 'select-all-checkbox',
      to: 'select-all-label',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'count-gap',
      label: 'Gap',
      from: 'select-all-label',
      to: 'count',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.inset(
      id: 'clear-side',
      label: 'Side padding',
      part: 'clear',
      within: 'select-all',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.gap(
      id: 'picks-gap',
      label: 'Gap',
      from: 'row',
      to: 'applied-divider',
      axis: Axis.vertical,
      token: 'spacing.s2',
      // The one picked name, then the line under it.
      variants: <String>['search-only'],
    ),
    const SpecimenMeasure.height(id: 'search-height', label: 'Search', part: 'search-field'),
    const SpecimenMeasure.gap(
      id: 'search-gap',
      label: 'Gap',
      from: 'search-field',
      to: 'filter-chip',
      axis: Axis.vertical,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-top',
      label: 'Footer padding',
      part: 'primary',
      within: 'footer',
      edge: MeasureEdge.top,
      token: 'spacing.s5',
      // With nothing picked the note comes first.
      variants: <String>[
        'search-and-filters',
        'short-list',
        'search-only',
        'all-selected',
        'locked',
        'no-matches',
      ],
    ),
    const SpecimenMeasure.inset(
      id: 'hint-top',
      label: 'Footer padding',
      part: 'status-line',
      within: 'footer',
      edge: MeasureEdge.top,
      token: 'spacing.s5',
    ),
    const SpecimenMeasure.gap(
      id: 'hint-gap',
      label: 'Gap',
      from: 'status-line',
      to: 'primary',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'button-gap',
      label: 'Gap',
      from: 'primary',
      to: 'secondary',
      axis: Axis.vertical,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.inset(
      id: 'footer-bottom',
      label: 'Footer padding',
      part: 'secondary',
      within: 'footer',
      edge: MeasureEdge.bottom,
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
    // Over a page the live one rests as its first form: the sheet open, answering as the others do.
    final bool live = args.variant == 'live' && args.slot != Scene.overlay;
    if (live) return const _Live();
    final Widget sheet = _Acted(
      key: ValueKey<String>('${args.variant}/${args.state}'),
      query: args.variant == 'no-matches' ? 'Jordan' : null,
      commit: args.state == 'committing' || args.state == 'failed',
      child: _sheet(args.variant, _gate(context, args.state)),
    );
    return args.slot == Scene.overlay ? _Open(child: sheet) : PhoneScreen(child: _Open(child: sheet));
  },
);

typedef _Gate = Future<AuraMultiSelectCommitResult> Function(List<String> selection);

/// How long the pretend server takes to answer: a few of the theme's slow steps.
Duration _serverWait(BuildContext context) => context.aura.motion.durSlow * 4;

const AuraMultiSelectCommitResult _failure = AuraMultiSelectCommitResult.failure(
  title: 'Could not save',
  message: 'Two rows changed while you were choosing. Check them and try again.',
);

/// In place, saving waits for the pretend server and then returns to rest; the states hold it
/// waiting, or fail it.
_Gate _gate(BuildContext context, String? state) {
  final Duration wait = _serverWait(context);
  return switch (state) {
    'committing' => (_) => Completer<AuraMultiSelectCommitResult>().future,
    'failed' => (_) async => _failure,
    _ => (_) => Future<AuraMultiSelectCommitResult>.delayed(
      wait,
      () => const AuraMultiSelectCommitResult.success(),
    ),
  };
}

/// The sheet open over what is behind it: the scrim, the sheet on it. The scrim is the one its
/// route draws: halved where the scene declares its screen behind and the sheet is glass.
class _Open extends StatelessWidget {
  const _Open({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      Stack(fit: StackFit.expand, children: <Widget>[const Scrim(AuraSheet.scrimOf), child]);
}

/// Does what a person would, once the sheet is laid out: types a search, presses save.
class _Acted extends StatefulWidget {
  const _Acted({super.key, required this.child, this.query, this.commit = false});

  final Widget child;
  final String? query;
  final bool commit;

  @override
  State<_Acted> createState() => _ActedState();
}

class _ActedState extends State<_Acted> {
  @override
  void initState() {
    super.initState();
    if (widget.query != null || widget.commit) WidgetsBinding.instance.addPostFrameCallback(_act);
  }

  void _act(Duration _) {
    if (!mounted) return;
    AuraSearchField? search;
    AuraButton? save;
    void visit(Element element) {
      final Widget w = element.widget;
      if (w is AuraSearchField) search = w;
      if (w is AuraButton && w.full && w.variant == AuraButtonVariant.primary) save = w;
      element.visitChildren(visit);
    }

    context.visitChildElements(visit);
    final String? query = widget.query;
    if (query != null && search != null) {
      search!.controller.text = query;
      search!.onChanged?.call(query);
    }
    if (widget.commit) save?.onPressed?.call();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

// ---------------------------------------------------------------------------------------------
// Content

typedef _Card = ({String name, String role, String hours, bool late});

const List<_Card> _cards = <_Card>[
  (name: 'Dana Ortiz', role: 'Cashier', hours: '38.5', late: false),
  (name: 'Sam Lee', role: 'Stock', hours: '42.0', late: false),
  (name: 'Ana Ruiz', role: 'Bakery', hours: '36.0', late: true),
  (name: 'Priya Shah', role: 'Cashier', hours: '40.0', late: false),
  (name: 'Marcus Bell', role: 'Night crew', hours: '44.5', late: false),
  (name: 'Lena Fischer', role: 'Deli', hours: '32.0', late: true),
  (name: 'Tomas Vidal', role: 'Stock', hours: '39.0', late: false),
  (name: 'Grace Okafor', role: 'Customer service', hours: '41.5', late: false),
  (name: 'Noah Kim', role: 'Cashier', hours: '24.0', late: false),
  (name: 'Hana Sato', role: 'Bakery', hours: '37.5', late: true),
  (name: 'Owen Price', role: 'Night crew', hours: '40.0', late: false),
  (name: 'Mia Novak', role: 'Deli', hours: '45.0', late: false),
  (name: 'Felix Grant', role: 'Stock', hours: '35.0', late: false),
  (name: 'Zara Hughes', role: 'Customer service', hours: '38.0', late: true),
];

final List<AuraMultiSelectOption<String>> _timecards = <AuraMultiSelectOption<String>>[
  for (int i = 0; i < _cards.length; i++)
    AuraMultiSelectOption<String>(
      value: 'timecard-$i',
      label: _cards[i].name,
      description: '${_cards[i].role} · 1 to 7 December',
      supportingLines: <String>[if (_cards[i].late) 'Late punch on Tuesday'],
      trailing: _cards[i].hours,
      trailingLabel: 'hours',
      searchTerms: <String>['E-${1040 + i}'],
    ),
];

final List<AuraMultiSelectFilter<String>> _cardFilters = <AuraMultiSelectFilter<String>>[
  AuraMultiSelectFilter<String>(label: 'All', matches: (_) => true),
  AuraMultiSelectFilter<String>(
    label: 'Overtime',
    matches: (AuraMultiSelectOption<String> o) => double.parse(o.trailing!) > 40,
  ),
  AuraMultiSelectFilter<String>(
    label: 'Late punches',
    matches: (AuraMultiSelectOption<String> o) => o.supportingLines.isNotEmpty,
  ),
];

const List<String> _people = <String>[
  'Ana Ruiz',
  'Dana Ortiz',
  'Felix Grant',
  'Grace Okafor',
  'Hana Sato',
  'Lena Fischer',
  'Marcus Bell',
  'Mia Novak',
  'Noah Kim',
  'Owen Price',
  'Priya Shah',
  'Sam Lee',
];

const List<(String, String)> _teams = <(String, String)>[
  ('Front tills', '8 people'),
  ('Bakery', '4 people'),
  ('Deli counter', '5 people'),
  ('Stockroom', '6 people'),
  ('Customer service', '3 people'),
  ('Night crew', '7 people'),
];

const List<(String, String, bool)> _stores = <(String, String, bool)>[
  ('Store 12', 'Your home store', false),
  ('Store 4', 'Riverside', true),
  ('Store 7', 'Market Street', true),
  ('Store 15', 'Airport, closed for works', false),
  ('Store 21', 'Old Town', true),
];

const List<String> _departments = <String>['Front end', 'Bakery', 'Deli', 'Produce', 'Stockroom', 'Pharmacy'];

String _selected(int n) => '$n selected';

String _results(int n) => 'Select all $n ${n == 1 ? 'result' : 'results'}';

AuraMultiSelectSheet<String> _approve({required _Gate gate, String? subtitle, List<String>? initial}) =>
    AuraMultiSelectSheet<String>(
      title: 'Approve timecards',
      subtitle: subtitle ?? 'Week of 1 December',
      closeSemanticLabel: 'Close timecard selection',
      options: _timecards,
      initialValues: initial ?? const <String>['timecard-0', 'timecard-3', 'timecard-6'],
      selectedCountLabelBuilder: _selected,
      commitLabelBuilder: (int n) => 'Approve ($n)',
      cancelLabel: 'Cancel',
      selectAllLabel: 'Select all',
      selectAllResultsLabelBuilder: _results,
      clearLabel: 'Clear',
      selectedSemanticLabel: 'Selected',
      notSelectedSemanticLabel: 'Not selected',
      emptyResultsLabel: 'No matching timecards',
      searchPlaceholder: 'Search by name or number',
      searchSemanticLabel: 'Search timecards',
      clearSearchSemanticLabel: 'Clear search',
      filters: _cardFilters,
      onCommit: gate,
    );

AuraMultiSelectSheet<String> _filterDepartments({required _Gate gate}) => AuraMultiSelectSheet<String>(
  kicker: 'Schedule filters',
  title: 'Departments',
  subtitle: 'Show shifts from these teams.',
  closeSemanticLabel: 'Close department filter',
  options: <AuraMultiSelectOption<String>>[
    for (final String name in _departments) AuraMultiSelectOption<String>(value: name, label: name),
  ],
  initialValues: const <String>[],
  selectedCountLabelBuilder: _selected,
  commitLabelBuilder: (int n) => 'Apply ($n)',
  cancelLabel: 'Cancel',
  emptySelectionHint: 'Nothing selected. Apply clears this one.',
  selectAllLabel: 'Select all',
  clearLabel: 'Clear',
  selectedSemanticLabel: 'Selected',
  notSelectedSemanticLabel: 'Not selected',
  emptyResultsLabel: 'No matching departments',
  onCommit: gate,
);

AuraMultiSelectSheet<String> _shareWith({
  required _Gate gate,
  required List<String> initial,
  List<(String, String)> teams = _teams,
}) => AuraMultiSelectSheet<String>(
  title: 'Share with teams',
  subtitle: 'They see the December schedule.',
  closeSemanticLabel: 'Close',
  options: <AuraMultiSelectOption<String>>[
    for (final (String name, String size) in teams)
      AuraMultiSelectOption<String>(
        value: name,
        label: name,
        trailing: size.split(' ').first,
        trailingLabel: 'people',
      ),
  ],
  initialValues: initial,
  selectedCountLabelBuilder: _selected,
  commitLabelBuilder: (int n) => 'Share ($n)',
  cancelLabel: 'Cancel',
  selectAllLabel: 'Select all',
  clearLabel: 'Clear',
  selectedSemanticLabel: 'Selected',
  notSelectedSemanticLabel: 'Not selected',
  emptyResultsLabel: 'No matching teams',
  onCommit: gate,
);

AuraMultiSelectSheet<String> _sheet(String variant, _Gate gate) => switch (variant) {
  // Three teams: the sheet stands only as tall as they need.
  'short-list' => _shareWith(gate: gate, initial: const <String>['Bakery'], teams: _teams.sublist(1, 4)),
  'all-selected' => _shareWith(
    gate: gate,
    initial: <String>[for (final (String name, String _) in _teams) name],
  ),
  'search-only' => AuraMultiSelectSheet<String>(
    title: 'Add people to the shift',
    subtitle: 'Saturday, 7:00 to 15:00',
    closeSemanticLabel: 'Close',
    options: <AuraMultiSelectOption<String>>[
      for (final String name in _people) AuraMultiSelectOption<String>(value: name, label: name),
    ],
    initialValues: const <String>['Grace Okafor'],
    selectedCountLabelBuilder: _selected,
    commitLabelBuilder: (int n) => 'Add ($n)',
    cancelLabel: 'Cancel',
    selectAllLabel: 'Select all',
    selectAllResultsLabelBuilder: _results,
    clearLabel: 'Clear',
    selectedSemanticLabel: 'Selected',
    notSelectedSemanticLabel: 'Not selected',
    emptyResultsLabel: 'No one by that name',
    searchPlaceholder: 'Search people',
    searchSemanticLabel: 'Search people',
    clearSearchSemanticLabel: 'Clear search',
    onCommit: gate,
  ),
  'locked' => AuraMultiSelectSheet<String>(
    title: 'Stores you work at',
    subtitle: 'Your home store stays on.',
    closeSemanticLabel: 'Close',
    options: <AuraMultiSelectOption<String>>[
      for (final (String name, String place, bool open) in _stores)
        AuraMultiSelectOption<String>(value: name, label: name, description: place, enabled: open),
    ],
    initialValues: const <String>['Store 12', 'Store 7'],
    selectedCountLabelBuilder: _selected,
    commitLabelBuilder: (int n) => 'Save ($n)',
    cancelLabel: 'Cancel',
    selectAllLabel: 'Select all',
    clearLabel: 'Clear',
    selectedSemanticLabel: 'Selected',
    notSelectedSemanticLabel: 'Not selected',
    emptyResultsLabel: 'No matching stores',
    onCommit: gate,
  ),
  'nothing-picked' => _filterDepartments(gate: gate),
  _ => _approve(gate: gate),
};

// ---------------------------------------------------------------------------------------------
// Live: a page in the box; its row opens the sheet, which rises over the page. The first save
// fails, as a busy server might; the second goes through.

class _Live extends StatelessWidget {
  const _Live();

  @override
  Widget build(BuildContext context) =>
      PhoneScreen(paper: false, child: LocalOverlay(page: (BuildContext context) => const _Week()));
}

class _Week extends StatefulWidget {
  const _Week();

  @override
  State<_Week> createState() => _WeekState();
}

class _WeekState extends State<_Week> {
  List<String> _approved = const <String>[];
  bool _failedOnce = false;

  @override
  void initState() {
    super.initState();
    // The sheet opens as the view does.
    WidgetsBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted) _open();
    });
  }

  Future<AuraMultiSelectCommitResult> _save(List<String> selection) async {
    await Future<void>.delayed(_serverWait(context));
    if (_failedOnce) return const AuraMultiSelectCommitResult.success();
    _failedOnce = true;
    return const AuraMultiSelectCommitResult.failure(
      title: 'Could not approve',
      message: 'The server is busy. Try again.',
    );
  }

  Future<void> _open() async {
    _failedOnce = false;
    final List<String>? picked = await showAuraMultiSelect<String>(
      context,
      barrierLabel: 'Close timecard selection',
      title: 'Approve timecards',
      subtitle: 'Week of 1 December',
      closeSemanticLabel: 'Close timecard selection',
      options: _timecards,
      initialValues: _approved,
      selectedCountLabelBuilder: _selected,
      commitLabelBuilder: (int n) => 'Approve ($n)',
      cancelLabel: 'Cancel',
      selectAllLabel: 'Select all',
      selectAllResultsLabelBuilder: _results,
      clearLabel: 'Clear',
      selectedSemanticLabel: 'Selected',
      notSelectedSemanticLabel: 'Not selected',
      emptyResultsLabel: 'No matching timecards',
      searchPlaceholder: 'Search by name or number',
      searchSemanticLabel: 'Search timecards',
      clearSearchSemanticLabel: 'Clear search',
      filters: _cardFilters,
      onCommit: _save,
    );
    if (mounted && picked != null) setState(() => _approved = picked);
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final int left = _timecards.length - _approved.length;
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
            child: Text('This week', style: aura.typography.headlineSmall(color: aura.colors.ink.primary)),
          ),
          AuraListRow(
            title: 'Timecards',
            subtitle: _approved.isEmpty ? 'None approved yet' : '${_approved.length} approved, $left to go',
            onTap: _open,
            last: true,
          ),
        ],
      ),
    );
  }
}
