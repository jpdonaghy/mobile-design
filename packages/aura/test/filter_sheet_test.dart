import 'package:aura/src/components/filter_sheet/filter_sheet_footer.dart';
import 'package:flutter/rendering.dart' show RenderParagraph;
import 'package:flutter/semantics.dart' show DebugSemanticsDumpOrder, SemanticsNode;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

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

/// The caller's filters: what the sheet is given, and a record of every call it makes.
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
  final List<String> calls = <String>[];

  bool get isDefault => sort == _Sort.soonest && statuses.isEmpty && types.isEmpty;

  int get count {
    int n = 0;
    for (final MapEntry<_Type, List<_Status>> e in _requests.entries) {
      if (types.isNotEmpty && !types.contains(e.key)) continue;
      n += e.value.where((_Status s) => statuses.isEmpty || statuses.contains(s)).length;
    }
    return n;
  }

  void setSort(_Sort value) {
    calls.add('sort ${value.name}');
    sort = value;
    notifyListeners();
  }

  void toggleStatus(_Status value) {
    calls.add('status ${value.name}');
    if (!statuses.remove(value)) statuses.add(value);
    notifyListeners();
  }

  void toggleType(_Type value) {
    calls.add('type ${value.name}');
    if (!types.remove(value)) types.add(value);
    notifyListeners();
  }

  void reset() {
    calls.add('reset');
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

AuraFilterSheet _sheet(_Filters f, List<_Group> groups) => AuraFilterSheet(
  title: 'Filters',
  closeSemanticLabel: 'Close filters',
  groups: <AuraFilterGroup>[for (final _Group g in groups) g(f)],
  resultsLabel: _results(f.count),
  resetLabel: 'Reset filters',
  onReset: f.isDefault ? null : f.reset,
);

/// The sheet as the caller keeps it: rebuilt whenever the filters change.
Widget _live(_Filters f, List<_Group> groups) =>
    ListenableBuilder(listenable: f, builder: (BuildContext context, Widget? _) => _sheet(f, groups));

// ---------------------------------------------------------------------------------------------
// Pumps

const Size _screenSize = Size(360, 720);

/// A box that stands for the screen: a navigator for the menu to open in, the sheet drawn in
/// place over its scrim on the page.
Widget _onScreen(Key key, Widget sheet) => Builder(
  key: key,
  builder: (BuildContext context) {
    final aura = context.aura;
    return Container(
      width: _screenSize.width,
      height: _screenSize.height,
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
                    sheet,
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  },
);

Finder _part(String id) => find.byWidgetPredicate((Widget w) => w is AuraPart && w.id == id);

/// The sheet drawn in place on a screen [screen] in size, under a part scope.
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
    SizedBox.fromSize(size: screen, child: sheet),
    density: density,
    direction: direction,
    textScale: textScale,
    size: screen,
  );
  await tester.pumpAndSettle();
  return parts;
}

