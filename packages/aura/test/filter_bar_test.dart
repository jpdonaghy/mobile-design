import 'package:aura/src/components/filter_bar/filter_bar_fit.dart';
import 'package:aura/src/components/filter_bar/filter_bar_items.dart';
import 'package:flutter/services.dart' show LogicalKeyboardKey;

import 'support/aura_tester.dart';

const List<String> _kinds = <String>[
  'Time off',
  'Expenses',
  'Timecards',
  'Overtime',
  'Shift swaps',
  'Schedule changes',
  'Training',
  'Travel',
  'Sick leave',
  'Remote work',
  'Mileage',
  'Meals',
  'Lodging',
  'Equipment',
  'Certifications',
  'Parental leave',
  'Jury duty',
  'Address changes',
  'Bank details',
  'Bereavement',
];

String _filters(int count) => count == 0 ? 'Filters' : 'Filters, $count applied';
String _more(int hidden) => hidden == 1 ? '1 more option' : '$hidden more options';

AuraAppliedFilter _applied(String label, [VoidCallback onRemove = noop]) =>
    AuraAppliedFilter(label: label, removeSemanticLabel: '$label, remove filter', onRemove: onRemove);

/// A bar of options under a caption, with the sheet and the status line, as the specimen draws it.
AuraFilterBar<String> _optionsBar(
  List<String> kinds, {
  Set<String> on = const <String>{},
  String? status,
  bool sheet = true,
  ValueChanged<String>? onToggle,
}) => AuraFilterBar<String>(
  caption: 'Filter by type',
  options: <AuraFilterOption<String>>[
    for (final String k in kinds) AuraFilterOption<String>(value: k, label: k),
  ],
  selected: on,
  onToggle: onToggle ?? (String _) {},
  filtersLabel: 'Filters',
  onFilters: sheet ? noop : null,
  filtersSemanticLabelBuilder: _filters,
  moreLabelBuilder: _more,
  status: status,
  clearLabel: 'Clear',
  onClear: noop,
);

/// A bar of filters added from a sheet.
AuraFilterBar<String> _addedBar(List<AuraAppliedFilter> applied, {String? status}) => AuraFilterBar<String>(
  semanticLabel: 'Filter approvals',
  applied: applied,
  filtersLabel: 'Filters',
  onFilters: noop,
  filtersSemanticLabelBuilder: _filters,
  emptyLabel: 'No filters applied',
  status: status,
  clearLabel: 'Clear',
  onClear: noop,
);

/// The specimen's variants, in its order.
List<Widget> _variants() => <Widget>[
  _optionsBar(_kinds.sublist(0, 5), on: <String>{'Time off'}, status: '14 requests · 1 filter on'),
  _optionsBar(_kinds, on: <String>{'Travel'}, status: '6 requests · 1 filter on'),
  _addedBar(<AuraAppliedFilter>[
    _applied('My team'),
    _applied('This month'),
  ], status: '12 requests · 2 filters on'),
  _addedBar(const <AuraAppliedFilter>[], status: '84 requests'),
  AuraFilterBar<String>(
    caption: 'Filter by type',
    options: <AuraFilterOption<String>>[
      for (final String k in _kinds.sublist(0, 3)) AuraFilterOption<String>(value: k, label: k),
    ],
    selected: const <String>{'Time off'},
    onToggle: (String _) {},
    applied: <AuraAppliedFilter>[_applied('My team')],
    filtersLabel: 'Filters',
    onFilters: noop,
    filtersSemanticLabelBuilder: _filters,
    moreLabelBuilder: _more,
    status: '12 requests · 2 filters on',
    clearLabel: 'Clear',
    onClear: noop,
  ),
  _optionsBar(
    const <String>[
      'Time off for appointments and family care',
      'Expenses still waiting on a receipt',
      'Timecards',
    ],
    on: <String>{'Timecards'},
    status: '11 requests · 1 filter on',
    sheet: false,
  ),
];

