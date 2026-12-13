import 'dart:async';

import 'package:aura/src/components/multi_select_sheet/multi_select_logic.dart';
import 'package:aura/src/components/multi_select_sheet/multi_select_row.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

// ---------------------------------------------------------------------------------------------
// Content

typedef _Card = (String name, String hours, bool late);

const List<_Card> _cards = <_Card>[
  ('Dana Ortiz', '38.5', true),
  ('Sam Lee', '42.0', false),
  ('Ana Ruiz', '36.0', true),
  ('Priya Shah', '40.0', false),
  ('Marcus Bell', '44.5', false),
  ('Lena Fischer', '32.0', true),
  ('Tomas Vidal', '39.0', false),
  ('Grace Okafor', '41.5', false),
  ('Noah Kim', '24.0', false),
  ('Hana Sato', '37.5', true),
  ('Owen Price', '40.0', false),
  ('Mia Novak', '45.0', false),
];

List<AuraMultiSelectOption<String>> _timecards() => <AuraMultiSelectOption<String>>[
  for (int i = 0; i < _cards.length; i++)
    AuraMultiSelectOption<String>(
      value: 'tc-$i',
      label: _cards[i].$1,
      description: '1 to 7 December',
      supportingLines: <String>[if (_cards[i].$3) 'Late punch on Tuesday'],
      trailing: _cards[i].$2,
      trailingLabel: 'hours',
      searchTerms: <String>['E-10${40 + i}'],
    ),
];

