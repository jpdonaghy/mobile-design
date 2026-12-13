import 'package:aura/src/components/select_panel/select_panel_logic.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

void _ignore(String _) {}

// ---------------------------------------------------------------------------------------------
// Options, as the specimen shows them.

const List<AuraSelectOption<String>> _plain = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'vacation', label: 'Vacation'),
  AuraSelectOption<String>(value: 'sick', label: 'Sick leave'),
  AuraSelectOption<String>(value: 'personal', label: 'Personal day'),
  AuraSelectOption<String>(value: 'bereavement', label: 'Bereavement'),
  AuraSelectOption<String>(value: 'jury', label: 'Jury duty'),
];

const List<AuraSelectOption<String>> _rich = <AuraSelectOption<String>>[
  AuraSelectOption<String>(
    value: 'vacation',
    label: 'Vacation',
    description: 'Paid time away from work.',
    trailing: '16 hours',
    trailingLabel: 'Available',
  ),
  AuraSelectOption<String>(
    value: 'sick',
    label: 'Sick leave',
    description: 'When you or your family are unwell.',
    trailing: '40 hours',
    trailingLabel: 'Available',
  ),
  AuraSelectOption<String>(
    value: 'personal',
    label: 'Personal day',
    description: 'Use it for anything.',
    supportingLines: <String>['Ask a week ahead.'],
    trailing: '1 day',
    trailingLabel: 'Left',
  ),
  AuraSelectOption<String>(value: 'unpaid', label: 'Unpaid leave', description: 'Your manager approves it first.'),
];

const List<AuraSelectOption<String>> _sections = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'tills', label: 'Front tills', sectionLabel: 'Available'),
  AuraSelectOption<String>(value: 'stock', label: 'Stock room', sectionLabel: 'Available'),
  AuraSelectOption<String>(value: 'desk', label: 'Customer desk', sectionLabel: 'Available'),
  AuraSelectOption<String>(
    value: 'bakery',
    label: 'Bakery',
    description: 'Full until Friday.',
    sectionLabel: 'Other',
    enabled: false,
  ),
  AuraSelectOption<String>(
    value: 'garden',
    label: 'Garden centre',
    description: 'Closed for the winter.',
    sectionLabel: 'Other',
    enabled: false,
  ),
];

const List<(String, String)> _cities = <(String, String)>[
  ('Amsterdam', 'Netherlands'),
  ('Athens', 'Greece'),
  ('Berlin', 'Germany'),
  ('Brussels', 'Belgium'),
  ('Copenhagen', 'Denmark'),
  ('Dublin', 'Ireland'),
  ('Helsinki', 'Finland'),
  ('Lisbon', 'Portugal'),
  ('Madrid', 'Spain'),
  ('Oslo', 'Norway'),
  ('Paris', 'France'),
  ('Porto', 'Portugal'),
  ('Prague', 'Czechia'),
  ('Rome', 'Italy'),
  ('Stockholm', 'Sweden'),
  ('Vienna', 'Austria'),
  ('Warsaw', 'Poland'),
  ('Zurich', 'Switzerland'),
];

List<AuraSelectOption<String>> _places([int count = 18]) => <AuraSelectOption<String>>[
  for (final (String city, String country) in _cities.take(count))
    AuraSelectOption<String>(value: city, label: city, description: country),
];

const AuraSelectSearchCopy _search = AuraSelectSearchCopy(
  placeholder: 'Search places',
  semanticLabel: 'Search places',
  clearSemanticLabel: 'Clear search',
  emptyResultsLabel: 'No places match your search.',
);

const List<AuraSelectOption<String>> _teams = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'front', label: 'Front of house'),
  AuraSelectOption<String>(value: 'kitchen', label: 'Kitchen'),
  AuraSelectOption<String>(value: 'deliveries', label: 'Deliveries'),
  AuraSelectOption<String>(value: 'office', label: 'Office'),
];

