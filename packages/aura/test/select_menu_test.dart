import 'package:flutter/gestures.dart' show PointerDeviceKind;
import 'package:flutter/rendering.dart' show RenderFollowerLayer;
import 'package:flutter/semantics.dart' show SemanticsNode, SemanticsRole;
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const List<AuraSelectOption<String>> _four = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'soonest', label: 'Soonest first'),
  AuraSelectOption<String>(value: 'latest', label: 'Latest first'),
  AuraSelectOption<String>(value: 'most', label: 'Most hours'),
  AuraSelectOption<String>(value: 'fewest', label: 'Fewest hours'),
];

const List<AuraSelectOption<String>> _eight = <AuraSelectOption<String>>[
  ..._four,
  AuraSelectOption<String>(value: 'az', label: 'Name A to Z'),
  AuraSelectOption<String>(value: 'za', label: 'Name Z to A'),
  AuraSelectOption<String>(value: 'newest', label: 'Newest request'),
  AuraSelectOption<String>(value: 'oldest', label: 'Oldest request'),
];

const List<AuraSelectOption<String>> _oneUnavailable = <AuraSelectOption<String>>[
  AuraSelectOption<String>(value: 'soonest', label: 'Soonest first'),
  AuraSelectOption<String>(value: 'latest', label: 'Latest first'),
  AuraSelectOption<String>(value: 'nearest', label: 'Nearest first', enabled: false),
  AuraSelectOption<String>(value: 'most', label: 'Most hours'),
];

Finder _part(String id) => find.byWidgetPredicate((Widget w) => w is AuraPart && w.id == id);

/// A part of the open menu, not of the field it hangs from.
Finder _menuPart(String id) => find.descendant(of: _part('panel'), matching: _part(id));

/// The row that holds [label].
Finder _row(String label) => find.ancestor(
  of: find.descendant(of: _part('panel'), matching: find.text(label)),
  matching: _part('row'),
);

/// The Field "Sort by" with the chosen order, as wide as a field in a sheet on a phone.
Widget _field(
  String? value, {
  bool open = false,
  List<AuraSelectOption<String>> options = _four,
  ValueSetter<BuildContext>? onPressed,
}) => SizedBox(
  width: 320,
  child: AuraField(
    label: 'Sort by',
    collapseEmptyFoot: true,
    child: Builder(
      builder: (BuildContext context) => AuraSelectField<String>(
        placeholder: 'Choose an order',
        selectedOption: value == null
            ? null
            : options.firstWhere((AuraSelectOption<String> o) => o.value == value),
        expanded: open,
        onPressed: onPressed == null ? null : () => onPressed(context),
      ),
    ),
  ),
);

/// The menu drawn open in place, as the gallery shows it.
Widget _held(List<AuraSelectOption<String>> options, {bool above = false, Key? key}) => SizedBox(
  key: key,
  width: 320,
  child: AuraSelectMenuInPlace<String>(
    field: _field('soonest', open: true, options: options, onPressed: (_) {}),
    options: options,
    value: 'soonest',
    semanticLabel: 'Sort by',
    above: above,
  ),
);

/// A screen with a navigator: the Field near the top (or near the bottom when [low]) over a
/// layer that counts the taps it gets. Each time the menu completes, what it completed with
/// lands in [results].
class _Screen extends StatefulWidget {
  const _Screen({
    required this.results,
    this.options = _four,
    this.value = 'soonest',
    this.low = false,
    this.navigator,
    this.underTaps,
  });

  final List<String?> results;
  final List<AuraSelectOption<String>> options;
  final String? value;
  final bool low;
  final GlobalKey<NavigatorState>? navigator;
  final ValueNotifier<int>? underTaps;

  @override
  State<_Screen> createState() => _ScreenState();
}

class _ScreenState extends State<_Screen> {
  late String? _value = widget.value;
  bool _open = false;

  Future<void> _choose(BuildContext field) async {
    setState(() => _open = true);
    final String? picked = await showAuraSelectMenu<String>(
      context: field,
      options: widget.options,
      value: _value,
      semanticLabel: 'Sort by',
    );
    widget.results.add(picked);
    if (!mounted) return;
    setState(() {
      _open = false;
      _value = picked ?? _value;
    });
  }