/// An app-like host: a theme, the app's keys, a local navigator, and a page whose context opens
/// things.
Future<BuildContext> _host(WidgetTester tester, {double textScale = 1}) async {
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
      data: MediaQueryData(size: size, textScaler: TextScaler.linear(textScale)),
      child: Directionality(
        textDirection: TextDirection.ltr,
        child: AuraTheme(
          data: theme,
          child: DefaultTextStyle(
            style: theme.typography.body.copyWith(color: theme.colors.ink.primary),
            child: Shortcuts(
              shortcuts: WidgetsApp.defaultShortcuts,
              child: Actions(
                actions: WidgetsApp.defaultActions,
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
      ),
    ),
  );
  return host;
}

/// Opens the sheet over [host], rebuilt from [f] as it changes.
Future<void> _open(BuildContext host, _Filters f, List<_Group> groups) => showAuraFilterSheet(
  context: host,
  barrierLabel: 'Dismiss filters',
  listenable: f,
  builder: (BuildContext context) => _sheet(f, groups),
);

final Finder _sortField = find.byType(AuraSelectField<_Sort>);

/// A value of the open menu, not the field's.
Finder _inMenu(String label) => find.descendant(of: _part('panel'), matching: find.text(label));

/// What holds keyboard focus, by its words.
String? _focused() {
  final BuildContext? c = FocusManager.instance.primaryFocus?.context;
  if (c == null) return null;
  final AuraButton? button = c.findAncestorWidgetOfExactType<AuraButton>();
  if (button != null) return button.label ?? button.semanticsLabel;
  final AuraCheckbox? box = c.findAncestorWidgetOfExactType<AuraCheckbox>();
  if (box != null) return box.label;
  final AuraField? field = c.findAncestorWidgetOfExactType<AuraField>();
  if (field != null) return field.label;
  final FilterSheetReset? reset = c.findAncestorWidgetOfExactType<FilterSheetReset>();
  if (reset != null) return reset.label;
  // Close: the header's own pressable, named by its spoken label.
  return c.findAncestorWidgetOfExactType<AuraPressable>()?.semanticLabel;
}

/// Every label in the order a screen reader reads them.
List<String> _heard(WidgetTester tester) {
  final List<String> labels = <String>[];
  void visit(SemanticsNode node) {
    if (node.label.isNotEmpty) labels.add(node.label);
    for (final SemanticsNode child in node.debugListChildrenInOrder(DebugSemanticsDumpOrder.traversalOrder)) {
      visit(child);
    }
  }

  // From the top of the tree, so the order among everything on the screen is the one heard.
  SemanticsNode root = tester.getSemantics(find.byType(AuraFilterSheet));
  while (root.parent != null) {
    root = root.parent!;
  }
  visit(root);
  return labels;
}

/// Shift+Tab, [times] times.
Future<void> _back(WidgetTester tester, [int times = 1]) async {
  await tester.sendKeyDownEvent(LogicalKeyboardKey.shift);
  for (int i = 0; i < times; i++) {
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
  }
  await tester.sendKeyUpEvent(LogicalKeyboardKey.shift);
}

// ---------------------------------------------------------------------------------------------

void main() {
  // The golden: one type group with two ticked; sort and status; three groups; ticks that leave
  // nothing; everything at its start; the sort menu open under its field.
  for (final Brightness brightness in Brightness.values) {
    testWidgets('filter-sheet golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              _onScreen(
                const ValueKey<String>('types'),
                _live(_Filters(types: <_Type>{_Type.timeOff, _Type.expenses}), <_Group>[_typeGroup]),
              ),
              _onScreen(
                const ValueKey<String>('sort-and-status'),
                _live(_Filters(sort: _Sort.latest, statuses: <_Status>{_p}), <_Group>[
                  _sortGroup,
                  _statusGroup,
                ]),
              ),
              _onScreen(
                const ValueKey<String>('three-groups'),
                _live(_Filters(statuses: <_Status>{_p}, types: <_Type>{_Type.timeOff}), <_Group>[
                  _sortGroup,
                  _statusGroup,
                  _typeGroup,
                ]),
              ),
            ],
            <Widget>[
              _onScreen(
                const ValueKey<String>('no-matches'),
                _live(_Filters(statuses: <_Status>{_d}, types: <_Type>{_Type.overtime}), <_Group>[
                  _statusGroup,
                  _typeGroup,
                ]),
              ),
              _onScreen(
                const ValueKey<String>('nothing-to-reset'),
                _live(_Filters(), <_Group>[_sortGroup, _statusGroup]),
              ),
              _onScreen(
                const ValueKey<String>('menu-open'),
                _live(_Filters(statuses: <_Status>{_p}), <_Group>[_sortGroup, _statusGroup]),
              ),
            ],
          ]),
          brightness: brightness,
          size: Size(_screenSize.width * 3 + 24 * 4, _screenSize.height * 2 + 24 * 3),
        );
        await tester.pumpAndSettle();
        await tester.tap(
          find.descendant(of: find.byKey(const ValueKey<String>('menu-open')), matching: _sortField),
        );
        await tester.pumpAndSettle();
        await expectGolden('filter-sheet', brightness);
      });
    });
  }

  group('dimensions', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      testWidgets('${density.name}: body, groups, rows, lines and footer', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pumpParts(
          tester,
          _sheet(_Filters(statuses: <_Status>{_p}), <_Group>[_sortGroup, _statusGroup]),
          density: density,
        );
        final Rect surface = parts['surface'], body = parts['body'], group = parts['group'];
        final Rect field = parts['field'], caption = parts['caption'], row = parts['row'];
        final Rect divider = parts['divider'];

        expect(group.left - surface.left, spacing.padScreen, reason: 'body side padding, start');
        expect(surface.right - group.right, spacing.padScreen, reason: 'body side padding, end');
        expect(group.top - body.top, 8, reason: 's2 above the first group');
        expect(caption.top - field.bottom, 20, reason: 's5 between groups');
        expect(row.top - caption.bottom, 4, reason: 's1 under the caption');
        expect(row.height, spacing.rowH, reason: 'a checkbox row');
        expect(row.left, group.left, reason: 'contained: the body pads the rows');

        expect(divider.height, 1);
        expect(divider.top, row.bottom, reason: 'the line is under the row');
        expect(divider.left, row.left);
        expect(divider.right, row.right);
        expect(_part('divider'), findsNWidgets(_statuses.length - 1), reason: 'none under the last row');
        final Rect lastRow = tester.getRect(
          find.ancestor(of: find.text('Denied'), matching: find.byType(AuraCheckbox)),
        );
        expect(body.bottom - lastRow.bottom, 20, reason: 's5 under the last group');

        final Rect footer = parts['footer'], reset = parts['reset'], results = parts['results'];
        expect(
          reset.left - footer.left,
          spacing.padScreen - spacing.s2,
          reason: "Reset's padding reaches s2 into the footer's side padding",
        );
        expect(
          tester.getRect(find.text('Reset filters')).left,
          group.left,
          reason: "Reset's words start on the body's column",
        );
        expect(footer.right - results.right, spacing.padScreen, reason: 'footer side padding, end');
        expect(results.left - reset.right, 12, reason: 's3 from Reset to the results button');
        expect(results.top - footer.top, 12, reason: 'footer top s3');
        expect(footer.bottom - results.bottom, 24, reason: 'footer bottom s6');
        expect(reset.center.dy, results.center.dy, reason: "Reset centred on the button's height");
        expect(
          reset.width,
          tester.getSize(find.text('Reset filters')).width + 16,
          reason: 'as wide as its label, s2 at each side',
        );
        expect(results.height, greaterThanOrEqualTo(spacing.controlH));
      });
    }

    testWidgets("a caption is drawn in the Field label's type and colour", (WidgetTester tester) async {
      for (final Brightness brightness in Brightness.values) {
        await pumpAura(
          tester,
          SizedBox(width: 360, height: 900, child: _sheet(_Filters(), <_Group>[_sortGroup, _statusGroup])),
          brightness: brightness,
          size: const Size(360, 900),
        );
        await tester.pumpAndSettle();
        final AuraThemeData aura = AuraThemeData.compose(brightness: brightness);
        final TextStyle caption = tester.widget<Text>(find.text('Status')).style!;
        expect(caption, tester.widget<Text>(find.text('Sort by')).style);
        expect(caption, aura.typography.labelSmall(color: aura.colors.ink.primary));
      }
    });

    testWidgets('right to left: Reset at the right, the button after it, boxes at the right', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _sheet(_Filters(types: <_Type>{_Type.timeOff}), <_Group>[_typeGroup]),
        direction: TextDirection.rtl,
      );
      final Rect footer = parts['footer'], reset = parts['reset'], results = parts['results'];
      expect(footer.right - reset.right, 12, reason: 'padScreen less s2, at the right');
      expect(tester.getRect(find.text('Reset filters')).right, parts['group'].right);
      expect(reset.left - results.right, 12);
      expect(results.left - footer.left, 20);
      final Rect box = tester.getRect(find.byType(AuraSelectionMark).first);
      expect(parts['surface'].right - box.right, 20, reason: 'the box at the logical start');
      final RenderParagraph caption = tester.renderObject(find.text('Request type'));
      expect(caption.textDirection, TextDirection.rtl);
    });

    testWidgets('at 200% text Reset moves under the button, centred, s2 below; nothing clips', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pumpParts(
        tester,
        _sheet(_Filters(statuses: <_Status>{_p}), <_Group>[_sortGroup, _statusGroup]),
        textScale: 2,
      );
      expect(tester.takeException(), isNull);
      final Rect footer = parts['footer'], reset = parts['reset'], results = parts['results'];
      expect(results.left - footer.left, 20);
      expect(footer.right - results.right, 20, reason: 'the button takes the whole width');
      expect(results.top - footer.top, 12);
      expect(reset.top - results.bottom, 8, reason: 's2 under the button');
      expect(reset.center.dx, closeTo(results.center.dx, 0.01), reason: 'centred');
      expect(footer.bottom - reset.bottom, 24);
      final RenderParagraph label = tester.renderObject(find.text('Reset filters'));
      expect(label.didExceedMaxLines, isFalse, reason: 'Reset is not cut');
      expect(parts['caption'].height, 40, reason: 'the caption grows with the text');
    });
  });

  group('behaviour', () {
    testWidgets('live: a tick goes to the caller at once; a notify rebuilds the label', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final _Filters f = _Filters(types: <_Type>{_Type.timeOff, _Type.expenses});
      _open(host, f, <_Group>[_sortGroup, _typeGroup]);
      await tester.pumpAndSettle();
      expect(find.text('Show 12 requests'), findsOneWidget);

      await tester.tap(find.text('Timecards'));
      expect(f.calls, <String>['type timecards'], reason: 'at once, before any frame');
      await tester.pump();
      expect(find.text('Show 21 requests'), findsOneWidget);
      expect(tester.widget<AuraCheckbox>(find.widgetWithText(AuraCheckbox, 'Timecards')).checked, isTrue);

      // A change from outside the sheet: the label follows.
      f.toggleType(_Type.mileage);
      await tester.pump();
      expect(find.text('Show 23 requests'), findsOneWidget);
      expect(tester.widget<AuraCheckbox>(find.widgetWithText(AuraCheckbox, 'Mileage')).checked, isTrue);
    });

    testWidgets('live: a pick goes to the caller at once; the arrow points up while the menu is open', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final _Filters f = _Filters(types: <_Type>{_Type.timeOff, _Type.expenses});
      _open(host, f, <_Group>[_sortGroup, _typeGroup]);
      await tester.pumpAndSettle();

      // The menu: open under the field with its arrow up, a pick goes to the caller.
      await tester.tap(_sortField);
      await tester.pumpAndSettle();
      expect(tester.widget<AuraSelectField<_Sort>>(_sortField).expanded, isTrue);
      expect(
        find.byWidgetPredicate((Widget w) => w is AuraIcon && w.name == AuraIconName.chevronUp),
        findsOneWidget,
      );
      expect(tester.getRect(_part('panel')).top, greaterThan(tester.getRect(_sortField).bottom));
      await tester.tap(_inMenu('Most hours'));
      expect(f.calls.last, 'sort mostHours');
      await tester.pumpAndSettle();
      expect(tester.widget<AuraSelectField<_Sort>>(_sortField).expanded, isFalse);
      expect(find.descendant(of: _sortField, matching: find.text('Most hours')), findsOneWidget);

      // The chosen value again changes nothing.
      await tester.tap(_sortField);
      await tester.pumpAndSettle();
      await tester.tap(_inMenu('Most hours'));
      await tester.pumpAndSettle();
      expect(f.calls, <String>['sort mostHours']);
    });

    testWidgets('Reset calls onReset and the sheet stays; with nothing to reset it is disabled', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final _Filters f = _Filters(statuses: <_Status>{_d}, types: <_Type>{_Type.overtime});
      _open(host, f, <_Group>[_statusGroup, _typeGroup]);
      await tester.pumpAndSettle();
      expect(find.text('No matches'), findsOneWidget);
      final Finder results = find.widgetWithText(AuraButton, 'No matches');
      expect(tester.widget<AuraButton>(results).onPressed, isNotNull, reason: 'no matches: still enabled');

      // Reset's tap area reaches into the footer's side padding.
      final Rect reset = tester.getRect(find.byType(FilterSheetReset));
      expect(reset.left, lessThan(tester.getRect(find.text('Reset filters')).left - 4));
      await tester.tapAt(Offset(reset.left + 2, reset.center.dy));
      await tester.pumpAndSettle();
      expect(f.calls, <String>['reset']);
      expect(find.byType(AuraFilterSheet), findsOneWidget, reason: 'Reset keeps the sheet open');
      expect(find.text('Show 40 requests'), findsOneWidget);
      expect(tester.widget<FilterSheetReset>(find.byType(FilterSheetReset)).onPressed, isNull);

      await tester.tap(find.text('Reset filters'));
      await tester.pumpAndSettle();
      expect(f.calls, <String>['reset'], reason: 'disabled: a tap does nothing');
      expect(
        tester.getSemantics(find.bySemanticsLabel('Reset filters')),
        isSemantics(isButton: true, hasEnabledState: true, isEnabled: false, isFocusable: false),
      );
    });

    testWidgets('every way of closing closes, and leaves the filters as they are', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final _Filters f = _Filters(types: <_Type>{_Type.timeOff});
      final Map<String, Future<void> Function()> ways = <String, Future<void> Function()>{
        'Close': () => tester.tap(find.bySemanticsLabel('Close filters')),
        'results button': () => tester.tap(find.text('Show 7 requests')),
        'Esc': () => tester.sendKeyEvent(LogicalKeyboardKey.escape),
        'Back': () => Navigator.maybePop(host),
        'scrim': () => tester.tapAt(const Offset(200, 20)),
        'pull down': () => tester.drag(find.text('Filters'), const Offset(0, 300)),
      };
      for (final MapEntry<String, Future<void> Function()> way in ways.entries) {
        bool closed = false;
        _open(host, f, <_Group>[_typeGroup]).then((_) => closed = true);
        await tester.pumpAndSettle();
        expect(find.byType(AuraFilterSheet), findsOneWidget);
        await way.value();
        await tester.pumpAndSettle();
        expect(closed, isTrue, reason: way.key);
        expect(find.byType(AuraFilterSheet), findsNothing, reason: way.key);
      }
      expect(f.calls, isEmpty);
      expect(f.types, <_Type>{_Type.timeOff});
    });

    testWidgets('keys: Tab through Close, the field, the rows, Reset, the button; Space ticks a row', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      final _Filters f = _Filters(statuses: <_Status>{_p});
      _open(host, f, <_Group>[_sortGroup, _statusGroup]);
      await tester.pumpAndSettle();
      final List<String?> order = <String?>[];
      for (int i = 0; i < 7; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        order.add(_focused());
      }
      expect(order, <String>[
        'Close filters',
        'Sort by',
        'Pending',
        'Approved',
        'Denied',
        'Reset filters',
        'Show 16 requests',
      ]);

      // Reset draws the ring when it has keyboard focus.
      await _back(tester);
      await tester.pump();
      expect(_focused(), 'Reset filters');
      expect(
        tester
            .widget<AuraFocusRing>(
              find.descendant(of: find.byType(FilterSheetReset), matching: find.byType(AuraFocusRing)),
            )
            .visible,
        isTrue,
      );

      // Space ticks a row.
      await _back(tester, 2);
      expect(_focused(), 'Approved');
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      expect(f.calls, <String>['status approved']);
    });

    testWidgets('keys: Enter opens the menu; Esc closes it first, then the sheet', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      _open(host, _Filters(statuses: <_Status>{_p}), <_Group>[_sortGroup, _statusGroup]);
      await tester.pumpAndSettle();
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      expect(_focused(), 'Sort by');
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(_part('panel'), findsOneWidget);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(_part('panel'), findsNothing);
      expect(find.byType(AuraFilterSheet), findsOneWidget, reason: 'Esc closed the menu, not the sheet');
      expect(_focused(), 'Sort by', reason: 'focus goes back to the field');
      await tester.sendKeyEvent(LogicalKeyboardKey.space);
      await tester.pumpAndSettle();
      expect(_part('panel'), findsOneWidget, reason: 'Space opens it too');
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(_part('panel'), findsNothing);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(find.byType(AuraFilterSheet), findsNothing);
    });

    testWidgets('at 200% text, Tab and a screen reader go to the button first, then Reset under it', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester, textScale: 2);
      _open(host, _Filters(statuses: <_Status>{_p}), <_Group>[_statusGroup]);
      await tester.pumpAndSettle();
      expect(
        tester.getRect(find.byType(FilterSheetReset)).top,
        greaterThan(tester.getRect(find.widgetWithText(AuraButton, 'Show 16 requests')).bottom),
        reason: 'Reset stands under the button',
      );
      final List<String?> order = <String?>[];
      for (int i = 0; i < 6; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        order.add(_focused());
      }
      expect(order, <String>[
        'Close filters',
        'Pending',
        'Approved',
        'Denied',
        'Show 16 requests',
        'Reset filters',
      ]);
      final List<String> heard = _heard(tester);
      expect(heard.indexOf('Show 16 requests'), lessThan(heard.indexOf('Reset filters')));
    });

    testWidgets('side by side, a screen reader says Reset, then the button', (WidgetTester tester) async {
      final BuildContext host = await _host(tester);
      _open(host, _Filters(statuses: <_Status>{_p}), <_Group>[_statusGroup]);
      await tester.pumpAndSettle();
      final List<String> heard = _heard(tester);
      expect(heard.indexOf('Reset filters'), lessThan(heard.indexOf('Show 16 requests')));
      expect(heard.indexOf('Reset filters'), greaterThan(heard.indexOf('Denied')));
    });

    testWidgets('with nothing to reset, Tab goes from the last row to the button', (
      WidgetTester tester,
    ) async {
      final BuildContext host = await _host(tester);
      _open(host, _Filters(), <_Group>[_statusGroup]);
      await tester.pumpAndSettle();
      final List<String?> order = <String?>[];
      for (int i = 0; i < 5; i++) {
        await tester.sendKeyEvent(LogicalKeyboardKey.tab);
        order.add(_focused());
      }
      expect(order, <String>['Close filters', 'Pending', 'Approved', 'Denied', 'Show 40 requests']);
    });

    testWidgets('semantics: a group named by its caption, its rows, the field and the live button', (
      WidgetTester tester,
    ) async {
      await pumpAura(
        tester,
        SizedBox(
          width: 360,
          height: 900,
          child: _sheet(_Filters(statuses: <_Status>{_p}), <_Group>[_sortGroup, _statusGroup]),
        ),
        size: const Size(360, 900),
      );
      await tester.pumpAndSettle();

      final SemanticsNode status = tester.getSemantics(find.bySemanticsLabel('Status'));
      expect(status, isSemantics(label: 'Status', isButton: false, hasTapAction: false));
      expect(
        <String>[
          for (final SemanticsNode n in status.debugListChildrenInOrder(
            DebugSemanticsDumpOrder.traversalOrder,
          ))
            n.label,
        ],
        <String>['Pending', 'Approved', 'Denied'],
        reason: 'the caption is the name, read once; the rows are inside',
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Pending')),
        isSemantics(
          label: 'Pending',
          hasCheckedState: true,
          isChecked: true,
          hasEnabledState: true,
          isEnabled: true,
          isFocusable: true,
          hasTapAction: true,
        ),
      );

      final List<SemanticsNode> sort = find.semantics.byLabel('Sort by').evaluate().toList();
      expect(sort, hasLength(1), reason: 'the field stands for its group: the caption is said once');
      final SemanticsNode field = sort.single;
      expect(
        field,
        isSemantics(
          label: 'Sort by',
          value: 'Soonest first',
          isButton: true,
          hasExpandedState: true,
          isExpanded: false,
          hasTapAction: true,
        ),
      );

      expect(
        tester.getSemantics(find.bySemanticsLabel('Show 16 requests')),
        isSemantics(
          label: 'Show 16 requests',
          isButton: true,
          isLiveRegion: true,
          isEnabled: true,
          hasTapAction: true,
        ),
      );
      expect(
        tester.getSemantics(find.bySemanticsLabel('Reset filters')),
        isSemantics(isButton: true, isEnabled: true, isFocusable: true, hasTapAction: true),
      );
    });

    test('one to three groups; a one value group of two to eight; values unique', () {
      final _Filters f = _Filters();
      AuraFilterSheet withGroups(List<AuraFilterGroup> groups) => AuraFilterSheet(
        title: 'Filters',
        closeSemanticLabel: 'Close filters',
        groups: groups,
        resultsLabel: 'Show 40 requests',
        resetLabel: 'Reset filters',
      );
      expect(() => withGroups(List<AuraFilterGroup>.empty()), throwsAssertionError);
      expect(
        () => withGroups(<AuraFilterGroup>[_sortGroup(f), _statusGroup(f), _typeGroup(f), _statusGroup(f)]),
        throwsAssertionError,
      );
      expect(
        withGroups(<AuraFilterGroup>[_sortGroup(f), _statusGroup(f), _typeGroup(f)]).groups,
        hasLength(3),
      );
      expect(
        () => AuraFilterGroup.value<_Sort>(
          caption: 'Sort by',
          options: _sorts.sublist(0, 1),
          value: null,
          placeholder: 'Choose an order',
          onChanged: f.setSort,
        ),
        throwsAssertionError,
      );
      expect(
        () => AuraFilterGroup.value<int>(
          caption: 'Week',
          options: <AuraSelectOption<int>>[
            for (int i = 1; i <= 9; i++) AuraSelectOption<int>(value: i, label: 'Week $i'),
          ],
          value: 1,
          placeholder: 'Choose a week',
          onChanged: (int _) {},
        ),
        throwsAssertionError,
      );
      expect(
        () => AuraFilterGroup.options<_Status>(
          caption: 'Status',
          options: <AuraFilterOption<_Status>>[_statuses.first, _statuses.first],
          selected: <_Status>{},
          onToggle: f.toggleStatus,
        ),
        throwsAssertionError,
      );
    });
  });
}