final List<AuraMultiSelectFilter<String>> _filters = <AuraMultiSelectFilter<String>>[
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

const List<String> _teamNames = <String>['Front tills', 'Bakery', 'Deli counter', 'Stockroom', 'Night crew'];

List<AuraMultiSelectOption<String>> _teams({bool locked = false}) => <AuraMultiSelectOption<String>>[
  for (final String t in _teamNames)
    AuraMultiSelectOption<String>(
      value: t,
      label: t,
      enabled: !locked || (t != 'Front tills' && t != 'Night crew'),
    ),
];

/// Eleven departments, one more than the threshold; one is written in lower case on purpose.
const List<String> _departmentNames = <String>[
  'Produce',
  'Stockroom',
  'bakery',
  'Deli',
  'Front end',
  'Pharmacy',
  'Floral',
  'Seafood',
  'Butcher',
  'Dairy',
  'Frozen',
];

List<AuraMultiSelectOption<String>> _departments([int count = 11]) => <AuraMultiSelectOption<String>>[
  for (final String d in _departmentNames.take(count)) AuraMultiSelectOption<String>(value: d, label: d),
];

const List<String> _peopleNames = <String>[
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

AuraMultiSelectSheet<String> _approve({
  List<String> initial = const <String>['tc-0', 'tc-3', 'tc-7'],
  List<AuraMultiSelectFilter<String>>? filters,
  Future<AuraMultiSelectCommitResult> Function(List<String>)? onCommit,
}) => AuraMultiSelectSheet<String>(
  title: 'Approve timecards',
  subtitle: 'Week of 1 December',
  closeSemanticLabel: 'Close timecard selection',
  options: _timecards(),
  initialValues: initial,
  selectedCountLabelBuilder: (int n) => '$n selected',
  commitLabelBuilder: (int n) => 'Approve ($n)',
  cancelLabel: 'Cancel',
  selectAllLabel: 'Select all',
  selectAllResultsLabelBuilder: (int n) => 'Select all $n results',
  clearLabel: 'Clear',
  selectedSemanticLabel: 'Selected',
  notSelectedSemanticLabel: 'Not selected',
  emptyResultsLabel: 'No matching timecards',
  searchPlaceholder: 'Search by name',
  searchSemanticLabel: 'Search timecards',
  clearSearchSemanticLabel: 'Clear search',
  filters: filters ?? _filters,
  onCommit: onCommit,
);

AuraMultiSelectSheet<String> _share({List<String> initial = const <String>['Bakery'], bool locked = false}) =>
    AuraMultiSelectSheet<String>(
      title: 'Share with teams',
      subtitle: 'They see the December schedule.',
      closeSemanticLabel: 'Close',
      options: _teams(locked: locked),
      initialValues: initial,
      selectedCountLabelBuilder: (int n) => '$n selected',
      commitLabelBuilder: (int n) => 'Share ($n)',
      cancelLabel: 'Cancel',
      selectAllLabel: 'Select all',
      clearLabel: 'Clear',
      selectedSemanticLabel: 'Selected',
      notSelectedSemanticLabel: 'Not selected',
      emptyResultsLabel: 'No matching teams',
    );

AuraMultiSelectSheet<String> _people({List<String> initial = const <String>['Owen Price', 'Grace Okafor']}) =>
    AuraMultiSelectSheet<String>(
      title: 'Add people to the shift',
      subtitle: 'Saturday, 7:00 to 15:00',
      closeSemanticLabel: 'Close',
      options: <AuraMultiSelectOption<String>>[
        for (final String name in _peopleNames) AuraMultiSelectOption<String>(value: name, label: name),
      ],
      initialValues: initial,
      selectedCountLabelBuilder: (int n) => '$n selected',
      commitLabelBuilder: (int n) => 'Add ($n)',
      cancelLabel: 'Cancel',
      selectAllLabel: 'Select all',
      clearLabel: 'Clear',
      selectedSemanticLabel: 'Selected',
      notSelectedSemanticLabel: 'Not selected',
      emptyResultsLabel: 'No one by that name',
    );

AuraMultiSelectSheet<String> _filterBy({List<String> initial = const <String>[]}) =>
    AuraMultiSelectSheet<String>(
      kicker: 'Schedule filters',
      title: 'Departments',
      closeSemanticLabel: 'Close',
      options: _departments(6),
      initialValues: initial,
      selectedCountLabelBuilder: (int n) => '$n selected',
      commitLabelBuilder: (int n) => 'Apply ($n)',
      cancelLabel: 'Cancel',
      emptySelectionHint: 'Nothing selected. Apply clears this one.',
      selectAllLabel: 'Select all',
      clearLabel: 'Clear',
      selectedSemanticLabel: 'Selected',
      notSelectedSemanticLabel: 'Not selected',
      emptyResultsLabel: 'No matching departments',
    );

// ---------------------------------------------------------------------------------------------
// Screens: a box that stands for the screen, the scrim over it, the sheet on it.

const Size _screenSize = Size(340, 680);

Widget _onScreen(Key key, Widget sheet, {TextDirection? direction}) {
  Widget screen = Builder(
    builder: (BuildContext context) {
      final aura = context.aura;
      return Container(
        key: key,
        width: _screenSize.width,
        height: _screenSize.height,
        decoration: BoxDecoration(
          color: aura.colors.surfaces.paper,
          border: Border.all(color: aura.colors.hairlines.line),
        ),
        child: Stack(
          fit: StackFit.expand,
          children: <Widget>[
            ColoredBox(color: AuraSheet.scrimOf(context)),
            sheet,
          ],
        ),
      );
    },
  );
  if (direction != null) screen = Directionality(textDirection: direction, child: screen);
  return screen;
}

Finder _in(String screen, Finder f) => find.descendant(of: find.byKey(ValueKey<String>(screen)), matching: f);

final Finder _commit = find.byWidgetPredicate(
  (Widget w) => w is AuraButton && w.full && w.variant == AuraButtonVariant.primary,
);

/// The commit button: the full-width primary button.
Finder _commitIn(String screen) => _in(screen, _commit);

/// The rendered box of the row that holds [label].
Rect _rowOf(WidgetTester tester, String label) =>
    tester.getRect(find.ancestor(of: find.text(label), matching: find.byType(MultiSelectRow<String>)));

Future<AuraPartRegistry> _pumpParts(
  WidgetTester tester,
  Widget sheet, {
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
  double textScale = 1,
  Size screen = const Size(360, 900),
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    SizedBox.fromSize(key: UniqueKey(), size: screen, child: sheet),
    density: density,
    direction: direction,
    textScale: textScale,
    size: screen,
  );
  await tester.pumpAndSettle();
  return parts;
}

/// The labels of the rows in view, top to bottom.
List<String> _listed(WidgetTester tester) {
  final List<MultiSelectRow<String>> rows = tester
      .widgetList<MultiSelectRow<String>>(find.byType(MultiSelectRow<String>))
      .toList();
  rows.sort(
    (MultiSelectRow<String> a, MultiSelectRow<String> b) =>
        tester.getTopLeft(find.byWidget(a)).dy.compareTo(tester.getTopLeft(find.byWidget(b)).dy),
  );
  return <String>[for (final MultiSelectRow<String> r in rows) r.option.label];
}

/// An app-like host: a theme, a local navigator, and a page whose context opens things.
Future<BuildContext> _host(WidgetTester tester) async {
  late BuildContext host;
  await tester.runAsync(loadAuraFonts);
  const Size size = Size(400, 800);
  tester.view
    ..physicalSize = size
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
  final AuraThemeData theme = AuraThemeData.compose();
  await tester.pumpWidget(
    MediaQuery(
      data: const MediaQueryData(size: size),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: AuraTheme(
          data: theme,
          child: DefaultTextStyle(
            style: theme.typography.body.copyWith(color: theme.colors.ink.primary),
            child: AuraOverlayScope.local(
              Navigator(
                onGenerateRoute: (RouteSettings s) => PageRouteBuilder<void>(
                  settings: s,
                  pageBuilder: (BuildContext c, Animation<double> a, Animation<double> b) {
                    host = c;
                    return const SizedBox.expand();
                  },
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
  return host;
}

Future<List<String>?> _open(
  BuildContext host,
  List<AuraMultiSelectOption<String>> options, {
  Future<AuraMultiSelectCommitResult> Function(List<String>)? onCommit,
  ValueChanged<bool>? onCommittingChanged,
}) => showAuraMultiSelect<String>(
  host,
  barrierLabel: 'Close teams',
  title: 'Share with teams',
  closeSemanticLabel: 'Close',
  options: options,
  initialValues: const <String>['Stockroom'],
  selectedCountLabelBuilder: (int n) => '$n selected',
  commitLabelBuilder: (int n) => 'Share ($n)',
  cancelLabel: 'Cancel',
  selectAllLabel: 'Select all',
  clearLabel: 'Clear',
  selectedSemanticLabel: 'Selected',
  notSelectedSemanticLabel: 'Not selected',
  emptyResultsLabel: 'No matching teams',
  onCommit: onCommit,
  onCommittingChanged: onCommittingChanged,
);

// ---------------------------------------------------------------------------------------------

void main() {
  // The golden. First row: the long list with search and filters, its picks first; a short list
  // with one picked; every row that can change picked; nothing matching; a long list without
  // search, its picks above the divider. Second row: committing; a failed commit; a row with
  // keyboard focus; right to left, filtered and searched; nothing picked, with the hint.
  for (final Brightness brightness in Brightness.values) {
    testWidgets('multi-select-sheet golden, ${brightness.name}', (WidgetTester tester) async {
      final Completer<AuraMultiSelectCommitResult> never = Completer<AuraMultiSelectCommitResult>();
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              _onScreen(const ValueKey<String>('rest'), _approve()),
              _onScreen(const ValueKey<String>('short'), _share()),
              _onScreen(
                const ValueKey<String>('all'),
                _share(
                  locked: true,
                  initial: const <String>['Front tills', 'Bakery', 'Deli counter', 'Stockroom'],
                ),
              ),
              _onScreen(const ValueKey<String>('none'), _approve()),
              _onScreen(const ValueKey<String>('applied'), _people()),
            ],
            <Widget>[
              _onScreen(const ValueKey<String>('committing'), _approve(onCommit: (_) => never.future)),
              _onScreen(
                const ValueKey<String>('failed'),
                _approve(
                  onCommit: (_) async => const AuraMultiSelectCommitResult.failure(
                    title: 'Could not approve',
                    message: 'Two timecards changed. Check them and try again.',
                  ),
                ),
              ),
              _onScreen(const ValueKey<String>('focused'), AuraShownState(focused: true, child: _share())),
              _onScreen(const ValueKey<String>('rtl'), _approve(), direction: TextDirection.rtl),
              _onScreen(const ValueKey<String>('empty'), _filterBy()),
            ],
          ]),
          brightness: brightness,
          size: Size(_screenSize.width * 5 + 24 * 6, _screenSize.height * 2 + 24 * 3),
        );
        await tester.pump();
        await tester.enterText(_in('none', find.byType(EditableText)), 'Jordan');
        await tester.tap(_commitIn('failed'));
        await tester.tap(_in('rtl', find.text('Overtime')));
        await tester.enterText(_in('rtl', find.byType(EditableText)), 'e');
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));
        // Pressed last, its spinner is drawn on its first frame, where the arc reads clearly.
        await tester.tap(_commitIn('committing'));
        await tester.pump();
        await expectGolden('multi-select-sheet', brightness);
      });
    });
  }

  group('dimensions', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('${density.name}: rows, checkbox, trailing, Select all and discovery', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pumpParts(tester, _approve(), density: density);
        final Rect row = parts['row'], check = parts['checkbox'], text = parts['text-column'];
        final Rect label = parts['label'], description = parts['description'];
        final Rect trailing = parts['trailing'], trailingLabel = parts['trailing-label'];

        expect(check.left - row.left, spacing.padScreen, reason: 'row start padding');
        expect(text.left - check.right, 12, reason: 'checkbox to text s3');
        expect(row.right - trailing.right, spacing.padScreen, reason: 'row end padding');
        expect(parts['trailing-column'].left - text.right, 12, reason: 'text to trailing s3');
        expect(trailing.height, 24, reason: 'title 20/24');
        expect(trailingLabel.top - trailing.bottom, 1, reason: 'trailing label listRowLineGap below');
        expect(parts['trailing-column'].center.dy, closeTo(row.center.dy, 0.5), reason: 'trailing centred');
        expect(label.height, 24, reason: 'label 16/24');
        expect(description.top - label.bottom, 1, reason: 'description listRowLineGap below');
        expect(text.top - row.top, 12, reason: 'row top padding s3');
        expect(row.bottom - text.bottom, 12, reason: 'row bottom padding s3');
        // A label, a description and a value with its label: 12 + 24 + 1 + 20 + 12, past every rowH.
        expect(_rowOf(tester, 'Grace Okafor').height, 69, reason: 'two line row with a value');

        // Select all: rowH tall, its checkbox in the rows' column, its label on the rows' label line.
        final Rect all = parts['select-all'], allBox = parts['select-all-checkbox'];
        final Rect allLabel = parts['select-all-label'], count = parts['count'], clear = parts['clear'];
        expect(all.height, spacing.rowH, reason: 'Select all row rowH, as the rows');
        expect(all.width, row.width, reason: 'Select all row spans the body');
        expect(allBox.left, check.left, reason: "in the rows' checkbox column");
        expect(allLabel.left, label.left, reason: "label starts where the rows' labels start");
        expect(allLabel.height, 24, reason: 'label 16/24');
        expect(count.left - allLabel.right, 8, reason: 'count s2 after the label');
        expect(count.height, 16, reason: 'metadata 12/16');
        for (final Rect r in <Rect>[allBox, allLabel, count, clear]) {
          expect(r.center.dy, closeTo(all.center.dy, 0.5), reason: 'centred on the row');
        }
        expect(all.right - clear.right, spacing.padScreen, reason: 'Clear at the end, padScreen in');
        expect(row.top, all.bottom, reason: 'the rows follow the Select all row');

        final Rect search = parts['search-field'];
        expect(search.height, 48, reason: 'search field 48');
        expect(parts['filter-chip'].top - search.bottom, 12, reason: 'search to chips s3');
        expect(search.left - parts['surface'].left, spacing.padScreen, reason: 'below-head side padding');

      });

      testWidgets('${density.name}: a row with one line is rowH tall', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pumpParts(tester, _share(), density: density);
        expect(parts['row'].height, spacing.rowH);
        expect(
          parts['checkbox'].center.dy,
          parts['label'].center.dy,
          reason: 'a lone label centres on its box',
        );
      });
    }

    testWidgets('the applied divider: 1 tall, s2 above and below, across the padded width', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(tester, _people(initial: const <String>['Owen Price']));
      final Rect divider = parts['applied-divider'], surface = parts['surface'];
      expect(divider.height, 1);
      expect(divider.left - surface.left, 20, reason: 'padScreen in from the start');
      expect(surface.right - divider.right, 20, reason: 'padScreen in from the end');
      expect(divider.top - _rowOf(tester, 'Owen Price').bottom, 8, reason: 's2 above');
      expect(_rowOf(tester, 'Ana Ruiz').top - divider.bottom, 8, reason: 's2 below');
    });

    testWidgets('the kicker sits s1 over the title; the hint is the footer status', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(tester, _filterBy());
      expect(parts['title'].top - parts['kicker'].bottom, 4, reason: 'kicker s1 above the title');
      expect(
        find.descendant(
          of: find.byType(AuraSheetActions),
          matching: find.text('Nothing selected. Apply clears this one.'),
        ),
        findsOneWidget,
      );
      expect(parts['status-line'].bottom, lessThan(parts['primary'].top));
      expect(parts.rectOf('clear'), isNull, reason: 'nothing picked: Clear takes no room');
    });

    testWidgets('rows of filter chips: run spacing 0, so the pills are s3 apart', (
      WidgetTester tester,
    ) async {
      final List<AuraMultiSelectFilter<String>> many = <AuraMultiSelectFilter<String>>[
        ..._filters,
        for (final String role in <String>['Cashiers', 'Night crew', 'Bakery', 'Deli'])
          AuraMultiSelectFilter<String>(label: role, matches: (_) => true),
      ];
      await _pumpParts(tester, _approve(filters: many));
      final List<Rect> pills = tester.widgetList<AuraChip>(find.byType(AuraChip)).map((AuraChip c) {
        return tester.getRect(find.byWidget(c));
      }).toList();
      final double firstTop = pills.first.top;
      final Rect firstRow = pills.firstWhere((Rect r) => r.top == firstTop);
      final Rect secondRow = pills.firstWhere((Rect r) => r.top > firstTop);
      expect(secondRow.top - firstRow.bottom, 12, reason: 'pills s3 apart');
    });

    testWidgets('the failure banner sits s3 over search', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        AuraShownState(
          focused: true,
          child: _approve(
            onCommit: (_) async => const AuraMultiSelectCommitResult.failure(title: 'Could not approve'),
          ),
        ),
      );
      await tester.tap(_commit);
      await tester.pumpAndSettle();
      expect(parts['search-field'].top - parts['failure-banner'].bottom, 12);
    });

    testWidgets('right to left: the checkboxes at the right, the trailing value and Clear at the left', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(tester, _approve(), direction: TextDirection.rtl);
      final Rect row = parts['row'];
      expect(row.right - parts['checkbox'].right, 20);
      expect(parts['trailing'].left - row.left, 20);
      expect(parts['select-all-checkbox'].right, parts['checkbox'].right);
      expect(parts['clear'].left - parts['select-all'].left, 20);
    });

    testWidgets('at 200% text nothing overflows, rows grow and the count gives way first', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(tester, _approve(), textScale: 2);
      expect(tester.takeException(), isNull);
      expect(parts['row'].height, greaterThan(56));
      expect(parts['label'].height, 48);
      expect(parts['select-all-label'].height, 48);
      expect(parts['clear'].left - parts['count'].right, greaterThanOrEqualTo(8));
      expect(parts['select-all'].height, greaterThanOrEqualTo(parts['clear'].height));
    });
  });

  group('logic', () {
    final List<AuraMultiSelectOption<String>> cards = _timecards();
    final List<AuraMultiSelectOption<String>> teams = _teams(locked: true);
    List<String> labels(List<AuraMultiSelectOption<String>> options) => <String>[
      for (final AuraMultiSelectOption<String> o in options) o.label,
    ];

    test('the draft keeps only values that name an option, disabled ones included', () {
      expect(multiSelectInitialDraft(teams, <String>['Night crew', 'Gone', 'Bakery']), <String>{
        'Night crew',
        'Bakery',
      });
    });

    test('values must be unique', () {
      expect(multiSelectValuesUnique(cards), isTrue);
      expect(
        multiSelectValuesUnique(<AuraMultiSelectOption<int>>[
          const AuraMultiSelectOption<int>(value: 1, label: 'One'),
          const AuraMultiSelectOption<int>(value: 1, label: 'Uno'),
        ]),
        isFalse,
      );
    });

    test('search and filters show above the threshold, when there is something to show', () {
      bool shows(int n, {bool search = true, bool filters = false}) => multiSelectShowsDiscovery(
        optionCount: n,
        searchThreshold: 10,
        hasSearch: search,
        hasFilters: filters,
      );
      expect(shows(10), isFalse);
      expect(shows(11), isTrue);
      expect(shows(11, search: false, filters: true), isTrue);
      expect(shows(11, search: false), isFalse);
    });

    test('applied first: ten options keep their source order', () {
      final List<AuraMultiSelectOption<String>> ten = _departments(10);
      final MultiSelectOrder<String> order = multiSelectOrder(ten, <String>[
        'Stockroom',
        'bakery',
        'Deli',
      ], searchThreshold: 10);
      expect(order.applied, isEmpty);
      expect(labels(order.rest), labels(ten));
    });

    test('applied first: eleven with picks list the picks first, by label ignoring case', () {
      final MultiSelectOrder<String> order = multiSelectOrder(_departments(), <String>[
        'Stockroom',
        'bakery',
        'Gone',
        'Deli',
      ], searchThreshold: 10);
      expect(labels(order.applied), <String>['bakery', 'Deli', 'Stockroom']);
      expect(labels(order.rest), <String>[
        'Produce',
        'Front end',
        'Pharmacy',
        'Floral',
        'Seafood',
        'Butcher',
        'Dairy',
        'Frozen',
      ]);
      expect(multiSelectView(order).divider, isTrue);
      // Eleven with nothing picked: one group, in source order.
      final MultiSelectOrder<String> none = multiSelectOrder(
        _departments(),
        const <String>[],
        searchThreshold: 10,
      );
      expect(none.applied, isEmpty);
      expect(labels(none.rest), _departmentNames);
    });

    test('applied first: a query that leaves one group shows no divider', () {
      final MultiSelectOrder<String> order = multiSelectOrder(_departments(), <String>[
        'Stockroom',
        'bakery',
      ], searchThreshold: 10);
      final MultiSelectView<String> onlyApplied = multiSelectView(order, query: 'BAK');
      expect(labels(onlyApplied.applied), <String>['bakery']);
      expect(onlyApplied.rest, isEmpty);
      expect(onlyApplied.divider, isFalse);
      final MultiSelectView<String> onlyRest = multiSelectView(order, query: 'fro');
      expect(onlyRest.applied, isEmpty);
      expect(labels(onlyRest.rest), <String>['Front end', 'Frozen']);
      expect(onlyRest.divider, isFalse);
      final MultiSelectView<String> both = multiSelectView(order, query: 'r');
      expect(labels(both.rows), <String>[
        'bakery',
        'Stockroom',
        'Produce',
        'Front end',
        'Pharmacy',
        'Floral',
        'Butcher',
        'Dairy',
        'Frozen',
      ]);
      expect(both.divider, isTrue);
    });

    test('search: trimmed, any case, label, description and search terms, never supporting lines', () {
      final AuraMultiSelectOption<String> ana = cards[2];
      expect(multiSelectMatches(ana, '  ana RUIZ '), isTrue);
      expect(multiSelectMatches(ana, 'december'), isTrue);
      expect(multiSelectMatches(ana, 'e-1042'), isTrue);
      expect(multiSelectMatches(ana, 'late punch'), isFalse);
      expect(multiSelectMatches(ana, '   '), isTrue);
    });

    test('the filter and the query combine', () {
      final List<String> names = labels(multiSelectVisible(cards, query: 'a', filter: _filters[1]));
      expect(names, <String>['Sam Lee', 'Marcus Bell', 'Grace Okafor', 'Mia Novak']);
    });

    test('Select all: off, a dash or a check, from the enabled rows in view', () {
      final List<AuraMultiSelectOption<String>> view = teams.sublist(0, 3); // Front tills is locked
      expect(multiSelectAllMark(view, <String>{'Front tills'}), AuraSelectionMarkValue.off);
      expect(multiSelectAllMark(view, <String>{'Bakery'}), AuraSelectionMarkValue.mixed);
      expect(multiSelectAllMark(view, <String>{'Bakery', 'Deli counter'}), AuraSelectionMarkValue.on);
      expect(
        multiSelectAllMark(const <AuraMultiSelectOption<String>>[], <String>{'Bakery'}),
        AuraSelectionMarkValue.off,
      );
      expect(multiSelectAllAvailable(view), isTrue);
      expect(multiSelectAllAvailable(<AuraMultiSelectOption<String>>[teams.first]), isFalse);
      expect(multiSelectAllAvailable(const <AuraMultiSelectOption<String>>[]), isFalse);
    });

    test('Select all picks the enabled rows in view; with all picked it unpicks exactly those', () {
      final List<AuraMultiSelectOption<String>> view = teams.sublist(0, 3);
      final Set<String> start = <String>{'Front tills', 'Stockroom'};
      final Set<String> all = multiSelectApplyAll(view, start);
      expect(all, <String>{'Front tills', 'Stockroom', 'Bakery', 'Deli counter'});
      expect(multiSelectApplyAll(view, all), <String>{'Front tills', 'Stockroom'});
    });

    test('Clear unpicks every enabled option, shown or hidden; a locked pick stays', () {
      final Set<String> draft = <String>{'Front tills', 'Bakery', 'Stockroom'};
      expect(multiSelectCanClear(teams, draft), isTrue);
      expect(multiSelectClear(teams, draft), <String>{'Front tills'});
      expect(multiSelectCanClear(teams, <String>{'Front tills', 'Night crew'}), isFalse);
      expect(multiSelectCanClear(teams, <String>{}), isFalse);
    });

    test('the selection comes back in source order', () {
      Set<String> draft = <String>{};
      for (final String v in <String>['tc-5', 'tc-1', 'tc-9']) {
        draft = multiSelectToggle(draft, v);
      }
      draft = multiSelectToggle(draft, 'tc-1');
      expect(multiSelectSelection(cards, draft), <String>['tc-5', 'tc-9']);
    });

    test('a row is read as one label', () {
      expect(
        multiSelectRowLabel(
          cards[2],
          selected: true,
          selectedLabel: 'Selected',
          notSelectedLabel: 'Not selected',
        ),
        'Ana Ruiz, 1 to 7 December, Late punch on Tuesday, 36.0, hours, Selected',
      );
      expect(
        multiSelectRowLabel(
          teams[1],
          selected: false,
          selectedLabel: 'Selected',
          notSelectedLabel: 'Not selected',
        ),
        'Bakery, Not selected',
      );
    });

    testWidgets('applied first: picking while open moves nothing; the selection is in source order', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final Future<List<String>?> picked = showAuraMultiSelect<String>(
        host,
        barrierLabel: 'Close departments',
        title: 'Departments',
        closeSemanticLabel: 'Close',
        options: _departments(),
        initialValues: const <String>['Stockroom', 'bakery'],
        selectedCountLabelBuilder: (int n) => '$n selected',
        commitLabelBuilder: (int n) => 'Apply ($n)',
        cancelLabel: 'Cancel',
        selectAllLabel: 'Select all',
        clearLabel: 'Clear',
        selectedSemanticLabel: 'Selected',
        notSelectedSemanticLabel: 'Not selected',
        emptyResultsLabel: 'No matching departments',
      );
      await tester.pumpAndSettle();
      final List<String> before = _listed(tester);
      expect(before.take(3), <String>['bakery', 'Stockroom', 'Produce']);
      await tester.tap(find.text('Produce'));
      await tester.tap(find.text('bakery'));
      await tester.pump();
      expect(_listed(tester), before);
      await tester.tap(find.text('Apply (2)'));
      await tester.pumpAndSettle();
      expect(await picked, <String>['Produce', 'Stockroom']);
    });

    testWidgets('Select all is one checkbox node: label and count, checked, mixed or unchecked', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await pumpAura(
        tester,
        SizedBox(width: 360, height: 900, child: _share(initial: const <String>[])),
        size: const Size(360, 900),
      );
      await tester.pumpAndSettle();
      expect(
        tester.getSemantics(find.bySemanticsLabel('Select all, 0 selected')),
        isSemantics(
          hasCheckedState: true,
          isChecked: false,
          isCheckStateMixed: false,
          isEnabled: true,
          hasTapAction: true,
        ),
      );
      await tester.tap(find.text('Bakery'));
      await tester.pump();
      expect(
        tester.getSemantics(find.bySemanticsLabel('Select all, 1 selected')),
        isSemantics(hasCheckedState: true, isChecked: false, isCheckStateMixed: true),
      );
      await tester.tap(find.text('Select all'));
      await tester.pumpAndSettle();
      expect(
        tester.getSemantics(find.bySemanticsLabel('Select all, 5 selected')),
        isSemantics(hasCheckedState: true, isChecked: true, isCheckStateMixed: false),
      );
      // With all picked, a tap unpicks them all.
      await tester.tap(find.text('Select all'));
      await tester.pumpAndSettle();
      expect(find.bySemanticsLabel('Select all, 0 selected'), findsOneWidget);
      expect(find.bySemanticsLabel('Clear'), findsNothing, reason: 'nothing left for Clear to unpick');
      semantics.dispose();
    });

    testWidgets('a query renames Select all; it then acts on the rows in view, Clear on every row', (
      WidgetTester tester,
    ) async {
      await pumpAura(
        tester,
        SizedBox(width: 360, height: 900, child: _approve()),
        size: const Size(360, 900),
      );
      await tester.pumpAndSettle();
      expect(find.text('3 selected'), findsOneWidget);
      await tester.enterText(find.byType(EditableText), 'an');
      await tester.pump();
      // Dana Ortiz (picked), Ana Ruiz, Hana Sato.
      expect(find.text('Select all 3 results'), findsOneWidget);
      await tester.tap(find.text('Select all 3 results'));
      await tester.pump();
      expect(find.text('5 selected'), findsOneWidget, reason: 'Ana Ruiz and Hana Sato join the three');
      await tester.tap(find.text('Clear'));
      await tester.pump();
      expect(find.text('0 selected'), findsOneWidget, reason: 'the hidden picks go too');
      expect(find.text('Clear'), findsNothing, reason: 'with nothing to unpick, Clear goes');
      await tester.enterText(find.byType(EditableText), 'Jordan');
      await tester.pump();
      expect(find.text('No matching timecards'), findsOneWidget);
      expect(find.text('Select all 0 results'), findsOneWidget, reason: 'the Select all row stays');
    });

    testWidgets('the hint shows only while nothing is picked; Clear only while it could unpick', (
      WidgetTester tester,
    ) async {
      await pumpAura(
        tester,
        SizedBox(width: 360, height: 900, child: _filterBy()),
        size: const Size(360, 900),
      );
      await tester.pumpAndSettle();
      const String hint = 'Nothing selected. Apply clears this one.';
      expect(find.text(hint), findsOneWidget);
      expect(find.text('Apply (0)'), findsOneWidget);
      expect(find.text('Clear'), findsNothing);
      await tester.tap(find.text('Deli'));
      await tester.pump();
      expect(find.text(hint), findsNothing);
      expect(find.text('Clear'), findsOneWidget);
      await tester.tap(find.text('Deli'));
      await tester.pump();
      expect(find.text(hint), findsOneWidget);
      expect(find.text('Clear'), findsNothing);
    });

    testWidgets('a locked pick alone leaves nothing for Clear', (WidgetTester tester) async {
      await pumpAura(
        tester,
        SizedBox(
          width: 360,
          height: 900,
          child: _share(locked: true, initial: const <String>['Front tills']),
        ),
        size: const Size(360, 900),
      );
      await tester.pumpAndSettle();
      expect(find.text('1 selected'), findsOneWidget);
      expect(find.text('Clear'), findsNothing);
    });

    testWidgets('it opens as tall as its list, up to full; a search moves neither its top nor the field', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      Rect surface() => tester.getRect(
        find.descendant(of: find.byType(AuraSheetFrame), matching: find.byType(DecoratedBox)).first,
      );
      _open(host, _teams());
      await tester.pumpAndSettle();
      expect(surface().bottom, 800);
      expect(surface().height, lessThan(800 * 0.93), reason: 'five teams stop short of full');
      expect(
        tester.state<ScrollableState>(find.byType(Scrollable)).position.maxScrollExtent,
        0,
        reason: 'every row shows',
      );
      Navigator.of(host).pop();
      await tester.pumpAndSettle();

      showAuraMultiSelect<String>(
        host,
        barrierLabel: 'Close timecard selection',
        title: 'Approve timecards',
        closeSemanticLabel: 'Close',
        options: _timecards(),
        initialValues: const <String>['tc-0'],
        selectedCountLabelBuilder: (int n) => '$n selected',
        commitLabelBuilder: (int n) => 'Approve ($n)',
        cancelLabel: 'Cancel',
        selectAllLabel: 'Select all',
        selectAllResultsLabelBuilder: (int n) => 'Select all $n results',
        clearLabel: 'Clear',
        selectedSemanticLabel: 'Selected',
        notSelectedSemanticLabel: 'Not selected',
        emptyResultsLabel: 'No matching timecards',
        searchPlaceholder: 'Search by name',
        searchSemanticLabel: 'Search timecards',
        clearSearchSemanticLabel: 'Clear search',
      );
      await tester.pumpAndSettle();
      final Rect opened = surface();
      final Rect field = tester.getRect(find.byType(AuraSearchField));
      expect(opened.height, closeTo(800 * 0.93, 0.01), reason: 'twelve timecards reach full');
      await tester.enterText(find.byType(EditableText), 'an');
      await tester.pumpAndSettle();
      expect(find.text('Select all 3 results'), findsOneWidget);
      expect(surface(), opened, reason: 'it keeps the height it opened at');
      expect(tester.getRect(find.byType(AuraSearchField)), field);
    });

    testWidgets('commit with no gate returns the selection in source order; Close and Cancel return null', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final Future<List<String>?> picked = _open(host, _teams());
      await tester.pumpAndSettle();
      // Tapped out of source order.
      await tester.tap(find.text('Deli counter'));
      await tester.tap(find.text('Bakery'));
      await tester.pump();
      expect(find.text('Share (3)'), findsOneWidget);
      await tester.tap(find.text('Share (3)'));
      await tester.pumpAndSettle();
      expect(await picked, <String>['Bakery', 'Deli counter', 'Stockroom']);

      final Future<List<String>?> closed = _open(host, _teams());
      await tester.pumpAndSettle();
      await tester.tap(find.text('Bakery'));
      await tester.tap(find.bySemanticsLabel('Close'));
      await tester.pumpAndSettle();
      expect(await closed, isNull);

      final Future<List<String>?> cancelled = _open(host, _teams());
      await tester.pumpAndSettle();
      await tester.tap(find.text('Bakery'));
      await tester.tap(find.text('Cancel'));
      await tester.pumpAndSettle();
      expect(await cancelled, isNull);
      expect(find.byType(AuraMultiSelectSheet<String>), findsNothing);
    });

    testWidgets('while the gate runs nothing dismisses; a failure stays open with its banner', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final List<bool> committing = <bool>[];
      Completer<AuraMultiSelectCommitResult> gate = Completer<AuraMultiSelectCommitResult>();
      final Future<List<String>?> picked = _open(
        host,
        _teams(),
        onCommit: (_) => gate.future,
        onCommittingChanged: committing.add,
      );
      await tester.pumpAndSettle();
      await tester.tap(find.text('Share (1)'));
      await tester.pump();
      expect(committing, <bool>[true]);

      // Esc, Back, the barrier and Cancel all ask to pop; none may.
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pump();
      await Navigator.maybePop(host);
      await tester.tapAt(const Offset(200, 20));
      await tester.tap(find.text('Cancel'), warnIfMissed: false);
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.byType(AuraMultiSelectSheet<String>), findsOneWidget);
      expect(
        tester.widget<AuraButton>(find.widgetWithText(AuraButton, 'Cancel')).onPressed,
        isNull,
        reason: 'Cancel shows its disabled look',
      );
      expect(
        tester.widget<MultiSelectTextAction>(find.byType(MultiSelectTextAction)).onPressed,
        isNull,
        reason: 'with a pick, Clear stays, in its disabled look',
      );

      gate.complete(
        const AuraMultiSelectCommitResult.failure(title: 'Could not share', message: 'Try again.'),
      );
      await tester.pumpAndSettle();
      expect(committing, <bool>[true, false]);
      expect(find.text('Could not share'), findsOneWidget);

      // Any change clears the failure; a second try succeeds and closes.
      await tester.tap(find.text('Bakery'));
      await tester.pump();
      expect(find.text('Could not share'), findsNothing);
      gate = Completer<AuraMultiSelectCommitResult>()..complete(const AuraMultiSelectCommitResult.success());
      await tester.tap(find.text('Share (2)'));
      await tester.pumpAndSettle();
      expect(await picked, <String>['Bakery', 'Stockroom']);
    });
  });
}