AuraSheetLayerBuilder _teamLayer({String? initialValue}) => auraSelectLayer<String>(
  title: 'Choose a team',
  subtitle: 'You can change it later',
  closeSemanticLabel: 'Close',
  options: _teams,
  commitMode: AuraSelectCommitMode.explicit,
  initialValue: initialValue,
  applyLabel: 'Save team',
  requiredSelectionMessage: 'Choose a team to continue.',
  onCommit: _ignore,
);

// ---------------------------------------------------------------------------------------------
// Helpers

/// A panel at a phone's width.
Widget _panel(
  List<AuraSelectOption<String>> options, {
  String? value,
  ValueChanged<String>? onChanged = _ignore,
  VoidCallback? onReselect,
  AuraSelectSearchCopy? search,
  double width = 320,
}) => SizedBox(
  width: width,
  child: AuraSelectPanel<String>(
    options: options,
    value: value,
    onChanged: onChanged,
    onReselect: onReselect,
    search: search,
    semanticLabel: 'Choose one',
  ),
);

/// A box that stands for the screen, with a navigator (and so an overlay for toasts) and a sheet
/// stack drawn in place whose one layer is [layer].
class _Screen extends StatelessWidget {
  const _Screen({required this.layer, this.size = const Size(300, 560)});

  final AuraSheetLayerBuilder layer;
  final Size size;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return Container(
      width: size.width,
      height: size.height,
      decoration: BoxDecoration(
        color: aura.colors.surfaces.paper,
        border: Border.all(color: aura.colors.hairlines.line),
      ),
      child: ClipRect(
        child: AuraOverlayScope.local(
          Navigator(
            onGenerateInitialRoutes: (NavigatorState navigator, String name) => <Route<void>>[
              PageRouteBuilder<void>(
                pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => Stack(
                  fit: StackFit.expand,
                  children: <Widget>[
                    ColoredBox(color: AuraSheet.scrimOf(context)),
                    _InPlace(layer: layer),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// A layer drawn as a stack's first layer, built once and let go with the stack.
class _InPlace extends StatefulWidget {
  const _InPlace({required this.layer});

  final AuraSheetLayerBuilder layer;

  @override
  State<_InPlace> createState() => _InPlaceState();
}

class _InPlaceState extends State<_InPlace> {
  late final AuraSheetLayer _layer = widget.layer(noop);

  @override
  void dispose() {
    _layer.onDispose?.call();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      AuraSheetStack<void>(primaryBuilder: (BuildContext context, void Function([void]) dismiss) => _layer);
}

/// Pumps [child] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget child, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = const Size(640, 1400),
}) async {
  return pumpAuraParts(
    tester,
    child,
    density: density,
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

/// Sets the query of the [index]th search field on screen, as typing would.
Future<void> _type(WidgetTester tester, String query, {int index = 0}) async {
  tester.widgetList<EditableText>(find.byType(EditableText)).elementAt(index).controller.text = query;
  await tester.pump();
}

/// A host page with a navigator, and the context of its page.
Future<BuildContext> _host(WidgetTester tester) async {
  late BuildContext page;
  await pumpAura(
    tester,
    SizedBox(
      width: 360,
      height: 640,
      child: AuraOverlayScope.local(
        Navigator(
          onGenerateInitialRoutes: (NavigatorState navigator, String name) => <Route<void>>[
            PageRouteBuilder<void>(
              pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => Builder(
                builder: (BuildContext context) {
                  page = context;
                  return const SizedBox.expand();
                },
              ),
            ),
          ],
        ),
      ),
    ),
    size: const Size(400, 700),
  );
  return page;
}

/// The row's focus node: the nearest one above its label.
FocusNode _rowFocus(WidgetTester tester, String label) => Focus.of(tester.element(find.text(label)));

void main() {
  // -------------------------------------------------------------------------------------------
  // The golden: every variant at rest, the tab stop held focused and pressed, the panel
  // unavailable, a search that narrows and one that finds nothing, and the Apply footer at rest
  // and after Apply with nothing chosen.

  for (final Brightness brightness in Brightness.values) {
    testWidgets('select-panel golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        Future<void> pumpSheet(Size size) => pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              _panel(_plain, value: 'sick'),
              AuraShownState(focused: true, child: _panel(_plain, value: 'sick')),
              AuraShownState(pressed: true, child: _panel(_plain, value: 'sick')),
              _panel(_plain, value: 'sick', onChanged: null),
            ],
            <Widget>[
              _panel(_rich, value: 'vacation'),
              _panel(_sections, value: 'tills'),
              Column(
                mainAxisSize: MainAxisSize.min,
                spacing: 24,
                children: <Widget>[
                  _panel(_places(), value: 'Lisbon', search: _search),
                  _panel(_places(), value: 'Lisbon', search: _search),
                ],
              ),
              _Screen(layer: _teamLayer(initialValue: 'kitchen')),
              _Screen(layer: _teamLayer()),
            ],
          ]),
          brightness: brightness,
          size: size,
        );
        // Tall enough for the two full lists, then the size of the sheet once they are narrowed.
        await pumpSheet(const Size(1704, 3200));
        await _type(tester, 'portugal');
        await _type(tester, 'Tokyo', index: 1);
        await pumpSheet(const Size(1704, 912));
        await tester.pumpAndSettle();
        await tester.tap(find.text('Save team').last);
        await tester.pumpAndSettle();
        await expectGolden('select-panel', brightness);
        // Let the toast run out before the test ends.
        await tester.pump(const Duration(seconds: 10));
        await tester.pumpAndSettle();
      });
    });
  }

  // -------------------------------------------------------------------------------------------
  // Dimensions (select-panel.md, Sizes / Dimensions).

  group('rows, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);

      testWidgets('${density.name}: a title-only row', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(tester, _panel(_plain, value: 'vacation'), density: density);
        final Rect row = parts['option-row'], check = parts['check'], text = parts['text-column'];
        final double inset = spacing.padScreen - spacing.s1;
        expect(row.height, spacing.rowH, reason: 'rowH');
        expect(check.size, const Size.square(20), reason: 's5');
        expect(parts['fill'].left - row.left, inset, reason: 'padScreen - s1');
        expect(row.right - parts['fill'].right, inset, reason: 'padScreen - s1');
        expect(text.left - row.left, spacing.padScreen + 8, reason: 'padScreen + s2');
        expect(parts['fill'].height, spacing.rowH);
        expect(parts['fill'].top, row.top);
        expect(row.right - check.right, inset + 12, reason: 'row inset plus s3 padding');
        expect(check.left - text.right, greaterThanOrEqualTo(12), reason: 's3');
        expect(check.center.dy, row.center.dy, reason: 'title-only rows centre');
        expect(parts.rectOf('divider'), isNull);
        expect(parts.rectOf('indicator'), isNull);
      });

      testWidgets('${density.name}: rows of two lines and more', (WidgetTester tester) async {
        // A label and a description: 12 + 24 + 1 + 20 + 12, whatever the density.
        AuraPartRegistry parts = await _pump(tester, _panel(<AuraSelectOption<String>>[_rich[3]]), density: density);
        expect(parts['option-row'].height, 69, reason: 's3, label, listRowLineGap, description, s3');

        parts = await _pump(tester, _panel(<AuraSelectOption<String>>[_rich[2]], value: 'personal'), density: density);
        final Rect row = parts['option-row'], check = parts['check'], label = parts['label'];
        final Rect text = parts['text-column'], trailing = parts['trailing-column'];
        expect(text.top - row.top, 12, reason: 'vertical padding s3');
        expect(row.bottom - text.bottom, 12, reason: 'vertical padding s3');
        expect(check.top - label.top, 2, reason: 'centred on the first line');
        expect(trailing.top, text.top, reason: 'top-aligned');
        expect(trailing.left - text.right, 12, reason: 's3');
        expect(check.left - trailing.right, 12, reason: 's3');
        expect(parts['description'].top - label.bottom, 1, reason: 'listRowLineGap');
        expect(parts['supporting-line'].top - parts['description'].bottom, 1, reason: 'listRowLineGap');
        expect(parts['trailing'].right, trailing.right, reason: 'end-aligned');
        expect(parts['trailing-label'].top - parts['trailing'].bottom, 1, reason: 'listRowLineGap');
      });

      testWidgets('${density.name}: choosing a row moves nothing', (WidgetTester tester) async {
        final List<AuraSelectOption<String>> one = <AuraSelectOption<String>>[_rich[2]];
        final AuraPartRegistry off = await _pump(tester, _panel(one), density: density);
        final Map<String, Rect> before = <String, Rect>{
          for (final String id in <String>['label', 'text-column', 'trailing-column', 'option-row']) id: off[id],
        };
        expect(off.rectOf('check'), isNull, reason: 'no mark while off');
        final AuraPartRegistry on = await _pump(tester, _panel(one, value: 'personal'), density: density);
        for (final MapEntry<String, Rect> e in before.entries) {
          expect(on[e.key], e.value, reason: e.key);
        }
      });
    }
  });

