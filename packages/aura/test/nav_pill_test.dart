import 'package:aura/src/components/nav_pill/nav_pill_geometry.dart';
import 'package:aura/src/components/nav_pill/nav_pill_glass.dart';

import 'support/glass_shot.dart';

void _open(String _) {}
void _configure() {}

const List<AuraNavDestination> _five = <AuraNavDestination>[
  AuraNavDestination(key: 'home', icon: AuraIconName.home, label: 'Home'),
  AuraNavDestination(key: 'pay', icon: AuraIconName.pay, label: 'Pay'),
  AuraNavDestination(key: 'savings', icon: AuraIconName.retire, label: 'Savings'),
  AuraNavDestination(key: 'time', icon: AuraIconName.clock, label: 'Time'),
  AuraNavDestination(key: 'team', icon: AuraIconName.team, label: 'Team'),
];

/// A bar as the specimen shows it: a phone's width unless [width] says otherwise.
Widget _bar({
  int count = 5,
  String? active = 'home',
  bool satellite = true,
  Map<String, String> badges = const <String, String>{'pay': 'New payslip'},
  String? configBadge,
  AuraNavScrollEdgeEffect edge = AuraNavScrollEdgeEffect.soft,
  bool fluid = false,
  double width = 390,
}) => SizedBox(
  width: width,
  child: AuraNavPill(
    destinations: _five.sublist(0, count),
    active: active,
    onSelect: _open,
    onConfigTap: satellite ? _configure : null,
    configBadgeLabel: configBadge,
    badges: badges,
    scrollEdgeEffect: edge,
    fluid: fluid,
  ),
);

Widget _highContrast(Widget child) => Builder(
  builder: (BuildContext context) =>
      MediaQuery(data: MediaQuery.of(context).copyWith(highContrast: true), child: child),
);

/// Pumps [bar] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget bar, {
  TextDirection direction = TextDirection.ltr,
  double safeBottom = 0,
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    Builder(
      builder: (BuildContext context) => MediaQuery(
        data: MediaQuery.of(context).copyWith(padding: EdgeInsets.only(bottom: safeBottom)),
        child: AuraPartScope(registry: parts, child: bar),
      ),
    ),
    direction: direction,
    size: const Size(800, 400),
  );
  return parts;
}