  @override
  Widget build(BuildContext context) => Navigator(
    key: widget.navigator,
    onGenerateRoute: (RouteSettings settings) => PageRouteBuilder<void>(
      pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => Stack(
        children: <Widget>[
          Positioned.fill(
            child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => widget.underTaps?.value++),
          ),
          PositionedDirectional(
            start: 24,
            top: widget.low ? null : 24,
            bottom: widget.low ? 24 : null,
            child: _field(_value, open: _open, options: widget.options, onPressed: _choose),
          ),
        ],
      ),
    ),
  );
}

/// The Field alone, choosing through the real menu, for a sheet's body. Each time the menu
/// completes, what it completed with lands in [results].
class _Chooser extends StatefulWidget {
  const _Chooser({required this.results});

  final List<String?> results;

  @override
  State<_Chooser> createState() => _ChooserState();
}

class _ChooserState extends State<_Chooser> {
  String? _value = 'soonest';
  bool _open = false;

  Future<void> _choose(BuildContext field) async {
    setState(() => _open = true);
    final String? picked = await showAuraSelectMenu<String>(
      context: field,
      options: _four,
      value: _value,
      semanticLabel: 'Sort by',
    );
    widget.results.add(picked);
    if (!mounted) return;
    setState(() {
      _open = false;
      _value = picked ?? _value;
    });
  }

  @override
  Widget build(BuildContext context) => _field(_value, open: _open, onPressed: _choose);
}

/// The space above the Field in the sheet's body that brings it low, where the room under it
/// is short.
const double _lowInSheet = 380;

/// A sheet holding the Field, low in its body with [low].
AuraSheet _sheet(List<String?> results, {bool low = false}) => AuraSheet(
  initialDetent: AuraSheetDetent.full,
  head: AuraSheetHeader(title: 'Filter shifts', closeSemanticLabel: 'Close', onClose: () {}),
  body: <Widget>[
    if (low) const SizedBox(height: _lowInSheet),
    _Chooser(results: results),
  ],
);

/// A screen with a navigator whose first page [page] builds: a new one each time, so its page is
/// built again.
Widget _navigator(WidgetBuilder page) => Navigator(
  key: UniqueKey(),
  onGenerateRoute: (RouteSettings settings) => PageRouteBuilder<void>(
    pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => page(context),
  ),
);

/// Opens a sheet holding the Field through `showAuraSheet`, pumping one frame.
Future<void> _showSheet(WidgetTester tester, List<String?> results, {bool low = false}) async {
  late BuildContext host;
  await pumpAura(
    tester,
    _navigator((BuildContext context) {
      host = context;
      return const SizedBox.expand();
    }),
    size: const Size(480, 640),
  );
  showAuraSheet<void>(host, barrierLabel: 'Close filters', builder: (_) => _sheet(results, low: low));
  await tester.pump();
}

/// Whether the open panel is drawn: it is not while its field is not, as while a sheet's content
/// is still fading in.
bool _drawn(WidgetTester tester) => tester
    .renderObject<RenderFollowerLayer>(
      find.ancestor(of: _part('panel'), matching: find.byType(CompositedTransformFollower)),
    )
    .link
    .leader != null;

/// The open panel, where it is drawn, hangs 6 under the enclosure or 6 over the Field's top.
void _expectHung(WidgetTester tester) {
  if (!_drawn(tester)) return;
  final Rect panel = tester.getRect(_part('panel'));
  final Rect enclosure = tester.getRect(_part('enclosure'));
  final Rect field = tester.getRect(find.byType(AuraField));
  final bool under = (panel.top - enclosure.bottom - 6).abs() < 0.01;
  final bool over = (field.top - panel.bottom - 6).abs() < 0.01;
  expect(under || over, isTrue, reason: 'panel $panel, enclosure $enclosure, field $field');
  // It grows from the middle of the edge it hangs by.
  expect(panel.center.dx, closeTo(enclosure.center.dx, 0.01));
}

Future<void> _open(WidgetTester tester) async {
  await tester.tap(find.byType(AuraSelectField<String>));
  await tester.pumpAndSettle();
}

/// The select field's own focus node.
FocusNode _fieldFocus(WidgetTester tester) => Focus.of(
  tester.element(find.descendant(of: find.byType(AuraSelectField<String>), matching: find.byType(Row)).first),
);

