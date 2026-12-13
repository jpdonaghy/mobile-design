import 'dart:math' as math;

import 'package:aura/src/components/range_picker/range_picker_logic.dart';
import 'package:aura/src/components/range_picker/range_picker_rail.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';

import 'support/glass_shot.dart';

void _ignore(Object? _) {}

const List<String> _months = <String>[
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const List<String> _days = <String>[
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

String _whole(double v) => v.round().toString();
String _money(double v) => '\$${_whole(v)}';

List<AuraRangeStop> _budget() => <AuraRangeStop>[
  for (int b = 0; b <= 500; b += 50) AuraRangeStop(value: b.toDouble()),
];

/// The specimen's variants, in its order.
List<Widget> _variants({bool disabled = false}) => <Widget>[
  AuraRangePicker(
    label: 'Budget',
    hint: 'Per month',
    stops: _budget(),
    values: (100, 300),
    format: _money,
    disabled: disabled,
    onChanged: _ignore,
  ),
  AuraRangePicker.single(
    label: 'Distance',
    hint: 'From home',
    stops: const <AuraRangeStop>[
      AuraRangeStop(value: 1),
      AuraRangeStop(value: 2),
      AuraRangeStop(value: 5),
      AuraRangeStop(value: 10),
      AuraRangeStop(value: 25),
      AuraRangeStop(value: 50),
      AuraRangeStop(value: 100),
    ],
    value: 10,
    startLabel: 'Up to',
    format: (double v) => '${_whole(v)} km',
    disabled: disabled,
    onChanged: _ignore,
  ),
  AuraRangePicker(
    label: 'Period',
    stops: <AuraRangeStop>[for (int m = -6; m <= 5; m++) AuraRangeStop(value: m.toDouble())],
    values: (-3, 2),
    anchor: const AuraRangeAnchor(value: 0, label: 'Today'),
    format: (double v) => _months[v.round() + 6],
    startLabel: 'From',
    endLabel: 'To',
    disabled: disabled,
    onChanged: _ignore,
  ),
  AuraRangePicker(
    label: 'Delivery days',
    stops: <AuraRangeStop>[
      for (int d = 1; d <= 7; d++) AuraRangeStop(value: d.toDouble(), label: _days[d - 1].substring(0, 3)),
    ],
    values: (2, 5),
    showStopLabels: true,
    format: (double v) => _days[v.round() - 1],
    startLabel: 'First day',
    endLabel: 'Last day',
    disabled: disabled,
    onChanged: _ignore,
  ),
  AuraRangePicker(
    size: AuraRangePickerSize.lg,
    label: 'Guests',
    stops: <AuraRangeStop>[for (int g = 1; g <= 8; g++) AuraRangeStop(value: g.toDouble())],
    values: (2, 4),
    format: (double v) => v == 1 ? '1 guest' : '${_whole(v)} guests',
    tagFormat: _whole,
    startLabel: 'At least',
    endLabel: 'At most',
    disabled: disabled,
    onChanged: _ignore,
  ),
  AuraRangePicker(
    label: 'Opening hours',
    stops: <AuraRangeStop>[for (int h = 6; h <= 22; h++) AuraRangeStop(value: h.toDouble())],
    values: (9, 17),
    format: (double v) => '${_whole(v)}:00',
    showReadouts: false,
    disabled: disabled,
    onChanged: _ignore,
  ),
  AuraRangePicker(
    label: 'Amount',
    stops: <AuraRangeStop>[for (int a = 0; a <= 1000; a += 10) AuraRangeStop(value: a.toDouble())],
    values: (240, 600),
    format: _money,
    disabled: disabled,
    onChanged: _ignore,
  ),
];

/// Pumps [picker] at [width] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget picker, {
  double width = 320,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = sheetSize,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: width, child: picker),
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

Rect _stack(WidgetTester tester) => tester.getRect(find.byType(RangeRailLayout));

/// Holds a two-handle picker's values and records what it reports.
class _Holder extends StatefulWidget {
  const _Holder({required this.log, this.disabled = false});

  final List<String> log;
  final bool disabled;

  @override
  State<_Holder> createState() => _HolderState();
}

class _HolderState extends State<_Holder> {
  (double, double) _values = (100, 300);

  @override
  Widget build(BuildContext context) => AuraRangePicker(
    label: 'Budget',
    stops: _budget(),
    values: _values,
    format: _money,
    disabled: widget.disabled,
    onChangeStart: () => widget.log.add('start'),
    onChangeEnd: () => widget.log.add('end'),
    onChanged: ((double, double) v) {
      widget.log.add('${_whole(v.$1)}-${_whole(v.$2)}');
      setState(() => _values = v);
    },
  );
}

void main() {
  goldens('range-picker', () {
    Widget sized(Widget w) => SizedBox(width: 320, child: w);
    final List<Widget> rest = _variants(), off = _variants(disabled: true);
    // One row per variant: at rest, then disabled.
    return sheet(<List<Widget>>[
      for (int v = 0; v < rest.length; v++) <Widget>[sized(rest[v]), sized(off[v])],
    ]);
  }, size: const Size(720, 1320));

  group('sizes', () {
    // (size, T, dot, divider height, rail centre, stack without ruler, stack with ruler)
    const List<(AuraRangePickerSize, double, double, double, double, double, double)> table =
        <(AuraRangePickerSize, double, double, double, double, double, double)>[
          (AuraRangePickerSize.md, 20, 14, 12, 34, 56, 68),
          (AuraRangePickerSize.lg, 24, 18, 16, 36, 58, 72),
        ];
    for (final (
          AuraRangePickerSize size,
          double t,
          double dot,
          double dividerH,
          double centre,
          double plain,
          double ruled,
        )
        in table) {
      testWidgets('${size.name}: track, dot, hit box, dividers, tags, stack', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraRangePicker(
            size: size,
            label: 'Budget',
            stops: _budget(),
            values: (100, 300),
            format: _money,
            onChanged: _ignore,
          ),
        );
        final Rect stack = _stack(tester), track = parts['track-pill'], divider = parts['stop-divider'];
        expect(track.size, Size(320, t));
        expect(track.center.dy - stack.top, centre, reason: 'rail centre');
        expect(stack.height, plain, reason: 'stack height, no ruler');
        expect(parts['thumb-dot'].size, Size.square(dot));
        expect(parts['thumb-dot'].center, parts['hit-box'].center);
        expect(parts['hit-box'].size, const Size.square(44));
        expect(parts['hit-box'].center.dy, track.center.dy);
        expect(divider.size, Size(1, dividerH));
        expect(divider.top - track.top, closeTo(4 + 0.9, 1e-9), reason: 'drops by half the shadow reach');
        expect(track.top - parts['value-tag'].bottom, 4, reason: 'tag gap');
        expect(parts['value-tag'].height, 20);
        expect(parts['value-tag'].top - parts['label'].bottom, 8, reason: 'header gap');
        expect(parts['caption'].top - stack.bottom, 8, reason: 'readout gap');
        expect(parts['value'].top - parts['caption'].bottom, 2, reason: 'caption to value');
        expect(parts['value'].height, 24);

        // Stops are T/2 in from each end, evenly spaced; the selection runs T/2 past each thumb.
        final double rail = 320 - t;
        double x(int i) => track.left + t / 2 + i / 10 * rail;
        expect(parts['hit-box'].center.dx, closeTo(x(2), 1e-9));
        expect(parts['selection-pill'].left, closeTo(x(2) - t / 2, 1e-9));
        expect(parts['selection-pill'].right, closeTo(x(6) + t / 2, 1e-9));
        expect(parts['selection-pill'].height, t);
      });

      testWidgets('${size.name}: with a ruler and an anchor', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraRangePicker(
            size: size,
            stops: <AuraRangeStop>[for (int m = -6; m <= 6; m++) AuraRangeStop(value: m.toDouble())],
            values: (-2, 3),
            anchor: const AuraRangeAnchor(value: 0, label: 'Today'),
            onChanged: _ignore,
          ),
        );
        final Rect stack = _stack(tester), track = parts['track-pill'], label = parts['ruler-label'];
        expect(stack.height, ruled, reason: 'stack height, with ruler');
        expect(label.top - track.bottom, 4, reason: 'ruler gap');
        expect(label.center.dx, closeTo(track.center.dx, 0.5), reason: 'the anchor label sits on its stop');
        expect(parts['anchor-divider'].size, Size(2, dividerH));
        expect(parts['anchor-divider'].center.dx, closeTo(track.center.dx, 1e-9));
        expect(find.text('Today'), findsOneWidget);
        expect(parts.rectOf('label'), isNull, reason: 'no header without a label or hint');
      });
    }
  });

  group('logic', () {
    test('step guard keeps every stride-th stop and the last', () {
      expect(rangeKeptStops(11, 300, 20), List<int>.generate(11, (int i) => i));
      // 340 / 20 = 17 segments for 100: a stride of 6.
      final List<int> kept = rangeKeptStops(101, 340, 20);
      expect(kept.first, 0);
      expect(kept[1], 6);
      expect(kept.sublist(kept.length - 2), <int>[96, 100]);
      expect(kept.length, 18);
      expect(rangeKeptStops(5, 0, 20), <int>[0, 4]);
    });

    test('snapping: nearest by value, lower on a tie; pointer x by position', () {
      expect(rangeNearest(<double>[0, 10, 20], 14), 1);
      expect(rangeNearest(<double>[0, 10, 20], 15), 1);
      expect(rangeNearest(<double>[0, 10, 20], 99), 2);
      expect(rangeIndexAt(10, 11, 10, 300), 0);
      expect(rangeIndexAt(-50, 11, 10, 300), 0);
      expect(rangeIndexAt(10 + 44, 11, 10, 300), 1);
      expect(rangeIndexAt(10 + 46, 11, 10, 300), 2);
      expect(rangeIndexAt(999, 11, 10, 300), 10);
      expect(rangeStopX(5, 11, 10, 300), 160);
    });

    test('thumbs: nearer by index, low on a tie; they never cross', () {
      expect(rangePicksLow(3, 2, 6), isTrue);
      expect(rangePicksLow(4, 2, 6), isTrue, reason: 'a tie goes low');
      expect(rangePicksLow(5, 2, 6), isFalse);
      expect(rangeMoveLow(9, 6), 5);
      expect(rangeMoveLow(-2, 6), 0);
      expect(rangeMoveHigh(0, 2, 11), 3);
      expect(rangeMoveHigh(40, 2, 11), 10);
      expect(rangeOrdered(4, 4, 11), (4, 5));
      expect(rangeOrdered(10, 10, 11), (9, 10));
      expect(rangeOrdered(6, 2, 11), (2, 6));
    });

    test('tags: centred, kept in the width, pushed apart equally', () {
      final ({double? low, double high}) apart = rangeTagLefts(
        lowCentre: 100,
        lowWidth: 40,
        highCentre: 200,
        highWidth: 40,
        width: 320,
        gap: 8,
      );
      expect(apart, (low: 80.0, high: 180.0));
      // Centres 30 apart, 40 wide: 18 of overlap with the gap, 9 each way.
      final ({double? low, double high}) close = rangeTagLefts(
        lowCentre: 100,
        lowWidth: 40,
        highCentre: 130,
        highWidth: 40,
        width: 320,
        gap: 8,
      );
      expect(close, (low: 71.0, high: 119.0));
      // At the start edge the low tag stops and the high tag takes the rest.
      final ({double? low, double high}) edge = rangeTagLefts(
        lowCentre: 10,
        lowWidth: 40,
        highCentre: 40,
        highWidth: 40,
        width: 320,
        gap: 8,
      );
      expect(edge, (low: 0.0, high: 48.0));
      expect(
        rangeTagLefts(lowCentre: null, lowWidth: null, highCentre: 315, highWidth: 40, width: 320, gap: 8),
        (low: null, high: 280.0),
      );
    });

    test('default format: whole numbers without a point', () {
      expect(rangeDefaultFormat(3), '3');
      expect(rangeDefaultFormat(-6), '-6');
      expect(rangeDefaultFormat(2.5), '2.5');
    });
  });

  group('input', () {
    testWidgets('a drag takes the nearer thumb, snaps, never crosses, and ticks per stop', (
      WidgetTester tester,
    ) async {
      final List<MethodCall> haptics = <MethodCall>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
        MethodCall c,
      ) async {
        if (c.method == 'HapticFeedback.vibrate') haptics.add(c);
        return null;
      });
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null),
      );
      final List<String> log = <String>[];
      final AuraPartRegistry parts = await _pump(tester, _Holder(log: log));
      final Rect track = parts['track-pill'];
      Offset at(double i) => Offset(track.left + 10 + i * 30, track.center.dy);

      final TestGesture drag = await tester.startGesture(at(8));
      await tester.pump();
      expect(log, <String>['start', '100-400']);
      expect(haptics, hasLength(1));
      await drag.moveTo(at(8.2));
      await tester.pump();
      expect(log, hasLength(2), reason: 'the same stop reports nothing');
      expect(haptics, hasLength(1));
      await drag.moveTo(at(0));
      await tester.pump();
      expect(log.last, '100-150', reason: 'the high thumb stops one stop above the low');
      expect(haptics, hasLength(2));
      await drag.up();
      await tester.pump();
      expect(log.last, 'end');

      // A press nearer the low thumb moves it.
      await tester.tapAt(at(0));
      await tester.pump();
      expect(log.sublist(log.length - 3), <String>['start', '0-150', 'end']);
    });

    testWidgets('the dragged dot lifts', (WidgetTester tester) async {
      await _pump(tester, _Holder(log: <String>[]));
      double liftOf(int i) => tester.widgetList<AuraPaperSheet>(find.byType(AuraPaperSheet)).elementAt(i).k;
      // Track, selection, low dot, high dot.
      expect(liftOf(2), 1.0);
      final TestGesture drag = await tester.startGesture(
        tester.getCenter(find.bySemanticsLabel('Budget Min')),
      );
      await tester.pump();
      expect(liftOf(2), 1.4);
      expect(liftOf(3), 1.0);
      await drag.up();
      await tester.pump();
      expect(liftOf(2), 1.0);
    });

    testWidgets('disabled takes no input', (WidgetTester tester) async {
      final List<String> log = <String>[];
      final AuraPartRegistry parts = await _pump(tester, _Holder(log: log, disabled: true));
      await tester.tapAt(parts['track-pill'].centerRight - const Offset(10, 0));
      await tester.pump();
      expect(log, isEmpty);
    });

    testWidgets('right to left: the low end is on the right', (WidgetTester tester) async {
      final List<String> log = <String>[];
      final AuraPartRegistry parts = await _pump(tester, _Holder(log: log), direction: TextDirection.rtl);
      final Rect track = parts['track-pill'];
      expect(tester.getCenter(find.bySemanticsLabel('Budget Min')).dx, closeTo(track.right - 10 - 60, 1e-9));
      expect(tester.getCenter(find.bySemanticsLabel('Budget Max')).dx, closeTo(track.right - 10 - 180, 1e-9));
      expect(parts['selection-pill'].right, closeTo(track.right - 60 + 0, 1e-9));
      // A press at the left end is the top of the scale, nearer the high thumb.
      await tester.tapAt(Offset(track.left + 10, track.center.dy));
      await tester.pump();
      expect(log, <String>['start', '100-500', 'end']);
      expect(parts['caption'].right, closeTo(track.right, 1e-9), reason: 'the start readout is on the right');
    });
  });

  group('one handle', () {
    testWidgets('the selection runs from the start; one tag, one readout', (WidgetTester tester) async {
      double? reported;
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraRangePicker.single(
          label: 'Distance',
          stops: _budget(),
          value: 200,
          onChanged: (double v) => reported = v,
        ),
      );
      final Rect track = parts['track-pill'];
      expect(parts['selection-pill'].left, track.left);
      expect(parts['selection-pill'].right, closeTo(track.left + 10 + 4 * 30 + 10, 1e-9));
      expect(find.text('200'), findsNWidgets(2), reason: 'its tag and its readout');
      expect(find.text('Value'), findsOneWidget);
      expect(find.text('Max'), findsNothing);
      await tester.tapAt(Offset(track.left + 10, track.center.dy));
      expect(reported, 0);
    });
  });

  testWidgets('semantics: a slider per thumb, stepping one stop', (WidgetTester tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    final List<String> log = <String>[];
    await _pump(tester, _Holder(log: log));
    final Finder low = find.bySemanticsLabel('Budget Min');
    expect(
      tester.getSemantics(low),
      matchesSemantics(
        label: 'Budget Min',
        value: r'$100',
        increasedValue: r'$150',
        decreasedValue: r'$50',
        isSlider: true,
        hasEnabledState: true,
        isEnabled: true,
        isFocusable: true,
        hasFocusAction: true,
        hasIncreaseAction: true,
        hasDecreaseAction: true,
      ),
    );
    expect(tester.getSize(low), const Size.square(44));
    expect(find.bySemanticsLabel(r'$100'), findsOneWidget, reason: 'the tag is silent; the readout speaks');
    final SemanticsNode node = tester.getSemantics(low);
    node.owner!.performAction(node.id, SemanticsAction.increase);
    await tester.pump();
    expect(log, <String>['start', '150-300', 'end']);
    handle.dispose();
  });

  testWidgets('keys: each handle is a Tab stop, moved one stop at a time within its reach', (
    WidgetTester tester,
  ) async {
    final List<String> log = <String>[];
    final FocusNode after = FocusNode();
    addTearDown(after.dispose);
    // A new page each time, with a stop after the picker.
    Widget page({bool disabled = false}) => tabPage(
      key: UniqueKey(),
      Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          SizedBox(width: 320, child: _Holder(log: log, disabled: disabled)),
          Focus(focusNode: after, child: const SizedBox.square(dimension: 10)),
        ],
      ),
    );
    List<bool> rings() => <bool>[
      for (final AuraFocusRing ring in tester.widgetList<AuraFocusRing>(find.byType(AuraFocusRing))) ring.visible,
    ];
    // Each key's changes, then the log cleared.
    Future<List<String>> press(LogicalKeyboardKey key) async {
      log.clear();
      await tester.sendKeyEvent(key);
      await tester.pump();
      return List<String>.of(log);
    }

    final AuraPartRegistry parts = await pumpAuraParts(tester, page());
    await tester.pump();
    final Rect dot = parts['thumb-dot'], tag = parts['value-tag'];
    expect(await press(LogicalKeyboardKey.tab), isEmpty);
    expect(rings(), <bool>[true, false], reason: 'the low handle first, ringed after a key');
    expect(
      tester.getRect(find.byType(AuraFocusRing).first),
      Rect.fromCircle(center: dot.center, radius: parts['selection-pill'].height / 2),
      reason: "round the selection's round end, which the dot sits in, not round the hit box",
    );
    expect(<Rect>[parts['thumb-dot'], parts['value-tag']], <Rect>[dot, tag], reason: 'focus moves nothing');

    // The low handle, from 100 of 100-300.
    expect(await press(LogicalKeyboardKey.arrowRight), <String>['start', '150-300', 'end']);
    expect(await press(LogicalKeyboardKey.arrowLeft), <String>['start', '100-300', 'end']);
    expect(await press(LogicalKeyboardKey.home), <String>['start', '0-300', 'end']);
    expect(await press(LogicalKeyboardKey.arrowLeft), isEmpty, reason: 'at an end a key calls nothing');
    expect(await press(LogicalKeyboardKey.end), <String>['start', '250-300', 'end'], reason: 'one below the high');
    expect(await press(LogicalKeyboardKey.arrowUp), isEmpty);

    // The high handle.
    await press(LogicalKeyboardKey.tab);
    expect(rings(), <bool>[false, true]);
    expect(await press(LogicalKeyboardKey.end), <String>['start', '250-500', 'end']);
    expect(await press(LogicalKeyboardKey.arrowRight), isEmpty);
    expect(await press(LogicalKeyboardKey.home), <String>['start', '250-300', 'end'], reason: 'one above the low');
    expect(await press(LogicalKeyboardKey.arrowDown), isEmpty);
    await press(LogicalKeyboardKey.tab);
    expect([rings(), after.hasFocus], [<bool>[false, false], true], reason: 'Tab leaves the picker');

    // Right to left: the low handle, on the right, comes first, and Left is up.
    await pumpAuraParts(tester, page(), direction: TextDirection.rtl);
    await tester.pump();
    await press(LogicalKeyboardKey.tab);
    expect(rings(), <bool>[true, false]);
    expect(await press(LogicalKeyboardKey.arrowLeft), <String>['start', '150-300', 'end']);
    expect(await press(LogicalKeyboardKey.arrowRight), <String>['start', '100-300', 'end']);

    // Disabled, Tab passes it by and the keys do nothing.
    await pumpAuraParts(tester, page(disabled: true));
    await tester.pump();
    expect(await press(LogicalKeyboardKey.tab), isEmpty);
    expect([rings(), after.hasFocus], [<bool>[false, false], true]);

    // In glass the handle is the field's lens: a key moves it to the stop. Shut, the lens is no
    // larger than the selection's round end, so the ring stays there (20, the track's height);
    // it follows the lens as it opens on the way.
    await pumpGlass(tester, page());
    await tester.pump();
    await press(LogicalKeyboardKey.tab);
    final Finder ring = find.byType(AuraFocusRing).first;
    expect(tester.getSize(ring), const Size.square(20));
    expect(await press(LogicalKeyboardKey.arrowRight), <String>['start', '150-300', 'end']);
    double widest = 0;
    for (int f = 0; f < 60; f++) {
      await tester.pump(const Duration(milliseconds: 16));
      widest = math.max(widest, tester.getSize(ring).width);
    }
    expect(widest, greaterThan(20), reason: 'the ring follows the lens open');
    final Rect rail = tester.getRect(find.byType(RangeRailLayout));
    expect(tester.getCenter(ring).dx, closeTo(rail.left + 10 + 3 * 30, 0.5));
    expect(tester.getSize(ring), within(distance: 0.01, from: const Size.square(20)), reason: 'closed again');
  });

  testWidgets('at 200% text the stack grows and nothing overlaps', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      AuraRangePicker(
        label: 'Budget',
        hint: 'Per month',
        stops: _budget(),
        values: (200, 250),
        format: _money,
        onChanged: _ignore,
      ),
      textScale: 2,
      size: const Size(640, 640),
    );
    final Rect stack = _stack(tester), track = parts['track-pill'];
    expect(track.center.dy - stack.top, 40 + 4 + 10, reason: 'the tags are 40 tall');
    final Rect lowTag = parts['value-tag'], highTag = tester.getRect(find.text(r'$250').first);
    expect(highTag.left - lowTag.right, greaterThanOrEqualTo(8 - 1e-9), reason: 'tags pushed apart');
    expect(lowTag.bottom, lessThanOrEqualTo(track.top - 4 + 1e-9));
    expect(parts['caption'].top, greaterThanOrEqualTo(stack.bottom));
    expect(tester.takeException(), isNull);
  });

  group('glass', () {
    testWidgets('builds in light and dark, exactly the size of the flat picker', (WidgetTester tester) async {
      Widget picker() => SizedBox(
        width: 320,
        child: AuraRangePicker(
          label: 'Period',
          stops: <AuraRangeStop>[for (int m = -6; m <= 5; m++) AuraRangeStop(value: m.toDouble())],
          values: (-3, 2),
          anchor: const AuraRangeAnchor(value: 0, label: 'Today'),
          format: (double v) => _months[v.round() + 6],
          onChanged: _ignore,
        ),
      );
      Rect within(Rect r) => r.shift(-tester.getTopLeft(find.byType(AuraRangePicker)));
      await pumpAura(tester, picker());
      final Size flat = tester.getSize(find.byType(AuraRangePicker));
      final Rect track = within(tester.getRect(find.byType(AuraPaperSheet).first));
      for (final Brightness brightness in Brightness.values) {
        await pumpGlass(tester, picker(), brightness: brightness);
        expect(tester.takeException(), isNull);
        expect(tester.getSize(find.byType(AuraRangePicker)), flat);
        expect(within(tester.getRect(find.byType(AuraLensField))), track, reason: 'the field is the track');
      }
    });

    testWidgets('a drag reports what the flat picker reports, at the same moments', (
      WidgetTester tester,
    ) async {
      final List<String> log = <String>[];
      tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
        MethodCall c,
      ) async {
        if (c.method == 'HapticFeedback.vibrate') log.add('tick');
        return null;
      });
      addTearDown(
        () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null),
      );
      Future<List<String>> drag({required bool glass}) async {
        log.clear();
        final Widget holder = SizedBox(width: 320, child: _Holder(log: log));
        if (glass) {
          await pumpGlass(tester, holder);
          expect(find.byType(AuraLensField), findsOneWidget);
        } else {
          await pumpAura(tester, holder);
        }
        final Rect rail = tester.getRect(find.byType(RangeRailLayout));
        final double y = tester.getCenter(find.bySemanticsLabel('Budget Max')).dy;
        Offset at(double i) => Offset(rail.left + 10 + i * 30, y);
        final TestGesture gesture = await tester.startGesture(at(6));
        for (final double i in <double>[6.3, 6.6, 7.4, 8.6, 1, 9.49]) {
          await gesture.moveTo(at(i));
          for (int f = 0; f < 6; f++) {
            await tester.pump(const Duration(milliseconds: 16));
          }
          log.add('|');
        }
        await gesture.up();
        for (int f = 0; f < 60; f++) {
          await tester.pump(const Duration(milliseconds: 16));
        }
        return List<String>.of(log);
      }

      final List<String> flat = await drag(glass: false);
      expect(flat, <String>[
        'start',
        '|',
        'tick',
        '100-350',
        '|',
        '|',
        'tick',
        '100-450',
        '|',
        'tick',
        '100-150',
        '|',
        'tick',
        '100-450',
        '|',
        'end',
      ]);
      expect(await drag(glass: true), flat);
    });

    testWidgets('disabled, or with motion reduced, it is the flat picker', (WidgetTester tester) async {
      await pumpGlass(tester, SizedBox(width: 320, child: _Holder(log: <String>[], disabled: true)));
      expect(find.byType(AuraLensField), findsNothing);
      expect(find.byType(AuraPaperSheet), findsNWidgets(4), reason: 'track, selection and two dots');
      await pumpGlass(tester, SizedBox(width: 320, child: _Holder(log: <String>[])), reduceMotion: true);
      expect(find.byType(AuraLensField), findsNothing);
      expect(find.byType(AuraPaperSheet), findsNWidgets(4));
    });
  });

  testWidgets('a short rail thins its stops', (WidgetTester tester) async {
    await _pump(
      tester,
      AuraRangePicker(
        stops: <AuraRangeStop>[for (int a = 0; a <= 1000; a += 10) AuraRangeStop(value: a.toDouble())],
        values: (240, 600),
        onChanged: _ignore,
      ),
      width: 360,
    );
    // 340 of rail fits 17 steps of 20: stops 0, 60, ... 960 and 1000; 240 is kept, 600 too.
    expect(find.text('240'), findsNWidgets(2));
    expect(find.text('600'), findsNWidgets(2));
    final Iterable<RangeRailSlot> dividers = tester
        .widgetList<RangeRailSlot>(find.byType(RangeRailSlot))
        .where((RangeRailSlot s) => s.piece == RangeRailPiece.divider);
    expect(dividers, hasLength(18));
  });
}