Widget _wide(Widget bar) => SizedBox(width: 360, child: bar);

Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget bar, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = sheetSize,
}) async {
  return pumpAuraParts(
    tester,
    _wide(bar),
    density: density,
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

Rect _rect(WidgetTester tester, Finder finder) => tester.getRect(finder);

Rect _box(Element e) {
  final RenderBox box = e.renderObject! as RenderBox;
  return box.localToGlobal(Offset.zero) & box.size;
}

/// Every box [finder] finds, in tree order.
List<Rect> _rects(Finder finder) => <Rect>[for (final Element e in finder.evaluate()) _box(e)];

/// The tap areas of the items in the row, in the order they are drawn.
List<Rect> _items(WidgetTester tester) {
  final List<Rect> out = <Rect>[];
  find.byType(Wrap).evaluate().single.visitChildren((Element e) => out.add(_box(e)));
  return out;
}

void main() {
  goldens('filter-bar', () {
    final List<Widget> v = _variants();
    return sheet(<List<Widget>>[
      <Widget>[_wide(v[0]), _wide(v[1])],
      <Widget>[_wide(v[2]), _wide(v[3])],
      <Widget>[_wide(v[4]), _wide(v[5])],
      // Held: the press on every pressable piece, and keyboard focus on every ring.
      <Widget>[
        AuraShownState(pressed: true, child: _wide(_variants()[2])),
        AuraShownState(focused: true, child: _wide(_variants()[4])),
      ],
    ]);
  }, size: const Size(816, 800));

  group('the fitting', () {
    double more(int hidden) => 60;
    // A row 200 wide, items 8 apart.
    FilterBarFit fit(
      List<double> options, {
      Set<int> on = const <int>{},
      List<double> applied = const <double>[],
      double? filters = 70,
      bool lead = false,
      int maxRows = 2,
      double Function(int hidden)? moreWidth,
    }) => fitFilterBar(
      width: 200,
      gap: 8,
      options: options,
      on: on,
      applied: applied,
      filters: filters,
      filtersLead: lead,
      more: moreWidth ?? more,
      maxRows: maxRows,
    );

    test('rows break as Wrap breaks them, to the pixel', () {
      expect(flowRows(<double>[96, 96], width: 200, gap: 8), 1, reason: '96 + 8 + 96 = 200 fits');
      expect(flowRows(<double>[96, 97], width: 200, gap: 8), 2);
      expect(flowRows(<double>[250, 10], width: 200, gap: 8), 2, reason: 'one too wide sits alone');
      expect(flowRows(const <double>[], width: 200, gap: 8), 0);
    });

    test('all fit on one row', () {
      expect(fit(<double>[60, 60, 60]), const FilterBarFit(shown: <int>[0, 1, 2], hidden: 0, filters: false));
    });

    test('exactly two rows', () {
      expect(
        fit(<double>[96, 96, 96, 96]),
        const FilterBarFit(shown: <int>[0, 1, 2, 3], hidden: 0, filters: false),
      );
    });

    test('one too many: the button leads, then the first m and every one that is on', () {
      // Five of 96 need three rows. Button 70 + 96 / 96 + more 60 fits: m is 2. Option 4 is on.
      expect(
        fit(<double>[96, 96, 96, 96, 96], on: <int>{4}),
        const FilterBarFit(shown: <int>[0, 4], hidden: 3, filters: true),
      );
      expect(
        fit(<double>[96, 96, 96, 96, 96]),
        const FilterBarFit(shown: <int>[0, 1], hidden: 3, filters: true),
      );
    });

    test('the more text is measured for the number it gives', () {
      // Seven of 60 need three rows. With "4 more" 40 wide the first three fit beside it; 70
      // wide, only two do.
      final List<double> seven = List<double>.filled(7, 60);
      expect(
        fit(seven, moreWidth: (int hidden) => 40),
        const FilterBarFit(shown: <int>[0, 1, 2], hidden: 4, filters: true),
      );
      expect(
        fit(seven, moreWidth: (int hidden) => hidden >= 4 ? 70 : 40),
        const FilterBarFit(shown: <int>[0, 1], hidden: 5, filters: true),
      );
    });

    test('when every option that would be tucked away is on, none is and there is no more text', () {
      expect(
        fit(<double>[96, 96, 96, 96, 96], on: <int>{0, 1, 2, 3, 4}),
        const FilterBarFit(shown: <int>[0, 1, 2, 3, 4], hidden: 0, filters: true),
      );
    });

    test('the ones that are on alone need three rows: m is 0 and they take the rows', () {
      expect(
        fit(<double>[150, 150, 150, 150], on: <int>{1, 2, 3}),
        const FilterBarFit(shown: <int>[1, 2, 3], hidden: 1, filters: true),
      );
    });

    test('without a sheet nothing collapses', () {
      expect(
        fit(<double>[96, 96, 96, 96, 96], filters: null),
        const FilterBarFit(shown: <int>[0, 1, 2, 3, 4], hidden: 0, filters: false),
      );
    });

    test('the button and the applied chips count in the rows', () {
      // Button 70 + 96 / 96 + applied 80 = two rows; one more option makes three.
      expect(
        fit(<double>[96, 96], applied: <double>[80], lead: true),
        const FilterBarFit(shown: <int>[0, 1], hidden: 0, filters: true),
      );
      expect(
        fit(<double>[96, 96, 96], applied: <double>[80], lead: true),
        const FilterBarFit(shown: <int>[0], hidden: 2, filters: true),
      );
    });

    test('maxRows 1', () {
      expect(
        fit(<double>[70, 70], maxRows: 1),
        const FilterBarFit(shown: <int>[0, 1], hidden: 0, filters: false),
      );
      expect(
        fit(<double>[70, 70, 70], maxRows: 1),
        const FilterBarFit(shown: <int>[], hidden: 3, filters: true),
      );
    });
  });

  group('the Filters button', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: pill, icon, word, count and paddings', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          _addedBar(<AuraAppliedFilter>[for (int i = 0; i < 12; i++) _applied('Kind $i')]),
          density: density,
          size: const Size(400, 900),
        );
        final Rect pill = parts['filters-button'], icon = parts['filters-icon'];
        final Rect label = parts['filters-label'], count = parts['filters-count'];
        final Rect tap = _rect(tester, find.byType(FilterBarFiltersButton));
        expect(pill.height, 32);
        expect(tap.height, 44);
        expect(tap.width, greaterThanOrEqualTo(44));
        expect(tap.center, pill.center, reason: 'the pill is centred in its tap area');
        expect(icon.left - pill.left, 10, reason: 'the icon box starts where a chip check does');
        expect(icon.size, const Size.square(14));
        expect(icon.center.dy, pill.center.dy);
        expect(label.left - icon.right, 2);
        expect(label.height, 20);
        expect(label.center.dy, pill.center.dy);
        expect(count.left - label.right, 4);
        expect(pill.right - count.right, 12);
        expect(count.height, 18);
        expect(count.center.dy, pill.center.dy);
        final Rect digits = _rect(tester, find.text('12'));
        expect(digits.left - count.left, 4, reason: 'two digits: 4 at the sides');
        expect(count.right - digits.right, 4);
        expect(parts['outer-padding'].left + AuraSpacing.of(density).padScreen, tap.left);
      });
    }

    testWidgets('one digit: the count is 18 round; no count: 12 after the word', (WidgetTester tester) async {
      AuraPartRegistry parts = await _pump(tester, _addedBar(<AuraAppliedFilter>[_applied('My team')]));
      expect(parts['filters-count'].size, const Size.square(18));
      parts = await _pump(tester, _addedBar(const <AuraAppliedFilter>[]));
      expect(parts.rectOf('filters-count'), isNull);
      expect(parts['filters-button'].right - parts['filters-label'].right, 12);
    });
  });

  group('the row', () {
    testWidgets('items 8 apart, 44 tall; rows of pills 12 apart, tap areas touching', (
      WidgetTester tester,
    ) async {
      await _pump(tester, _optionsBar(_kinds.sublist(0, 6), sheet: false));
      final List<Rect> items = _items(tester);
      final List<Rect> firstRow = items.where((Rect r) => r.top == items.first.top).toList();
      final List<Rect> secondRow = items.where((Rect r) => r.top != items.first.top).toList();
      expect(firstRow.length, greaterThan(1));
      expect(secondRow, isNotEmpty);
      for (final Rect r in items) {
        expect(r.height, 44);
      }
      for (int i = 1; i < firstRow.length; i++) {
        expect(firstRow[i].left - firstRow[i - 1].right, 8);
      }
      expect(secondRow.first.top, firstRow.first.bottom, reason: 'run spacing 0: tap areas touch');
      final List<Rect> pills = _rects(find.byType(AuraChip));
      final double secondTop = pills.firstWhere((Rect r) => r.top > pills.first.bottom).top;
      expect(secondTop - pills.first.bottom, 12, reason: 'rows of pills are s3 apart');
    });

    testWidgets('a choice is as wide off as on', (WidgetTester tester) async {
      await _pump(tester, _optionsBar(const <String>['Timecards'], sheet: false));
      final double off = tester.getSize(find.byType(AuraChip)).width;
      await _pump(tester, _optionsBar(const <String>['Timecards'], on: <String>{'Timecards'}, sheet: false));
      expect(tester.getSize(find.byType(AuraChip)).width, off);
    });

    testWidgets('caption 4 above the tap areas, its line box 10 above the pills', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _optionsBar(_kinds.sublist(0, 3)));
      final Rect caption = parts['caption'];
      expect(caption.height, 16);
      expect(parts['option'].top - caption.bottom, 4);
      expect(tester.getRect(find.byType(AuraChip).first).top - caption.bottom, 10);
    });

    testWidgets('the more text and the empty text: 44 tall boxes, 4 at the sides', (
      WidgetTester tester,
    ) async {
      AuraPartRegistry parts = await _pump(tester, _optionsBar(_kinds));
      Rect box = _rect(tester, find.byType(FilterBarText));
      Rect text = parts['more'];
      expect(box.height, 44);
      expect(text.left - box.left, 4);
      expect(box.right - text.right, 4);
      expect(text.center.dy, box.center.dy);
      parts = await _pump(tester, _addedBar(const <AuraAppliedFilter>[]));
      box = _rect(tester, find.byType(FilterBarText));
      text = parts['empty'];
      expect(box.height, 44);
      expect(text.left - box.left, 4);
      expect(box.left - _rect(tester, find.byType(FilterBarFiltersButton)).right, 8);
    });

    testWidgets('every target is at least 44 x 44', (WidgetTester tester) async {
      for (final Widget bar in _variants()) {
        await _pump(tester, bar);
        for (final Rect r in _rects(find.byType(AuraPressable))) {
          expect(r.width, greaterThanOrEqualTo(44));
          expect(r.height, greaterThanOrEqualTo(44));
        }
      }
    });
  });

  group('the status line', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: 4 above, a 44 lane, 8 below; Clear at the end', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          _addedBar(<AuraAppliedFilter>[_applied('My team')], status: '12 requests · 1 filter on'),
          density: density,
        );
        final double padScreen = AuraSpacing.of(density).padScreen;
        final Rect bar = parts['outer-padding'], lane = parts['status'], clear = parts['clear'];
        final Rect row = _rect(tester, find.byType(Wrap));
        final Rect text = _rect(tester, find.text('12 requests · 1 filter on'));
        expect(lane.top - row.bottom, 4);
        expect(lane.height, 44);
        expect(bar.bottom - lane.bottom, 8);
        expect(lane.left - bar.left, padScreen);
        expect(bar.right - lane.right, padScreen);
        expect(clear.right, lane.right, reason: 'Clear at the end');
        expect(clear.height, 44);
        expect(clear.center.dy, lane.center.dy);
        expect(text.left, lane.left);
        expect(text.center.dy, lane.center.dy);
        expect(clear.left - text.right, greaterThanOrEqualTo(8));
      });
    }

    testWidgets('nothing on and no status: no status line', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _optionsBar(_kinds.sublist(0, 3)));
      expect(parts.rectOf('status'), isNull);
      expect(parts['outer-padding'].bottom, _rect(tester, find.byType(Wrap)).bottom);
    });
  });

  group('rows are counted as they are drawn', () {
    for (final double scale in <double>[1, 2]) {
      for (final TextDirection direction in TextDirection.values) {
        testWidgets('${scale}x, ${direction.name}: collapsed on two rows, nothing overlaps or clips', (
          WidgetTester tester,
        ) async {
          final AuraPartRegistry parts = await _pump(
            tester,
            _optionsBar(_kinds, on: <String>{'Travel'}, status: '6 requests · 1 filter on'),
            textScale: scale,
            direction: direction,
            size: const Size(400, 900),
          );
          final Rect row = _rect(tester, find.byType(Wrap));
          final List<Rect> items = _items(tester);
          expect(items.map((Rect r) => r.top).toSet().length, lessThanOrEqualTo(2));
          for (int i = 0; i < items.length; i++) {
            expect(
              row.contains(items[i].topLeft) && row.contains(items[i].bottomRight - const Offset(1, 1)),
              isTrue,
            );
            for (int j = i + 1; j < items.length; j++) {
              expect(items[i].overlaps(items[j]), isFalse, reason: 'items $i and $j');
            }
          }
          final Rect button = _rect(tester, find.byType(FilterBarFiltersButton));
          expect(
            direction == TextDirection.ltr ? button.left : button.right,
            direction == TextDirection.ltr ? row.left : row.right,
          );
          final List<String> shown = <String>[
            for (final FilterBarOptionChip c in tester.widgetList<FilterBarOptionChip>(
              find.byType(FilterBarOptionChip),
            ))
              c.label,
          ];
          expect(shown, contains('Travel'), reason: 'an option that is on is never hidden');
          final int hidden = _kinds.length - shown.length;
          expect(find.text(_more(hidden)), findsOneWidget);
          expect(parts.rectOf('more'), isNotNull);
          // The more text ends the row.
          expect(items.last, _rect(tester, find.byType(FilterBarText)));
          expect(tester.takeException(), isNull);
        });
      }
    }

    testWidgets('a long label is cut at 200; at twice the text size the row cuts it sooner', (
      WidgetTester tester,
    ) async {
      await _pump(tester, _variants()[5], size: const Size(400, 900));
      Finder label = find.descendant(of: find.byType(AuraChip).first, matching: find.byType(Text));
      expect(tester.getSize(label).width, 200);
      await _pump(tester, _variants()[5], textScale: 2, size: const Size(400, 900));
      label = find.descendant(of: find.byType(AuraChip).first, matching: find.byType(Text));
      final Rect row = _rect(tester, find.byType(Wrap));
      expect(tester.getSize(label).width, lessThan(400));
      expect(
        tester.getRect(find.byType(AuraChip).first).width,
        row.width,
        reason: 'the pill fills the row, no more',
      );
      expect(tester.takeException(), isNull);
    });
  });

  group('semantics', () {
    testWidgets('the group, the Filters button, an applied chip, the status line, the more text', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle handle = tester.ensureSemantics();
      await _pump(
        tester,
        _addedBar(<AuraAppliedFilter>[_applied('My team')], status: '12 requests · 1 filter on'),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Filters, 1 applied')),
        isSemantics(label: 'Filters, 1 applied', isButton: true, hasTapAction: true, isFocusable: true),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('My team, remove filter')),
        isSemantics(isButton: true, hasTapAction: true, isFocusable: true),
      );
      expect(
        tester.getSemantics(find.text('12 requests · 1 filter on')),
        isSemantics(label: '12 requests · 1 filter on', isLiveRegion: true),
      );
      expect(find.bySemanticsLabel('Filter approvals'), findsOneWidget);
      expect(
        tester.getSemantics(find.bySemanticsLabel('Clear')),
        isSemantics(isButton: true, hasTapAction: true, isFocusable: true),
      );

      await _pump(tester, _optionsBar(_kinds));
      expect(
        find.bySemanticsLabel('Filter by type'),
        findsOneWidget,
        reason: 'the caption is the name, read once',
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Time off')),
        isSemantics(isButton: true, isFocusable: true, hasSelectedState: true, isSelected: false),
      );
      final String more = _more(_kinds.length - tester.widgetList(find.byType(FilterBarOptionChip)).length);
      expect(tester.getSemantics(find.bySemanticsLabel(more)), isSemantics(isButton: false));
      handle.dispose();
    });
  });

  group('focus', () {
    // Tab moves focus as it does in an app, starting from the page.
    Widget keys(Widget child) => Shortcuts(
      shortcuts: WidgetsApp.defaultShortcuts,
      child: Actions(
        actions: WidgetsApp.defaultActions,
        child: Focus(autofocus: true, skipTraversal: true, child: child),
      ),
    );

    String? focused() {
      final BuildContext? c = FocusManager.instance.primaryFocus?.context;
      if (c == null) return null;
      return c.findAncestorWidgetOfExactType<AuraChip>()?.label ??
          c.findAncestorWidgetOfExactType<FilterBarOptionChip>()?.label ??
          c.findAncestorWidgetOfExactType<FilterBarFiltersButton>()?.label ??
          c.findAncestorWidgetOfExactType<FilterBarClear>()?.label;
    }

    testWidgets('Tab goes through the Filters button, the chips in order, then Clear', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, keys(_wide(_variants()[4])));
      final List<String?> order = <String?>[];
      for (int i = 0; i < 6; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        order.add(focused());
      }
      expect(order, <String>['Filters', 'Time off', 'Expenses', 'Timecards', 'My team', 'Clear']);
    });

    testWidgets('Clear acts on Enter and Space from its focus, and draws the ring', (
      WidgetTester tester,
    ) async {
      var cleared = 0;
      await pumpAura(
        tester,
        keys(
          _wide(
            AuraFilterBar<String>(
              semanticLabel: 'Filter approvals',
              applied: <AuraAppliedFilter>[_applied('My team')],
              filtersLabel: 'Filters',
              onFilters: noop,
              filtersSemanticLabelBuilder: _filters,
              emptyLabel: 'No filters applied',
              clearLabel: 'Clear',
              onClear: () => cleared += 1,
            ),
          ),
        ),
      );
      for (int i = 0; i < 3; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      }
      expect(focused(), 'Clear');
      await tester.pump();
      final AuraFocusRing ring = tester.widget<AuraFocusRing>(
        find.descendant(of: find.byType(FilterBarClear), matching: find.byType(AuraFocusRing)),
      );
      expect(ring.visible, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      expect(cleared, 2);
    });

    testWidgets('an applied chip that goes hands focus to the one in its place, then to Filters', (
      WidgetTester tester,
    ) async {
      final List<String> applied = <String>['My team', 'This month'];
      await pumpAura(
        tester,
        keys(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) => _wide(
              _addedBar(<AuraAppliedFilter>[
                for (final String a in applied) _applied(a, () => setState(() => applied.remove(a))),
              ]),
            ),
          ),
        ),
      );
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(focused(), 'Filters');
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(focused(), 'My team');
      await tester.sendKeyEvent(LogicalKeyboardKey.delete);
      await tester.pump();
      expect(focused(), 'This month');
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pump();
      expect(focused(), 'Filters');
    });

    testWidgets('a tapped option keeps focus while on; turned off and tucked away, focus moves on', (
      WidgetTester tester,
    ) async {
      final Set<String> on = <String>{'Bereavement'};
      await pumpAura(
        tester,
        keys(
          StatefulBuilder(
            builder: (BuildContext context, StateSetter setState) => _wide(
              _optionsBar(
                _kinds,
                on: Set<String>.of(on),
                onToggle: (String k) => setState(() => on.contains(k) ? on.remove(k) : on.add(k)),
              ),
            ),
          ),
        ),
      );
      // Filters, the first options, then Bereavement, which is on.
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(focused(), 'Filters');
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(focused(), 'Time off');
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pump();
      expect(on, contains('Time off'));
      expect(focused(), 'Time off', reason: 'on, it stays in view and keeps focus');
      for (int i = 0; i < _kinds.length && focused() != 'Bereavement'; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      }
      expect(focused(), 'Bereavement');
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pump();
      expect(on, isNot(contains('Bereavement')));
      expect(find.widgetWithText(FilterBarOptionChip, 'Bereavement'), findsNothing);
      expect(focused(), 'Filters', reason: 'nothing follows it in view, so focus goes to Filters');
    });
  });
}
