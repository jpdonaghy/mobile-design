import 'package:flutter/services.dart';

import 'support/glass_shot.dart';

void _noop(String _) {}

Widget _control(
  List<AuraSegmentedControlSegment> segments,
  String value, {
  ValueChanged<String> onChange = _noop,
}) => SizedBox(
  width: 360,
  child: AuraSegmentedControl(segments: segments, value: value, onChange: onChange, semanticLabel: 'Views'),
);

const List<AuraSegmentedControlSegment> _two = <AuraSegmentedControlSegment>[
  AuraSegmentedControlSegment(id: 'planned', label: 'Planned'),
  AuraSegmentedControlSegment(id: 'clocked', label: 'Clocked'),
];
const List<AuraSegmentedControlSegment> _three = <AuraSegmentedControlSegment>[
  AuraSegmentedControlSegment(id: 'list', label: 'List'),
  AuraSegmentedControlSegment(id: 'board', label: 'Board'),
  AuraSegmentedControlSegment(id: 'map', label: 'Map'),
];

void main() {
  goldens('segmented_control', () {
    Widget held(Widget c, {bool hovered = false, bool pressed = false, bool focused = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, focused: focused, child: c);
    return sheet(<List<Widget>>[
      <Widget>[_control(_two, 'planned'), _control(_two, 'clocked')],
      <Widget>[_control(_three, 'list'), _control(_three, 'map')],
      <Widget>[
        held(_control(_three, 'board'), hovered: true),
        held(_control(_three, 'board'), pressed: true),
      ],
    ]);
  }, size: const Size(880, 360));

  testWidgets('dimensions: frame 48, track 44, thumb 38 and one share wide, inset 3', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _control(_three, 'board'));
    final Rect frame = parts.rectOf('frame')!, track = parts.rectOf('track')!, thumb = parts.rectOf('thumb')!;
    expect(frame.size, const Size(360, 48));
    expect(track.size, const Size(360, 44));
    expect(track.center, frame.center);
    expect(thumb.height, 38);
    expect(thumb.width, closeTo((360 - 6) / 3, 0.01));
    expect(thumb.top - track.top, 3);
    expect(thumb.left - track.left, closeTo(3 + (360 - 6) / 3, 0.01), reason: 'second of three');
  });

  testWidgets('track, thumb and focus ring stay pill-shaped across radius scales', (tester) async {
    for (final scale in AuraRadiusScale.values) {
      await pumpAura(tester, _control(_three, 'board'), radius: scale);
      final pill = BorderRadius.circular(tester.element(find.byType(AuraSegmentedControl)).aura.radii.pill);
      final boxes = tester.widgetList<DecoratedBox>(
        find.descendant(of: find.byType(AuraSegmentedControl), matching: find.byType(DecoratedBox)),
      );
      final corners = boxes
          .map((box) => box.decoration)
          .whereType<BoxDecoration>()
          .map((box) => box.borderRadius);
      expect(corners.where((radius) => radius == pill), hasLength(2));
      expect(tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).borderRadius, pill);
    }
  });

  testWidgets('each segment is 48 tall and a column wide', (tester) async {
    await pumpAuraParts(tester, _control(_two, 'planned'));
    final Size hit = tester.getSize(find.byType(AuraPressable).first);
    expect(hit, const Size((360 - 6) / 2, 48));
  });

  testWidgets('right to left: the first segment sits at the right and the thumb follows', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _control(_two, 'planned'),
      direction: TextDirection.rtl,
    );
    final Rect track = parts.rectOf('track')!, thumb = parts.rectOf('thumb')!;
    expect(track.right - thumb.right, 3);
    expect(tester.getCenter(find.text('Planned')).dx, greaterThan(tester.getCenter(find.text('Clocked')).dx));
  });

  testWidgets('a tap reports the segment id, also when it is already selected', (tester) async {
    final List<String> taps = <String>[];
    await pumpAuraParts(tester, _control(_three, 'list', onChange: taps.add));
    await tester.tap(find.text('Map'));
    await tester.tap(find.text('List'));
    expect(taps, <String>['map', 'list']);
  });

  testWidgets('the thumb slides over 220 ms, and jumps under reduced motion', (tester) async {
    Widget stateful(String v) => _control(_two, v);
    await pumpAura(tester, stateful('planned'));
    await pumpAura(tester, stateful('clocked'));
    await tester.pump(const Duration(milliseconds: 110));
    final double mid = tester.getTopLeft(find.byType(FractionallySizedBox)).dx;
    await tester.pumpAndSettle();
    final double end = tester.getTopLeft(find.byType(FractionallySizedBox)).dx;
    expect(mid, lessThan(end));
    await pumpAura(tester, stateful('planned'), reduceMotion: true);
    await pumpAura(tester, stateful('clocked'), reduceMotion: true);
    await tester.pump();
    expect(tester.getTopLeft(find.byType(FractionallySizedBox)).dx, end);
  });

  testWidgets('semantics: a group, and mutually exclusive buttons, one selected', (tester) async {
    final SemanticsHandle handle = tester.ensureSemantics();
    await pumpAuraParts(tester, _control(_three, 'board'));
    expect(
      tester.getSemantics(find.text('Board')),
      matchesSemantics(
        label: 'Board',
        isButton: true,
        isSelected: true,
        isInMutuallyExclusiveGroup: true,
        isEnabled: true,
        hasEnabledState: true,
        hasSelectedState: true,
        hasTapAction: true,
        isFocusable: false,
      ),
    );
    expect(find.bySemanticsLabel('Views'), findsOneWidget);
    handle.dispose();
  });

  testWidgets('keys: one Tab stop, arrows and Home/End choose, ring after a key', (tester) async {
    final List<String> got = <String>[];
    Widget app(String v, {Widget? after}) => tabPage(
      Column(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          _control(_three, v, onChange: got.add),
          ?after,
        ],
      ),
    );
    final Widget next = Focus(child: const SizedBox(width: 10, height: 10));
    await pumpAura(tester, app('board', after: next));
    bool ringed() => tester.widget<AuraFocusRing>(find.byType(AuraFocusRing)).visible;
    expect(ringed(), isFalse);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(ringed(), isTrue);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowLeft);
    await tester.sendKeyEvent(LogicalKeyboardKey.home);
    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    expect(got, <String>['map', 'list', 'list', 'map']);
    got.clear();
    await pumpAura(tester, app('map', after: next));
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    await tester.sendKeyEvent(LogicalKeyboardKey.end);
    expect(got, <String>['list'], reason: 'goes round; End on the selected segment calls nothing');
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    expect(ringed(), isFalse, reason: 'the next Tab leaves the control');
    got.clear();
    await pumpAura(tester, app('list', after: next), direction: TextDirection.rtl);
    await tester.sendKeyEvent(LogicalKeyboardKey.tab);
    await tester.pump();
    await tester.sendKeyEvent(LogicalKeyboardKey.arrowRight);
    expect(got, <String>['map'], reason: 'Right goes the way it points, toward the start in rtl');
  });

  testWidgets('bad input throws', (tester) async {
    Future<void> build(List<AuraSegmentedControlSegment> s, String v) async {
      await pumpAura(tester, _control(s, v));
    }

    await build(_two, 'nope');
    expect(tester.takeException(), isArgumentError);
    await build(_two.sublist(0, 1), 'planned');
    expect(tester.takeException(), isArgumentError);
    await build(const <AuraSegmentedControlSegment>[
      AuraSegmentedControlSegment(id: 'a', label: 'A'),
      AuraSegmentedControlSegment(id: 'a', label: 'B'),
    ], 'a');
    expect(tester.takeException(), isArgumentError);
  });

  testWidgets('at 200% text nothing overflows', (tester) async {
    await pumpAuraParts(tester, _control(_three, 'map'), textScale: 2);
    expect(tester.takeException(), isNull);
  });

  group('glass', () {
    for (final Brightness b in Brightness.values) {
      testWidgets('builds in ${b.name} and a tap on another segment calls onChange once', (tester) async {
        final List<String> got = <String>[];
        await pumpGlass(tester, _control(_three, 'list', onChange: got.add), brightness: b);
        expect(tester.takeException(), isNull);
        final lens = tester.widget<AuraLensTrack>(find.byType(AuraLensTrack));
        final pill = tester.element(find.byType(AuraLensTrack)).aura.radii.pill;
        expect(lens.trackRadius, pill);
        expect(lens.thumbRadius, pill);
        await tester.tapAt(tester.getCenter(find.byType(AuraLensTrack)) + const Offset(110, 0));
        for (int i = 0; i < 40; i++) {
          await tester.pump(const Duration(milliseconds: 16));
        }
        expect(got, <String>['map']);
      });
    }

    testWidgets('with transparency off it builds the flat form', (tester) async {
      await pumpGlass(tester, AuraReduceTransparency(enabled: true, child: _control(_three, 'list')));
      expect(find.byType(AuraLensTrack), findsNothing);
      expect(find.byType(AuraPressable), findsNWidgets(3));
    });
  });
}