/// The focus node of the open menu's row that holds [label].
FocusNode _rowFocus(WidgetTester tester, String label) =>
    Focus.of(tester.element(find.descendant(of: _part('panel'), matching: find.text(label))));

void main() {
  // Four menus held open: at rest; over the field with a row pressed; eight values with a row
  // focused from the keyboard; one value that cannot be picked, with a row under the pointer.
  for (final Brightness brightness in Brightness.values) {
    testWidgets('select-menu golden, ${brightness.name}', (WidgetTester tester) async {
      showKeyboardFocus();
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[
              _held(_four, key: const ValueKey<String>('rest')),
              _held(_four, above: true, key: const ValueKey<String>('above')),
              _held(_eight, key: const ValueKey<String>('eight')),
              _held(_oneUnavailable, key: const ValueKey<String>('one-unavailable')),
            ],
          ]),
          brightness: brightness,
          size: const Size(1424, 588),
        );
        Finder inMenu(String key, String label) =>
            find.descendant(of: find.byKey(ValueKey<String>(key)), matching: find.text(label));

        final TestGesture press = await tester.startGesture(
          tester.getCenter(inMenu('above', 'Latest first')),
        );
        Focus.of(tester.element(inMenu('eight', 'Latest first'))).requestFocus();
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
        final TestGesture mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
        await mouse.addPointer(location: Offset.zero);
        await mouse.moveTo(tester.getCenter(inMenu('one-unavailable', 'Most hours')));
        // The hover eases in from the frame after the pointer arrives.
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 300));
        await expectGolden('select-menu', brightness);

        await press.cancel();
        await mouse.removePointer();
      });
    });
  }

  group('sizes', () {
    testWidgets('as wide as the box, 6 under it, 6 above the first row and below the last', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 640));
      await _open(tester);
      final Rect enclosure = tester.getRect(_part('enclosure'));
      final Rect panel = tester.getRect(_part('panel'));
      final int count = _menuPart('row').evaluate().length;
      final List<Rect> rows = <Rect>[for (int i = 0; i < count; i++) tester.getRect(_menuPart('row').at(i))];
      expect(panel.left, enclosure.left);
      expect(panel.width, enclosure.width);
      expect(panel.top - enclosure.bottom, 6);
      expect(rows, hasLength(4));
      expect(rows.first.top - panel.top, 6);
      expect(panel.bottom - rows.last.bottom, 6);
      for (final Rect row in rows) {
        expect(row.height, 56, reason: 'rowH');
        expect(row.width, panel.width);
      }
      expect(panel.height, 6 + 4 * 56 + 6);
    });

    testWidgets('a label 16 in from the start, the check 20 and 16 in from the end, 8 or more apart', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 640));
      await _open(tester);
      final Rect row = tester.getRect(_row('Soonest first'));
      final Rect label = tester.getRect(find.descendant(of: _row('Soonest first'), matching: _part('label')));
      final Rect check = tester.getRect(_menuPart('check'));
      expect(label.left - row.left, 16);
      expect(row.right - check.right, 16);
      expect(check.size, const Size(20, 20));
      expect(check.center.dy, row.center.dy);
      expect(check.left - label.right, greaterThanOrEqualTo(8));
      expect(_menuPart('check'), findsOneWidget, reason: 'only the chosen value has the check');
    });

    testWidgets('the chosen value has a quiet fill 12 in from each side, as tall as its row', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 640));
      await _open(tester);
      final Rect panel = tester.getRect(_part('panel'));
      final Rect row = tester.getRect(_row('Soonest first'));
      final Rect fill = tester.getRect(_menuPart('fill'));
      expect(_menuPart('fill'), findsOneWidget, reason: 'only the chosen value has the fill');
      expect(fill.left - panel.left, 12);
      expect(panel.right - fill.right, 12);
      expect(fill.top, row.top);
      expect(fill.height, row.height);
    });

    testWidgets('eight values fit with no scrolling: 460 tall', (WidgetTester tester) async {
      await pumpAura(
        tester,
        _Screen(results: <String?>[], options: _eight),
        size: const Size(480, 640),
      );
      await _open(tester);
      expect(tester.getSize(_part('panel')).height, 460);
    });

    testWidgets('opens above, 6 over the label row, when the room under the box is short', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, _Screen(results: <String?>[], low: true), size: const Size(480, 640));
      await _open(tester);
      final Rect field = tester.getRect(find.byType(AuraField));
      final Rect label = tester.getRect(find.text('Sort by'));
      final Rect enclosure = tester.getRect(_part('enclosure'));
      final Rect panel = tester.getRect(_part('panel'));
      expect(field.top, lessThan(enclosure.top));
      expect(field.top - panel.bottom, 6);
      expect(label.top, greaterThanOrEqualTo(panel.bottom), reason: 'the label stays in view');
      expect(panel.left, enclosure.left);
      expect(panel.width, enclosure.width);
    });

    testWidgets('held open over the field, 6 over its label row', (WidgetTester tester) async {
      await pumpAura(tester, _held(_four, above: true), size: const Size(480, 640));
      final Rect field = tester.getRect(find.byType(AuraField));
      final Rect panel = tester.getRect(_part('panel'));
      expect(field.top - panel.bottom, 6);
      expect(panel.width, tester.getRect(_part('enclosure')).width);
    });

    testWidgets('right to left: labels at the start, the check at the end', (WidgetTester tester) async {
      await pumpAura(
        tester,
        _Screen(results: <String?>[]),
        size: const Size(480, 640),
        direction: TextDirection.rtl,
      );
      await _open(tester);
      final Rect enclosure = tester.getRect(_part('enclosure'));
      final Rect panel = tester.getRect(_part('panel'));
      final Rect row = tester.getRect(_row('Soonest first'));
      final Rect label = tester.getRect(find.descendant(of: _row('Soonest first'), matching: _part('label')));
      final Rect check = tester.getRect(_menuPart('check'));
      expect(panel.left, enclosure.left);
      expect(panel.width, enclosure.width);
      expect(row.right - label.right, 16);
      expect(check.left - row.left, 16);
    });

    testWidgets('at 200% text the rows grow with their label and nothing clips', (WidgetTester tester) async {
      await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 900), textScale: 2);
      await _open(tester);
      expect(tester.takeException(), isNull);
      final Rect row = tester.getRect(_row('Soonest first'));
      final Rect label = tester.getRect(find.descendant(of: _row('Soonest first'), matching: _part('label')));
      expect(label.height, 48);
      expect(row.height, 48 + 16);
      expect(label.top - row.top, 8);
      final Rect panel = tester.getRect(_part('panel'));
      expect(panel.top - tester.getRect(_part('enclosure')).bottom, 6);
    });

    testWidgets('with no room either way it stops at the screen and its rows scroll', (
      WidgetTester tester,
    ) async {
      await pumpAura(
        tester,
        _Screen(results: <String?>[], options: _eight),
        size: const Size(480, 420),
        textScale: 2,
      );
      await _open(tester);
      expect(tester.takeException(), isNull);
      final Rect panel = tester.getRect(_part('panel'));
      final Rect enclosure = tester.getRect(_part('enclosure'));
      expect(panel.top - enclosure.bottom, 6);
      expect(panel.bottom, 420);
      // The last value is reached by scrolling the rows.
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      await tester.pump();
      expect(_rowFocus(tester, 'Oldest request').hasPrimaryFocus, isTrue);
      expect(tester.getRect(_row('Oldest request')).bottom, lessThanOrEqualTo(420));
    });
  });

  group('closing', () {
    testWidgets('a tap on a value completes with it', (WidgetTester tester) async {
      final List<String?> results = <String?>[];
      await pumpAura(tester, _Screen(results: results), size: const Size(480, 640));
      await _open(tester);
      await tester.tap(find.text('Latest first'));
      await tester.pumpAndSettle();
      expect(results, <String?>['latest']);
      expect(_part('panel'), findsNothing);
      expect(find.text('Latest first'), findsOneWidget, reason: 'the field shows the pick');
    });

    testWidgets('a tap on the value already chosen completes with null', (WidgetTester tester) async {
      final List<String?> results = <String?>[];
      await pumpAura(tester, _Screen(results: results), size: const Size(480, 640));
      await _open(tester);
      await tester.tap(find.descendant(of: _part('panel'), matching: find.text('Soonest first')));
      await tester.pumpAndSettle();
      expect(results, <String?>[null]);
    });

    testWidgets('a tap outside completes with null and reaches nothing under it', (
      WidgetTester tester,
    ) async {
      final List<String?> results = <String?>[];
      final ValueNotifier<int> under = ValueNotifier<int>(0);
      await pumpAura(
        tester,
        _Screen(results: results, underTaps: under),
        size: const Size(480, 640),
      );
      await tester.tapAt(const Offset(460, 600));
      expect(under.value, 1, reason: 'the layer under counts taps while the menu is closed');
      await _open(tester);
      await tester.tapAt(const Offset(460, 600));
      await tester.pumpAndSettle();
      expect(results, <String?>[null]);
      expect(under.value, 1);
      expect(_part('panel'), findsNothing);
    });

    testWidgets('a tap on a value that cannot be picked does nothing', (WidgetTester tester) async {
      final List<String?> results = <String?>[];
      await pumpAura(
        tester,
        _Screen(results: results, options: _oneUnavailable),
        size: const Size(480, 640),
      );
      await _open(tester);
      await tester.tap(find.text('Nearest first'));
      await tester.pumpAndSettle();
      expect(results, isEmpty);
      expect(_part('panel'), findsOneWidget);
    });

    for (final (String name, LogicalKeyboardKey key) in <(String, LogicalKeyboardKey)>[
      ('Esc', LogicalKeyboardKey.escape),
      ('Tab', LogicalKeyboardKey.tab),
    ]) {
      testWidgets('$name completes with null', (WidgetTester tester) async {
        final List<String?> results = <String?>[];
        await pumpAura(tester, _Screen(results: results), size: const Size(480, 640));
        await _open(tester);
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
        expect(results, <String?>[null]);
        expect(_part('panel'), findsNothing);
      });
    }

    testWidgets('Back completes with null and leaves the page under it', (WidgetTester tester) async {
      final List<String?> results = <String?>[];
      final GlobalKey<NavigatorState> navigator = GlobalKey<NavigatorState>();
      await pumpAura(
        tester,
        _Screen(results: results, navigator: navigator),
        size: const Size(480, 640),
      );
      await _open(tester);
      await navigator.currentState!.maybePop();
      await tester.pumpAndSettle();
      expect(results, <String?>[null]);
      expect(_part('panel'), findsNothing);
      expect(find.byType(AuraSelectField<String>), findsOneWidget);
    });
  });

  group('in a sheet', () {
    testWidgets('drawn in place: opens under the box, picks, and opens above when low', (
      WidgetTester tester,
    ) async {
      final List<String?> results = <String?>[];
      await pumpAura(tester, _navigator((_) => _sheet(results)), size: const Size(480, 640));
      await _open(tester);
      expect(tester.takeException(), isNull);
      final Rect enclosure = tester.getRect(_part('enclosure'));
      final Rect panel = tester.getRect(_part('panel'));
      expect(panel.top - enclosure.bottom, 6);
      expect(panel.left, enclosure.left);
      expect(panel.width, enclosure.width);
      await tester.tap(find.text('Latest first'));
      await tester.pumpAndSettle();
      expect(results, <String?>['latest']);
      expect(_part('panel'), findsNothing);

      await pumpAura(tester, _navigator((_) => _sheet(results, low: true)), size: const Size(480, 640));
      await _open(tester);
      expect(tester.takeException(), isNull);
      expect(tester.getRect(find.byType(AuraField)).top - tester.getRect(_part('panel')).bottom, 6);
    });

    testWidgets('through showAuraSheet: opens, picks, and Esc closes the menu, not the sheet', (
      WidgetTester tester,
    ) async {
      final List<String?> results = <String?>[];
      await _showSheet(tester, results);
      await tester.pumpAndSettle();
      await _open(tester);
      expect(tester.takeException(), isNull);
      expect(tester.getRect(_part('panel')).top - tester.getRect(_part('enclosure')).bottom, 6);
      await tester.tap(find.text('Most hours'));
      await tester.pumpAndSettle();
      expect(results, <String?>['most']);

      await _open(tester);
      await tester.sendKeyEvent(LogicalKeyboardKey.escape);
      await tester.pumpAndSettle();
      expect(results, <String?>['most', null]);
      expect(_part('panel'), findsNothing);
      expect(find.byType(AuraSheet), findsOneWidget, reason: 'the sheet stays open');
      expect(_fieldFocus(tester).hasPrimaryFocus, isTrue);
    });

    testWidgets('through showAuraSheet, low in it: opens above, 6 over the label row', (
      WidgetTester tester,
    ) async {
      await _showSheet(tester, <String?>[], low: true);
      await tester.pumpAndSettle();
      await _open(tester);
      expect(tester.takeException(), isNull);
      final Rect field = tester.getRect(find.byType(AuraField));
      final Rect panel = tester.getRect(_part('panel'));
      expect(field.top - panel.bottom, 6);
      expect(panel.width, tester.getRect(_part('enclosure')).width);
    });

    testWidgets('opened while the sheet slides in: nothing throws, and it follows the box', (
      WidgetTester tester,
    ) async {
      final List<String?> results = <String?>[];
      await _showSheet(tester, results);
      // A third of the way into the sheet's entrance, still moving.
      await tester.pump(const Duration(milliseconds: 70));
      expect(tester.takeException(), isNull);
      await tester.tap(find.byType(AuraSelectField<String>));
      // The field is not drawn until the sheet's content fades in, and the panel waits for it;
      // from then on it moves with the field as the content rises.
      int drawn = 0;
      for (int frame = 0; frame < 30; frame++) {
        await tester.pump(const Duration(milliseconds: 16));
        expect(tester.takeException(), isNull, reason: 'frame $frame');
        expect(_part('panel'), findsOneWidget);
        if (_drawn(tester)) drawn++;
        _expectHung(tester);
      }
      expect(drawn, greaterThan(10));
      await tester.pumpAndSettle();
      expect(tester.takeException(), isNull);
      expect(tester.getRect(_part('panel')).top - tester.getRect(_part('enclosure')).bottom, 6);
      await tester.tap(find.text('Latest first'));
      await tester.pumpAndSettle();
      expect(results, <String?>['latest']);
    });

    testWidgets('opened at any frame of the sheet\'s entrance, nothing throws at any frame after', (
      WidgetTester tester,
    ) async {
      int opened = 0;
      for (int start = 1; start <= 13; start++) {
        await _showSheet(tester, <String?>[], low: start.isEven);
        await tester.pump(Duration(milliseconds: 16 * start));
        final Offset at = tester.getCenter(find.byType(AuraSelectField<String>));
        if (at.dy >= 640) continue;
        await tester.tapAt(at);
        for (int frame = 0; frame < 20; frame++) {
          await tester.pump(const Duration(milliseconds: 16));
          expect(tester.takeException(), isNull, reason: 'opened at $start, frame $frame');
          if (_part('panel').evaluate().isNotEmpty) _expectHung(tester);
        }
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
        if (_part('panel').evaluate().isNotEmpty) {
          opened++;
          _expectHung(tester);
        }
      }
      expect(opened, greaterThan(6));
    });
  });

  group('keys and focus', () {
    testWidgets('opens on the chosen value; Up and Down stop at the ends; Home and End', (
      WidgetTester tester,
    ) async {
      await pumpAura(
        tester,
        _Screen(results: <String?>[], value: 'latest'),
        size: const Size(480, 640),
      );
      _fieldFocus(tester).requestFocus();
      await tester.pump();
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pumpAndSettle();
      expect(_rowFocus(tester, 'Latest first').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      expect(_rowFocus(tester, 'Soonest first').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      expect(_rowFocus(tester, 'Soonest first').hasPrimaryFocus, isTrue, reason: 'stops at the top');
      await tester.sendKeyEvent(LogicalKeyboardKey.end);
      expect(_rowFocus(tester, 'Fewest hours').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      expect(_rowFocus(tester, 'Fewest hours').hasPrimaryFocus, isTrue, reason: 'stops at the bottom');
      await tester.sendKeyEvent(LogicalKeyboardKey.home);
      expect(_rowFocus(tester, 'Soonest first').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      expect(_rowFocus(tester, 'Latest first').hasPrimaryFocus, isTrue);
    });

    testWidgets('with nothing chosen it opens on the first value; a value that cannot be picked is skipped', (
      WidgetTester tester,
    ) async {
      await pumpAura(
        tester,
        _Screen(results: <String?>[], value: null, options: _oneUnavailable),
        size: const Size(480, 640),
      );
      await _open(tester);
      expect(_rowFocus(tester, 'Soonest first').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
      expect(_rowFocus(tester, 'Most hours').hasPrimaryFocus, isTrue);
      await tester.sendKeyEvent(LogicalKeyboardKey.arrowUp);
      expect(_rowFocus(tester, 'Latest first').hasPrimaryFocus, isTrue);
    });

    for (final (String name, LogicalKeyboardKey key) in <(String, LogicalKeyboardKey)>[
      ('Enter', LogicalKeyboardKey.enter),
      ('Space', LogicalKeyboardKey.space),
    ]) {
      testWidgets('$name picks, and focus goes back to the field', (WidgetTester tester) async {
        final List<String?> results = <String?>[];
        await pumpAura(tester, _Screen(results: results), size: const Size(480, 640));
        _fieldFocus(tester).requestFocus();
        await tester.pump();
        await tester.sendKeyEvent(LogicalKeyboardKey.enter);
        await tester.pumpAndSettle();
        await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
        await tester.sendKeyEvent(key);
        await tester.pumpAndSettle();
        expect(results, <String?>['latest']);
        expect(_fieldFocus(tester).hasPrimaryFocus, isTrue);
      });
    }

    testWidgets('focus goes back to the field after a tap outside, Esc or Tab', (WidgetTester tester) async {
      await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 640));
      for (final Future<void> Function() close in <Future<void> Function()>[
        () => tester.tapAt(const Offset(460, 600)),
        () => tester.sendKeyEvent(LogicalKeyboardKey.escape),
        () => tester.sendKeyEvent(LogicalKeyboardKey.tab),
      ]) {
        await _open(tester);
        expect(_fieldFocus(tester).hasPrimaryFocus, isFalse);
        await close();
        await tester.pumpAndSettle();
        expect(_fieldFocus(tester).hasPrimaryFocus, isTrue);
      }
    });
  });

  testWidgets('semantics: a list named by its label; each row one node, the chosen one selected', (
    WidgetTester tester,
  ) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    await pumpAura(
      tester,
      _Screen(results: <String?>[], options: _oneUnavailable),
      size: const Size(480, 640),
    );
    await _open(tester);
    final SemanticsNode chosen = tester.getSemantics(_row('Soonest first'));
    expect(
      chosen,
      isSemantics(
        label: 'Soonest first',
        isSelected: true,
        isEnabled: true,
        hasEnabledState: true,
        hasTapAction: true,
      ),
    );
    expect(chosen.getSemanticsData().role, SemanticsRole.listItem);
    expect(
      tester.getSemantics(_row('Latest first')),
      isSemantics(label: 'Latest first', isSelected: false, isEnabled: true, hasTapAction: true),
    );
    expect(
      tester.getSemantics(_row('Nearest first')),
      isSemantics(label: 'Nearest first', isEnabled: false, hasEnabledState: true, hasTapAction: false),
    );
    final SemanticsNode list = chosen.parent!;
    expect(list.getSemanticsData().role, SemanticsRole.list);
    expect(list.label, 'Sort by');
    int rows = 0;
    list.visitChildren((SemanticsNode node) {
      rows++;
      return true;
    });
    expect(rows, 4, reason: 'one node per row and nothing else');
    semantics.dispose();
  });

  double opacity(WidgetTester tester) => tester
      .widget<FadeTransition>(find.ancestor(of: _part('panel'), matching: find.byType(FadeTransition)).first)
      .opacity
      .value;

  testWidgets('motion: fades and grows in over 120 ms', (WidgetTester tester) async {
    await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 640));
    await tester.tap(find.byType(AuraSelectField<String>));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    expect(opacity(tester), inExclusiveRange(0, 1));
    final double grown = tester.getSize(_part('panel')).width;
    expect(tester.getRect(_part('panel')).width, lessThan(tester.getRect(_part('enclosure')).width));
    expect(grown, 320);
    await tester.pump(const Duration(milliseconds: 60));
    expect(opacity(tester), 1);
    expect(tester.getRect(_part('panel')).width, 320);
  });

  testWidgets('motion: under reduced motion it is there at once, and gone at once', (
    WidgetTester tester,
  ) async {
    await pumpAura(tester, _Screen(results: <String?>[]), size: const Size(480, 640), reduceMotion: true);
    await tester.tap(find.byType(AuraSelectField<String>));
    await tester.pump();
    expect(opacity(tester), 1);
    expect(tester.getRect(_part('panel')).width, 320);
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pump();
    expect(_part('panel'), findsNothing);
  });
}