void main() {
  goldens('nav_pill', () {
    // Rows: five with the settings circle and three without; one, and a solid edge; the two
    // opaque forms; pressed and focused; hugging its icons on a wide screen; nothing open.
    return sheet(<List<Widget>>[
      <Widget>[_bar(), _bar(count: 3, active: 'savings', satellite: false)],
      <Widget>[_bar(count: 1, satellite: false), _bar(edge: AuraNavScrollEdgeEffect.hard, active: 'team')],
      <Widget>[AuraReduceTransparency(enabled: true, child: _bar()), _highContrast(_bar())],
      <Widget>[AuraShownState(pressed: true, child: _bar()), AuraShownState(focused: true, child: _bar())],
      <Widget>[_bar(fluid: true, width: 640, configBadge: 'A new workspace to pin', active: 'team')],
      <Widget>[_bar(active: null, badges: const <String, String>{})],
    ]);
  }, size: const Size(852, 840));

  group('dimensions', () {
    testWidgets('390 wide, five and the settings circle: every stated size', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _bar());
      final Rect dock = parts['scroll-edge-backdrop'], capsule = parts['destination-capsule'];
      final Rect satellite = parts['config-satellite'], slot = parts['semantics-hit-overlay'];
      final Rect selector = parts['selection-indicator'], icon = parts['destination-icon'];

      expect(dock.size, const Size(390, 112), reason: 'the whole dock region, 24 of fade above 88');
      expect(capsule.height, 60);
      expect(capsule.width, closeTo(297, 1e-9), reason: '390 - 24 - 60 - 9');
      expect(satellite.size, const Size(60, 60));
      expect(satellite.left - dock.left, 12, reason: 'outer inset at the start');
      expect(dock.right - capsule.right, closeTo(12, 1e-9), reason: 'outer inset at the end');
      expect(capsule.left - satellite.right, 9, reason: 'satellite to capsule');
      expect(slot.size.height, 64);
      expect(slot.size.width, closeTo(59.4, 1e-9), reason: 'equal slots: 297 / 5');
      expect(dock.bottom - slot.bottom, 12, reason: 'the 64 row sits 12 above the bottom');
      expect(capsule.center.dy, slot.center.dy, reason: 'the capsule is centred in the row');
      expect(satellite.center.dy, capsule.center.dy);

      expect(selector.left - capsule.left, 4, reason: 'inner tab padding s1');
      expect(selector.top - capsule.top, 4);
      expect(selector.size.height, 52);
      expect(selector.size.width, closeTo(59.4 - 8, 1e-9));
      expect(icon.size, const Size.square(24));
      expect(icon.center.dx, closeTo(slot.center.dx, 1e-9), reason: 'the icon is centred in its slot');
      expect(icon.center.dy, capsule.center.dy);

      final Size satelliteGlyph = tester.getSize(
        find.byWidgetPredicate((Widget w) => w is AuraIcon && w.name == AuraIconName.grid),
      );
      expect(satelliteGlyph, const Size.square(22));
    });

    testWidgets('the badge dot is 6 and sits on the icon box\'s top-end corner', (WidgetTester tester) async {
      for (final TextDirection direction in TextDirection.values) {
        final AuraPartRegistry parts = await _pump(
          tester,
          // Every slot badged: the first icon and the first dot in paint order share a slot.
          _bar(badges: <String, String>{for (final AuraNavDestination d in _five) d.key: 'New'}),
          direction: direction,
        );
        final Rect dot = parts['badge-dot'], icon = parts['destination-icon'];
        expect(dot.size, const Size.square(6));
        expect(dot.top, icon.top - 3);
        final double end = direction == TextDirection.ltr ? icon.right : icon.left;
        expect(dot.center.dx, end, reason: 'top 3 and end 3 outside the corner, ${direction.name}');
      }
    });

    testWidgets('over a home indicator the region grows to 134 and the bar rises', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _bar(), safeBottom: 34);
      final Rect dock = parts['scroll-edge-backdrop'], slot = parts['semantics-hit-overlay'];
      expect(dock.height, 134, reason: '22 + 88 + 24');
      expect(dock.bottom - slot.bottom, 34, reason: 'barBottom 22 plus the 12 inset');
    });

    testWidgets('fluid at 768 hugs 350 and centres the whole group', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _bar(fluid: true, width: 768));
      final Rect capsule = parts['destination-capsule'], satellite = parts['config-satellite'];
      expect(capsule.width, 350);
      expect(parts['semantics-hit-overlay'].width, 70);
      final Rect dock = parts['scroll-edge-backdrop'];
      expect(satellite.left - dock.left, 174.5);
      expect(dock.right - capsule.right, 174.5);
    });

    testWidgets('slots contract to 44 before anything overflows', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(tester, _bar(width: 24 + 60 + 9 + 5 * 44.0));
      expect(parts['semantics-hit-overlay'].size, const Size(44, 64));
      expect(tester.takeException(), isNull);
    });

    testWidgets('right to left: the satellite at the right, the first workspace beside it', (
      WidgetTester tester,
    ) async {
      final AuraPartRegistry parts = await _pump(tester, _bar(), direction: TextDirection.rtl);
      final Rect dock = parts['scroll-edge-backdrop'], capsule = parts['destination-capsule'];
      final Rect satellite = parts['config-satellite'], selector = parts['selection-indicator'];
      expect(dock.right - satellite.right, 12);
      expect(satellite.left - capsule.right, 9);
      expect(capsule.right - selector.right, 4, reason: 'the open first workspace is at the right');
    });

    testWidgets('Increase Contrast and Reduce Transparency leave the layout as it is', (
      WidgetTester tester,
    ) async {
      Future<List<Rect>> rects(Widget bar) async {
        final AuraPartRegistry parts = await _pump(tester, bar);
        return <Rect>[
          for (final String id in <String>[
            'destination-capsule',
            'config-satellite',
            'selection-indicator',
            'semantics-hit-overlay',
          ])
            parts[id],
        ];
      }

      final List<Rect> glass = await rects(_bar());
      expect(await rects(_highContrast(_bar())), glass);
      expect(await rects(AuraReduceTransparency(enabled: true, child: _bar())), glass);
    });
  });

  group('geometry', () {
    test('390, five, a satellite, filling: the spec\'s worked example', () {
      final NavPillGeometry g = resolveNavPillGeometry(
        maxWidth: 390,
        destinationCount: 5,
        hasSatellite: true,
        fluid: false,
      );
      expect(g.inner, 366);
      expect(g.available, 297);
      expect(g.slotWidth, closeTo(59.4, 1e-9));
      expect(g.groupStart, 12);
      expect(g.satelliteLeft(rtl: false), 12);
      expect(g.capsuleLeft(rtl: false), 81);
      expect(g.capsuleLeft(rtl: true), 12);
      expect(g.satelliteLeft(rtl: true), 318);
    });

    test('fluid hugs count x 70 and centres; without a satellite too', () {
      final NavPillGeometry withSatellite = resolveNavPillGeometry(
        maxWidth: 768,
        destinationCount: 5,
        hasSatellite: true,
        fluid: true,
      );
      expect(withSatellite.destinationWidth, 350);
      expect(withSatellite.groupStart, 12 + (744 - 419) / 2);

      final NavPillGeometry three = resolveNavPillGeometry(
        maxWidth: 768,
        destinationCount: 3,
        hasSatellite: false,
        fluid: true,
      );
      expect(three.destinationWidth, 210);
      expect(three.slotWidth, 70);
      expect(three.groupStart, 12 + (744 - 210) / 2);
    });

    test('fluid narrower than natural fills what there is', () {
      final NavPillGeometry g = resolveNavPillGeometry(
        maxWidth: 320,
        destinationCount: 5,
        hasSatellite: false,
        fluid: true,
      );
      expect(g.destinationWidth, 296);
      expect(g.groupStart, 12);
    });

    test('one destination: natural is never below 60', () {
      final NavPillGeometry g = resolveNavPillGeometry(
        maxWidth: 390,
        destinationCount: 1,
        hasSatellite: false,
        fluid: true,
      );
      expect(g.destinationWidth, 70);
      expect(g.slotWidth, 70);
    });

    test('too narrow for 44 a slot, or no destinations, or six, is an error', () {
      expect(
        () => resolveNavPillGeometry(maxWidth: 312, destinationCount: 5, hasSatellite: true, fluid: false),
        throwsAssertionError,
      );
      expect(
        () => resolveNavPillGeometry(maxWidth: 390, destinationCount: 0, hasSatellite: false, fluid: false),
        throwsAssertionError,
      );
      expect(
        () => resolveNavPillGeometry(maxWidth: 600, destinationCount: 6, hasSatellite: false, fluid: false),
        throwsAssertionError,
      );
    });

    test('dock height: barBottom + 88 + 24', () {
      expect(navDockHeight(0), 112);
      expect(navDockHeight(12), 112);
      expect(navDockHeight(34), 134);
      expect(navBarBottom(34), 22);
    });

    test('the dragged selector follows the finger within the slots and snaps to the nearest', () {
      expect(navSlotAt(0, slotWidth: 60, count: 5), 0);
      expect(navSlotAt(119.9, slotWidth: 60, count: 5), 1);
      expect(navSlotAt(400, slotWidth: 60, count: 5), 4);
      expect(navSelectorAt(30, slotWidth: 60, count: 5), 0, reason: 'centred under the finger');
      expect(navSelectorAt(-50, slotWidth: 60, count: 5), 0);
      expect(navSelectorAt(105, slotWidth: 60, count: 5), 1.25);
      expect(navSelectorAt(1000, slotWidth: 60, count: 5), 4);
      expect(navSnap(1.25, count: 5), 1);
      expect(navSnap(1.5, count: 5), 2);
      expect(navSnap(7, count: 5), 4);
    });
  });

  // Glass moves on frames: many short pumps (support/glass_shot.dart).
  Future<void> frames(WidgetTester tester, int count) async {
    for (int i = 0; i < count; i++) {
      await tester.pump(const Duration(milliseconds: 16));
    }
  }

  group('glass', () {
    testWidgets('over a page it is liquid glass, in light and in dark', (WidgetTester tester) async {
      for (final Brightness brightness in Brightness.values) {
        await pumpGlass(tester, _bar(), brightness: brightness);
        await frames(tester, 30);
        expect(find.byType(AuraLensTrack), findsOneWidget, reason: brightness.name);
        expect(find.byType(AuraGlassPane), findsOneWidget, reason: 'the satellite, ${brightness.name}');
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('a tap on a destination calls back once with it; the fade lets taps through', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      final List<String> picked = <String>[];
      int page = 0;
      await pumpGlass(
        tester,
        Stack(
          children: <Widget>[
            Positioned.fill(
              child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => page++),
            ),
            Align(
              alignment: Alignment.bottomCenter,
              child: SizedBox(
                width: 390,
                child: AuraNavPill(destinations: _five, active: 'home', onSelect: picked.add),
              ),
            ),
          ],
        ),
      );
      await frames(tester, 10);
      await tester.tapAt(tester.getCenter(find.bySemanticsLabel('Time')));
      await frames(tester, 60);
      expect(picked, <String>['time']);
      expect(page, 0, reason: 'the bar takes its own taps');
      // 240 high, the 112 dock at its foot: 12 below the dock's top is the fade above the bar.
      await tester.tapAt(const Offset(240, 240 - 112 + 12));
      await frames(tester, 10);
      expect(page, 1, reason: 'the fade takes no pointer');
      expect(picked, <String>['time']);
      semantics.dispose();
    });

    testWidgets('with nothing declared behind it, glass draws the flat bar', (WidgetTester tester) async {
      await pumpAura(
        tester,
        AuraTheme(
          data: AuraThemeData.compose(material: AuraMaterial.glass),
          child: _bar(),
        ),
      );
      expect(find.byType(AuraLensTrack), findsNothing);
      expect(find.byType(AuraGlassPane), findsNothing);
      expect(find.byType(NavGlass), findsWidgets);
    });
  });
}