  testWidgets('section headers: s4 above, s1 below, in the gutter', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _panel(_sections, value: 'tills'));
    final Rect panel = tester.getRect(find.byType(AuraSelectPanel<String>));
    final Rect header = parts['section-header'], row = parts['option-row'];
    expect(header.top - panel.top, 16, reason: 's4');
    expect(row.top - header.bottom, 4, reason: 's1');
    expect(header.left - panel.left, 20, reason: 'padScreen');
    expect(header.height, 20, reason: 'kicker 14/20');
    final Rect lastOfFirst = tester.getRect(
      find.ancestor(of: find.text('Customer desk'), matching: find.byType(AuraPressable)),
    );
    expect(tester.getRect(find.text('Other')).top - lastOfFirst.bottom, 16, reason: 's4 above the next heading');
  });

  testWidgets('search: in the gutter, s2 above the rows; no results padded padScreen', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await _pump(tester, _panel(_places(), search: _search));
    Rect field = parts['search-field'];
    expect(field.left, parts['option-row'].left + 20, reason: 'padScreen');
    expect(field.height, 48);
    expect(parts['option-row'].top - field.bottom, 8, reason: 's2');
    await _type(tester, 'Tokyo');
    field = parts['search-field'];
    final Rect empty = parts['empty-results-message'];
    expect(empty.top - field.bottom, 8 + 20, reason: 's2, then padScreen');
    expect(empty.left, field.left, reason: 'padScreen at the sides, as the field');
    expect(find.text('No places match your search.'), findsOneWidget);
  });

  testWidgets('the message is the footer status, its line kept: Apply does not move', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _Screen(layer: _teamLayer(), size: const Size(360, 640)));
    await tester.pumpAndSettle();
    final Rect before = parts['primary'];
    expect(parts['status-line'].bottom, lessThan(before.top), reason: 'the empty line holds its room');
    await tester.tap(find.text('Save team'));
    await tester.pumpAndSettle();
    expect(find.text('Choose a team to continue.'), findsNWidgets(2), reason: 'inline and in the toast');
    expect(
      find.descendant(of: find.byType(AuraSheetActions), matching: find.text('Choose a team to continue.')),
      findsOneWidget,
    );
    expect(parts['primary'], before, reason: 'nothing moves');
    await tester.pump(const Duration(seconds: 10));
    await tester.pumpAndSettle();
  });

  testWidgets('right to left: the check sits at the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraShownState(focused: true, child: _panel(<AuraSelectOption<String>>[_rich[0]], value: 'vacation')),
      direction: TextDirection.rtl,
    );
    final Rect row = parts['option-row'];
    expect(row.right - parts['text-column'].right, greaterThan(row.left - row.left));
    expect(parts['check'].left - row.left, 16 + 12, reason: 'row inset plus s3, at the left');
    expect(parts['trailing-column'].right, lessThan(parts['text-column'].left));
    expect(parts['trailing-column'].left - parts['check'].right, 12);
  });

  testWidgets('at 200% text rows grow and nothing clips', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(tester, _panel(_rich, value: 'vacation', width: 360), textScale: 2);
    expect(tester.takeException(), isNull);
    final Rect row = parts['option-row'], text = parts['text-column'], trailing = parts['trailing-column'];
    expect(row.height, text.height + 24, reason: 'the row grows with its text, s3 above and below');
    expect(trailing.right, lessThanOrEqualTo(row.right - 28));
    expect(trailing.left - text.right, greaterThanOrEqualTo(12));
    // The check stays on the first line as it grows: (48 - 20) / 2.
    expect(parts['check'].top - parts['label'].top, 14);
    for (final Element e in find.byType(RichText).evaluate()) {
      expect((e.renderObject! as RenderParagraph).didExceedMaxLines, isFalse);
    }
  });

  // -------------------------------------------------------------------------------------------
  // Logic (select-panel.md, Layout & behaviour).

  group('search', () {
    test('matches label, description and search terms, ignoring case and spaces', () {
      const List<AuraSelectOption<String>> options = <AuraSelectOption<String>>[
        AuraSelectOption<String>(value: 'a', label: 'Vacation', sectionLabel: 'Paid'),
        AuraSelectOption<String>(value: 'b', label: 'Sick leave', description: 'When unwell'),
        AuraSelectOption<String>(value: 'c', label: 'Jury duty', searchTerms: <String>['court']),
        AuraSelectOption<String>(value: 'd', label: 'Moving', supportingLines: <String>['house move']),
      ];
      List<String> hits(String q) => <String>[for (final o in filterSelectOptions(options, q)) o.value];
      expect(hits(''), <String>['a', 'b', 'c', 'd']);
      expect(hits('   '), <String>['a', 'b', 'c', 'd']);
      expect(hits('  VACA '), <String>['a']);
      expect(hits('unwell'), <String>['b']);
      expect(hits('Court'), <String>['c']);
      expect(hits('house'), isEmpty, reason: 'supporting lines are not searched');
      expect(hits('paid'), isEmpty, reason: 'section labels are not searched');
      expect(hits('v'), <String>['a', 'b', 'd']);
    });

    test('shows above 10 options, and only with copy', () {
      expect(selectShowsSearch(optionCount: 10, hasCopy: true), isFalse);
      expect(selectShowsSearch(optionCount: 11, hasCopy: true), isTrue);
      expect(selectShowsSearch(optionCount: 40, hasCopy: false), isFalse);
    });

    testWidgets('the field goes at 10 options and takes its query with it', (WidgetTester tester) async {
      Future<void> pump(int count) => pumpAura(tester, _panel(_places(count), search: _search), size: const Size(400, 1300));
      await pump(11);
      expect(find.byType(AuraSearchField), findsOneWidget);
      await _type(tester, 'lisbon');
      expect(find.text('Amsterdam'), findsNothing);
      await pump(10);
      expect(find.byType(AuraSearchField), findsNothing);
      expect(find.text('Amsterdam'), findsOneWidget);
      await pump(11);
      expect(tester.widget<EditableText>(find.byType(EditableText)).controller.text, isEmpty);
      expect(find.text('Amsterdam'), findsOneWidget);
    });
  });

  test('a heading opens each run of a section label', () {
    const List<AuraSelectOption<String>> options = <AuraSelectOption<String>>[
      AuraSelectOption<String>(value: 'a', label: 'A', sectionLabel: 'Available'),
      AuraSelectOption<String>(value: 'b', label: 'B', sectionLabel: 'Available'),
      AuraSelectOption<String>(value: 'c', label: 'C'),
      AuraSelectOption<String>(value: 'd', label: 'D', sectionLabel: 'Other'),
      AuraSelectOption<String>(value: 'e', label: 'E', sectionLabel: 'Available'),
    ];
    final List<String> shape = <String>[
      for (final SelectEntry<String> e in selectEntries(options))
        switch (e) {
          SelectHeading<String>(:final String label) => '# $label',
          SelectRow<String>(:final AuraSelectOption<String> option, :final bool last) =>
            last ? '${option.label}.' : option.label,
        },
    ];
    expect(shape, <String>['# Available', 'A', 'B', 'C', '# Other', 'D', '# Available', 'E.']);
  });

  testWidgets('a row speaks its words in order, checked, in a radio group', (WidgetTester tester) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    await pumpAura(tester, _panel(_rich, value: 'personal'));
    expect(
      selectRowSemantics(_rich[2]),
      'Personal day, Use it for anything., Ask a week ahead., 1 day, Left',
    );
    expect(
      tester.getSemantics(find.text('Personal day')),
      matchesSemantics(
        label: 'Personal day, Use it for anything., Ask a week ahead., 1 day, Left',
        isChecked: true,
        hasCheckedState: true,
        isInMutuallyExclusiveGroup: true,
        hasEnabledState: true,
        isEnabled: true,
        isFocusable: true,
        hasTapAction: true,
      ),
    );
    semantics.dispose();
  });

  testWidgets('taps: another row changes, the chosen one reselects, a disabled one does nothing', (
    WidgetTester tester,
  ) async {
    final List<String> changed = <String>[];
    int reselected = 0;
    await pumpAura(
      tester,
      _panel(_sections, value: 'tills', onChanged: changed.add, onReselect: () => reselected++),
    );
    await tester.tap(find.text('Stock room'));
    await tester.tap(find.text('Front tills'));
    await tester.tap(find.text('Bakery'));
    expect(changed, <String>['stock']);
    expect(reselected, 1);
  });

  group('keyboard', () {
    testWidgets('one tab stop: the selected enabled row, else the first enabled', (WidgetTester tester) async {
      await pumpAura(tester, _panel(_sections, value: 'desk'));
      expect(_rowFocus(tester, 'Customer desk').skipTraversal, isFalse);
      expect(_rowFocus(tester, 'Front tills').skipTraversal, isTrue);
      await pumpAura(tester, _panel(_sections));
      expect(_rowFocus(tester, 'Front tills').skipTraversal, isFalse);
      expect(_rowFocus(tester, 'Bakery').canRequestFocus, isFalse, reason: 'disabled rows take no focus');
    });

    testWidgets('arrows pick the next enabled row, wrapping; Enter and Space activate', (
      WidgetTester tester,
    ) async {
      String value = 'stock';
      int reselected = 0;
      await pumpAura(
        tester,
        StatefulBuilder(
          builder: (BuildContext context, StateSetter setState) => _panel(
            _sections,
            value: value,
            onChanged: (String v) => setState(() => value = v),
            onReselect: () => reselected++,
          ),
        ),
      );
      _rowFocus(tester, 'Stock room').requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pump();
      expect(value, 'desk');
      // The two disabled rows are skipped and the list wraps to the top.
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
      await tester.pump();
      expect(value, 'tills');
      expect(_rowFocus(tester, 'Front tills').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      await tester.pump();
      expect(value, 'desk');
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
      await tester.pump();
      expect(value, 'stock');
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      expect(reselected, 2);
    });
  });

  test('the draft keeps an initial value only when it names an enabled option', () {
    expect(selectInitialDraft(_sections, 'stock'), 'stock');
    expect(selectInitialDraft(_sections, 'bakery'), isNull);
    expect(selectInitialDraft(_sections, 'nowhere'), isNull);
    expect(selectInitialDraft<String>(_sections, null), isNull);
  });

  group('showAuraSelect', () {
    Future<String?> open(BuildContext context, AuraSelectCommitMode mode, {String? initialValue}) =>
        showAuraSelect<String>(
          context,
          title: 'Time off policy',
          barrierLabel: 'Close policies',
          closeSemanticLabel: 'Close',
          options: _plain,
          commitMode: mode,
          initialValue: initialValue,
          applyLabel: mode == AuraSelectCommitMode.explicit ? 'Use policy' : null,
          requiredSelectionMessage: mode == AuraSelectCommitMode.explicit ? 'Choose a policy first.' : null,
        );

    testWidgets('immediate: another option closes with it; the chosen one closes with null', (
      WidgetTester tester,
    ) async {
      final BuildContext page = await _host(tester);
      String? got = 'unset';
      open(page, AuraSelectCommitMode.immediate, initialValue: 'sick').then((String? v) => got = v);
      await tester.pumpAndSettle();
      expect(find.text('Time off policy'), findsOneWidget);
      expect(find.text('Use policy'), findsNothing, reason: 'no footer');
      await tester.tap(find.text('Jury duty'));
      await tester.pumpAndSettle();
      expect(got, 'jury');
      expect(find.text('Time off policy'), findsNothing);

      open(page, AuraSelectCommitMode.immediate, initialValue: 'sick').then((String? v) => got = v);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Sick leave'));
      await tester.pumpAndSettle();
      expect(got, isNull);
      expect(find.text('Time off policy'), findsNothing);
    });

    testWidgets('immediate: the arrows move focus and do not close', (WidgetTester tester) async {
      final BuildContext page = await _host(tester);
      String? got = 'unset';
      open(page, AuraSelectCommitMode.immediate, initialValue: 'sick').then((String? v) => got = v);
      await tester.pumpAndSettle();
      _rowFocus(tester, 'Sick leave').requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.pumpAndSettle();
      expect(_rowFocus(tester, 'Personal day').hasPrimaryFocus, isTrue);
      expect(got, 'unset');
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(got, 'personal');
    });

    testWidgets('explicit: Apply with nothing asks, a pick clears it, Apply commits', (WidgetTester tester) async {
      final BuildContext page = await _host(tester);
      String? got = 'unset';
      // A disabled or unknown initial value starts no draft.
      open(page, AuraSelectCommitMode.explicit, initialValue: 'nowhere').then((String? v) => got = v);
      await tester.pumpAndSettle();
      await tester.tap(find.text('Use policy'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a policy first.'), findsNWidgets(2), reason: 'inline and in a toast');
      expect(got, 'unset');
      await tester.tap(find.text('Bereavement'));
      await tester.pumpAndSettle();
      expect(find.text('Choose a policy first.'), findsNothing, reason: 'a new draft clears both');
      expect(got, 'unset', reason: 'explicit waits for Apply');
      await tester.tap(find.text('Use policy'));
      await tester.pumpAndSettle();
      expect(got, 'bereavement');
    });

    test('explicit needs its copy', () {
      expect(
        () => auraSelectLayer<String>(
          title: 'Team',
          closeSemanticLabel: 'Close',
          options: _teams,
          commitMode: AuraSelectCommitMode.explicit,
          applyLabel: ' ',
          requiredSelectionMessage: 'Choose one.',
          onCommit: _ignore,
        ),
        throwsAssertionError,
      );
    });
  });

  testWidgets('auraSelectLayer: commits once and closes; the chosen one closes without a commit', (
    WidgetTester tester,
  ) async {
    final List<String> commits = <String>[];
    AuraSheetLayerOpener? open;
    await pumpAura(
      tester,
      SizedBox(
        width: 360,
        height: 640,
        child: AuraSheetStack<void>(
          registerLayerOpener: (AuraSheetLayerOpener o) => open = o,
          primaryBuilder: (BuildContext context, void Function([void]) dismiss) =>
              const AuraSheetLayer(head: Text('New request')),
        ),
      ),
      size: const Size(400, 700),
    );
    AuraSheetLayerBuilder layer() => auraSelectLayer<String>(
      title: 'Choose a team',
      closeSemanticLabel: 'Back',
      options: _teams,
      commitMode: AuraSelectCommitMode.immediate,
      initialValue: 'kitchen',
      onCommit: commits.add,
    );
    open!(layer());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Office'));
    await tester.tap(find.text('Office'), warnIfMissed: false);
    await tester.pumpAndSettle();
    expect(commits, <String>['office']);
    expect(find.text('Choose a team'), findsNothing);
    open!(layer());
    await tester.pumpAndSettle();
    await tester.tap(find.text('Kitchen'));
    await tester.pumpAndSettle();
    expect(commits, <String>['office']);
    expect(find.text('Choose a team'), findsNothing);
  });
}
