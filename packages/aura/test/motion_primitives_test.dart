import 'package:aura/src/components/motion_primitives/stagger_timing.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';

import 'support/aura_tester.dart';

const AuraMotion _motion = AuraMotion();

Duration _ms(int ms) => Duration(milliseconds: ms);

/// The test clock's step while a filmstrip rolls: every phase below is a multiple of it, so each
/// stage of a motion starts on a frame.
const Duration _tick = Duration(milliseconds: 10);

// ---------------------------------------------------------------------------------------------
// The golden: each primitive as a strip of frames, every frame the same motion caught later.

const double _cell = 150;

/// The frames of each strip, in ms since the change began.
const List<int> _staggerFrames = <int>[0, 80, 160, 240, 320, 440];
const List<int> _swapFrames = <int>[0, 80, 120, 160, 200, 240, 320];
const List<int> _stepFrames = <int>[0, 60, 120, 280, 440, 560, 740];
const List<int> _routeFrames = <int>[0, 60, 120, 180, 240];

/// A frame of a strip: [child] in a box of the strip's height, its time under it.
Widget _frame(int ms, double height, Widget child) => Column(
  mainAxisSize: MainAxisSize.min,
  crossAxisAlignment: CrossAxisAlignment.start,
  spacing: 8,
  children: <Widget>[
    SizedBox(
      width: _cell,
      height: height,
      child: Align(alignment: AlignmentDirectional.topStart, child: child),
    ),
    Builder(
      builder: (BuildContext context) =>
          Text('$ms ms', style: context.aura.typography.metadata(color: context.aura.colors.ink.tertiary)),
    ),
  ],
);

class _Tile extends StatelessWidget {
  const _Tile(this.label);

  final String label;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return DecoratedBox(
      decoration: BoxDecoration(
        color: aura.card.background,
        border: aura.card.border,
        borderRadius: BorderRadius.circular(aura.radii.sm),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
        child: Text(label, style: aura.typography.bodySmall(color: aura.colors.ink.primary)),
      ),
    );
  }
}

const List<String> _chores = <String>['Plants', 'Dentist', 'Electric bill', 'Dry cleaning'];

/// Four items assembling, from the moment [go] turns on.
Widget _staggerCell(ValueListenable<bool> go) => ValueListenableBuilder<bool>(
  valueListenable: go,
  builder: (BuildContext context, bool on, Widget? _) => !on
      ? const SizedBox.shrink()
      : AuraStaggerScope(
          itemCount: _chores.length,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 6,
            children: <Widget>[
              for (int i = 0; i < _chores.length; i++) AuraStaggerItem(index: i, child: _Tile(_chores[i])),
            ],
          ),
        ),
);

class _Month extends StatelessWidget {
  const _Month({super.key, required this.month, required this.figure});

  final String month, figure;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Text(month, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
        Text(figure, style: aura.typography.figure(color: aura.colors.ink.primary)),
      ],
    );
  }
}

/// June swapping for July, a step forward.
Widget _swapCell(ValueListenable<bool> go) => SizedBox(
  width: _cell,
  child: ValueListenableBuilder<bool>(
    valueListenable: go,
    builder: (BuildContext context, bool on, Widget? _) => AuraSwap(
      sortValue: on ? 6 : 5,
      child: _Month(key: ValueKey<bool>(on), month: on ? 'July' : 'June', figure: on ? '9,804' : '9,318'),
    ),
  ),
);

/// A card stepping from a choice of three days to a short confirmation.
class _StepCell extends StatefulWidget {
  const _StepCell(this.go);

  final ValueListenable<bool> go;

  @override
  State<_StepCell> createState() => _StepCellState();
}

class _StepCellState extends State<_StepCell> with SingleTickerProviderStateMixin {
  late final AuraStepTransitionController _steps = AuraStepTransitionController(vsync: this);
  bool _done = false;

  @override
  void initState() {
    super.initState();
    widget.go.addListener(_onGo);
  }

  void _onGo() {
    if (widget.go.value) _steps.transition(context, () => setState(() => _done = true));
  }

  @override
  void dispose() {
    widget.go.removeListener(_onGo);
    _steps.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final TextStyle line = aura.typography.bodySmall(color: aura.colors.ink.secondary);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: aura.card.background,
        border: aura.card.border,
        borderRadius: BorderRadius.circular(aura.radii.md),
      ),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: AuraStepTransition(
          controller: _steps,
          child: Column(
            key: ValueKey<bool>(_done),
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            spacing: 4,
            children: <Widget>[
              Text(
                _done ? 'All set' : 'Pick a day',
                style: aura.typography.label(color: aura.colors.ink.primary),
              ),
              if (_done)
                Text('Arrives Tuesday', style: line)
              else
                for (final String day in <String>['Monday', 'Tuesday', 'Wednesday']) Text(day, style: line),
            ],
          ),
        ),
      ),
    );
  }
}

/// A small list page, and over it a full page pushed once [go] turns on.
class _RouteCell extends StatefulWidget {
  const _RouteCell(this.go);

  final ValueListenable<bool> go;

  @override
  State<_RouteCell> createState() => _RouteCellState();
}

class _RouteCellState extends State<_RouteCell> {
  final GlobalKey<NavigatorState> _navigator = GlobalKey<NavigatorState>();

  @override
  void initState() {
    super.initState();
    widget.go.addListener(_onGo);
  }

  void _onGo() {
    if (widget.go.value) {
      _navigator.currentState!.push(
        AuraRoute<void>(
          title: 'Privacy',
          builder: (BuildContext context) => Padding(
            padding: const EdgeInsets.all(12),
            child: Text('Location  Off', style: context.aura.typography.bodySmall()),
          ),
        ),
      );
    }
  }

  @override
  void dispose() {
    widget.go.removeListener(_onGo);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    width: _cell,
    height: 130,
    child: ClipRect(
      child: Navigator(
        key: _navigator,
        onGenerateInitialRoutes: (NavigatorState navigator, String name) => <Route<void>>[
          PageRouteBuilder<void>(
            pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) {
              final aura = context.aura;
              return ColoredBox(
                color: aura.colors.surfaces.surface2,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    spacing: 4,
                    children: <Widget>[
                      Text('Settings', style: aura.typography.title(color: aura.colors.ink.primary)),
                      for (final String row in <String>['Notifications', 'Privacy', 'Language'])
                        Text(row, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
                    ],
                  ),
                ),
              );
            },
          ),
        ],
      ),
    ),
  );
}

/// Every strip's cells, each with the switch that starts it and how long before the capture.
({Widget sheet, List<(ValueNotifier<bool>, int)> cues}) _filmstrips() {
  final List<(ValueNotifier<bool>, int)> cues = <(ValueNotifier<bool>, int)>[];
  ValueNotifier<bool> cue(int ms) {
    final ValueNotifier<bool> go = ValueNotifier<bool>(false);
    cues.add((go, ms));
    return go;
  }

  final Widget sheet = Padding(
    padding: const EdgeInsets.all(24),
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      spacing: 24,
      children: <Widget>[
        for (final List<Widget> strip in <List<Widget>>[
          <Widget>[for (final int ms in _staggerFrames) _frame(ms, 146, _staggerCell(cue(ms)))],
          <Widget>[for (final int ms in _swapFrames) _frame(ms, 56, _swapCell(cue(ms)))],
          <Widget>[for (final int ms in _stepFrames) _frame(ms, 124, _StepCell(cue(ms)))],
          <Widget>[for (final int ms in _routeFrames) _frame(ms, 130, _RouteCell(cue(ms)))],
        ])
          Row(mainAxisSize: MainAxisSize.min, spacing: 24, children: strip),
      ],
    ),
  );
  return (sheet: sheet, cues: cues);
}

/// Rolls the test clock in [_tick] steps, turning each cue on so that at the end it is the age
/// its frame shows. Two frames follow each cue, so what it starts takes its first tick at once.
Future<void> _roll(WidgetTester tester, List<(ValueNotifier<bool>, int)> cues) async {
  final int end = cues.map(((ValueNotifier<bool>, int) c) => c.$2).reduce((int a, int b) => a > b ? a : b);
  int now = 0;
  final List<(ValueNotifier<bool>, int)> order = <(ValueNotifier<bool>, int)>[...cues]
    ..sort(((ValueNotifier<bool>, int) a, (ValueNotifier<bool>, int) b) => b.$2.compareTo(a.$2));
  for (final (ValueNotifier<bool> go, int age) in order) {
    final int at = end - age;
    while (now < at) {
      await tester.pump(_tick);
      now += _tick.inMilliseconds;
    }
    go.value = true;
    await tester.pump();
    await tester.pump();
  }
}

// ---------------------------------------------------------------------------------------------
// Helpers for the checks.

/// The opacity the nearest fade above [finder] draws with.
double _opacity(WidgetTester tester, Finder finder) {
  final Widget fade = tester.widget(
    find
        .ancestor(
          of: finder,
          matching: find.byWidgetPredicate((Widget w) => w is Opacity || w is FadeTransition),
        )
        .first,
  );
  return fade is Opacity ? fade.opacity : (fade as FadeTransition).opacity.value;
}

/// Records each haptic the platform is asked for.
List<Object?> _haptics(WidgetTester tester) {
  final List<Object?> calls = <Object?>[];
  tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, (
    MethodCall call,
  ) async {
    if (call.method == 'HapticFeedback.vibrate') calls.add(call.arguments);
    return null;
  });
  addTearDown(
    () => tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(SystemChannels.platform, null),
  );
  return calls;
}

/// A navigator in a 360 x 400 box: a plain page, and on it (when [open]) a route titled
/// "Notifications" whose body reads "Reminders".
Future<GlobalKey<NavigatorState>> _pumpRoute(
  WidgetTester tester, {
  AuraPartRegistry? parts,
  bool open = true,
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
  double textScale = 1,
  bool reduceMotion = false,
}) async {
  final GlobalKey<NavigatorState> navigator = GlobalKey<NavigatorState>();
  await pumpAura(
    tester,
    AuraPartScope(
      registry: parts,
      child: SizedBox(
        width: 360,
        height: 400,
        child: Navigator(
          key: navigator,
          onGenerateInitialRoutes: (NavigatorState n, String name) => <Route<void>>[
            PageRouteBuilder<void>(pageBuilder: (_, _, _) => const Center(child: Text('Home'))),
            if (open) _notifications(),
          ],
        ),
      ),
    ),
    density: density,
    direction: direction,
    textScale: textScale,
    reduceMotion: reduceMotion,
  );
  return navigator;
}

AuraRoute<void> _notifications() =>
    AuraRoute<void>(title: 'Notifications', builder: (BuildContext context) => const Text('Reminders'));

void main() {
  // -------------------------------------------------------------------------------------------
  // Golden

  for (final Brightness brightness in Brightness.values) {
    testWidgets('motion_primitives golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        final ({Widget sheet, List<(ValueNotifier<bool>, int)> cues}) film = _filmstrips();
        await pumpAura(tester, film.sheet, brightness: brightness, size: const Size(1280, 760));
        await _roll(tester, film.cues);
        await expectGolden('motion_primitives', brightness);
      });
      // Let every motion finish before the tree goes.
      await tester.pumpAndSettle();
    });
  }

  // -------------------------------------------------------------------------------------------
  // AuraSwap

  group('swap', () {
    Widget swap(double? sortValue, String text) => SizedBox(
      width: 200,
      child: AuraSwap(
        sortValue: sortValue,
        child: Text(text, key: ValueKey<String>(text)),
      ),
    );

    testWidgets('fades through: out in the first 160 ms, in during the last, never both', (
      WidgetTester tester,
    ) async {
      await pumpAura(tester, swap(1, 'June'));
      final double restX = tester.getTopLeft(find.text('June')).dx;
      await pumpAura(tester, swap(2, 'July'));
      await tester.pump(_ms(80));
      final double out = _opacity(tester, find.text('June'));
      expect(out, inExclusiveRange(0, 1));
      expect(_opacity(tester, find.text('July')), 0);
      // Leaving, it slides toward the side the new one comes from.
      expect(tester.getTopLeft(find.text('June')).dx, greaterThan(restX));

      await tester.pump(_ms(80));
      expect(_opacity(tester, find.text('June')), 0, reason: 'the handoff');
      expect(_opacity(tester, find.text('July')), 0, reason: 'the handoff');

      await tester.pump(_ms(80));
      expect(_opacity(tester, find.text('June')), 0);
      final double shown = _opacity(tester, find.text('July'));
      expect(shown, inExclusiveRange(0, 1));
      // 2% of its width, from the right, eased by the platform ease-out.
      final double width = tester.getSize(find.text('July')).width;
      final double eased = const Cubic(0, 0, 0.58, 1).transform(0.5);
      final double restJuly = (200 - width) / 2 + tester.getTopLeft(find.byType(AuraSwap)).dx;
      expect(tester.getTopLeft(find.text('July')).dx - restJuly, closeTo(0.02 * width * (1 - eased), 0.01));

      await tester.pump(_ms(80));
      await tester.pump(_ms(1)); // The clock is done on the frame after its last.
      expect(find.text('June'), findsNothing);
      expect(_opacity(tester, find.text('July')), 1);
      expect(tester.getTopLeft(find.text('July')).dx, closeTo(restJuly, 0.01));
    });

    testWidgets('a lower value comes from the left; null keeps the last direction', (
      WidgetTester tester,
    ) async {
      double offsetMidway(String text) {
        final double width = tester.getSize(find.text(text)).width;
        final double rest = (200 - width) / 2 + tester.getTopLeft(find.byType(AuraSwap)).dx;
        return tester.getTopLeft(find.text(text)).dx - rest;
      }

      await pumpAura(tester, swap(5, 'June'));
      await pumpAura(tester, swap(4, 'May'));
      await tester.pump(_ms(240));
      expect(offsetMidway('May'), lessThan(0));
      await tester.pumpAndSettle();

      // Loading: nothing to order, so the direction stays.
      await pumpAura(tester, swap(null, 'Loading'));
      await tester.pump(_ms(240));
      expect(offsetMidway('Loading'), lessThan(0));
      await tester.pumpAndSettle();

      await pumpAura(tester, swap(9, 'October'));
      await tester.pump(_ms(240));
      expect(offsetMidway('October'), lessThan(0), reason: 'null to a value orders nothing');
      await tester.pumpAndSettle();

      // The same key over a new value is a new body, and comes from the right.
      await pumpAura(tester, swap(10, 'October'));
      await tester.pump(_ms(240));
      expect(find.text('October'), findsNWidgets(2));
      await tester.pumpAndSettle();
      expect(find.text('October'), findsOneWidget);
    });

    testWidgets('the direction is the same in right to left', (WidgetTester tester) async {
      await pumpAura(tester, swap(1, 'June'), direction: TextDirection.rtl);
      await pumpAura(tester, swap(2, 'July'), direction: TextDirection.rtl);
      await tester.pump(_ms(240));
      final double width = tester.getSize(find.text('July')).width;
      final double rest = (200 - width) / 2 + tester.getTopLeft(find.byType(AuraSwap)).dx;
      expect(tester.getTopLeft(find.text('July')).dx, greaterThan(rest));
    });

    testWidgets('reduced motion swaps at once', (WidgetTester tester) async {
      await pumpAura(tester, swap(1, 'June'), reduceMotion: true);
      await pumpAura(tester, swap(2, 'July'), reduceMotion: true);
      await tester.pump();
      expect(find.text('June'), findsNothing);
      expect(_opacity(tester, find.text('July')), 1);
    });

    testWidgets('a taller body leaving and a shorter one arriving share the top edge', (
      WidgetTester tester,
    ) async {
      Widget body(String key, double height) =>
          SizedBox(key: ValueKey<String>(key), width: 100, height: height);
      await pumpAura(tester, AuraSwap(sortValue: 1, child: body('tall', 120)));
      await pumpAura(tester, AuraSwap(sortValue: 2, child: body('short', 40)));
      await tester.pump(_ms(200));
      final double tall = tester.getTopLeft(find.byKey(const ValueKey<String>('tall'))).dy;
      final double short = tester.getTopLeft(find.byKey(const ValueKey<String>('short'))).dy;
      expect(short, tall);
    });
  });

  // -------------------------------------------------------------------------------------------
  // AuraStagger

  group('stagger timing', () {
    (int, int) slice(StaggerPlan plan, int i) =>
        (plan.startOf(i).inMilliseconds, (plan.startOf(i) + plan.window).inMilliseconds);

    test('after arrival: one durSlow window per item, a stagger apart', () {
      final StaggerPlan plan = StaggerPlan.resolve(
        timing: AuraStaggerTiming.afterArrival,
        itemCount: 5,
        motion: _motion,
      );
      expect(plan.total, _ms(480));
      expect(slice(plan, 0), (0, 320));
      expect(slice(plan, 4), (160, 480));
      expect(plan.sliceOf(4).$1, closeTo(1 / 3, 1e-9));
      expect(plan.sliceOf(4).$2, 1.0);
      // A full-screen route's content passes its own step.
      final StaggerPlan route = StaggerPlan.resolve(
        timing: AuraStaggerTiming.afterArrival,
        itemCount: 3,
        motion: _motion,
        step: _motion.routeContentStagger,
      );
      expect(route.total, _ms(440));
      expect(slice(route, 2), (120, 440));
    });

    test('after route arrival: the cascade fits in durMedium', () {
      StaggerPlan plan(int n) =>
          StaggerPlan.resolve(timing: AuraStaggerTiming.afterRouteArrival, itemCount: n, motion: _motion);
      expect(plan(4).total, _ms(220));
      expect(plan(4).offset, _ms(20));
      expect(slice(plan(4), 3), (60, 220));
      expect(plan(3).offset, _ms(30));
      expect(plan(2).offset, _ms(40), reason: 'never above stagger');
      expect(plan(1).offset, Duration.zero);
      expect(plan(0).offset, Duration.zero, reason: 'a sliver body counts as one');
      expect(slice(plan(1), 0), (0, 160));
    });

    test('with route arrival: pushed back one stagger', () {
      StaggerPlan plan(int n) =>
          StaggerPlan.resolve(timing: AuraStaggerTiming.withRouteArrival, itemCount: n, motion: _motion);
      expect(plan(3).total, _ms(220));
      expect(plan(3).startDelay, _ms(40));
      expect(plan(3).offset, _ms(10));
      expect(plan(2).offset, _ms(20));
      expect(slice(plan(2), 1), (60, 220));
      expect(slice(plan(1), 0), (40, 200));
      expect(plan(1).sliceOf(0).$1, closeTo(40 / 220, 1e-9));
      expect(plan(1).sliceOf(0).$2, closeTo(200 / 220, 1e-9));
    });
  });

  group('stagger', () {
    const List<Key> keys = <Key>[ValueKey<int>(0), ValueKey<int>(1), ValueKey<int>(2), ValueKey<int>(3)];
    Widget scope({bool settleHaptic = true, AuraStaggerTiming timing = AuraStaggerTiming.afterArrival}) =>
        AuraStaggerScope(
          itemCount: keys.length,
          timing: timing,
          settleHaptic: settleHaptic,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              for (int i = 0; i < keys.length; i++)
                AuraStaggerItem(
                  index: i,
                  child: SizedBox(key: keys[i], width: 80, height: 20),
                ),
            ],
          ),
        );
    double top(WidgetTester tester, int i) => tester.getTopLeft(find.byKey(keys[i])).dy;

    testWidgets('each item fades in and rises 10 px on its own slice, then one light haptic', (
      WidgetTester tester,
    ) async {
      final List<Object?> haptics = _haptics(tester);
      await pumpAura(tester, scope());
      // Hidden in the first frame, 10 below where it settles.
      final List<double> start = <double>[for (int i = 0; i < 4; i++) top(tester, i)];
      for (int i = 0; i < 4; i++) {
        expect(_opacity(tester, find.byKey(keys[i])), 0);
      }
      await tester.pump(); // The timeline starts after the first frame.
      await tester.pump(_ms(100));
      expect(_opacity(tester, find.byKey(keys[0])), inExclusiveRange(0, 1));
      expect(_opacity(tester, find.byKey(keys[3])), 0, reason: 'item 3 starts at 120 ms');
      await tester.pump(_ms(340)); // 440 ms: 40 x 3 + 320.
      expect(haptics, isEmpty);
      await tester.pump(_ms(1)); // The clock is done on the frame after its last.
      expect(haptics, <Object?>['HapticFeedbackType.lightImpact']);
      for (int i = 0; i < 4; i++) {
        expect(_opacity(tester, find.byKey(keys[i])), 1);
        expect(start[i] - top(tester, i), _motion.rise);
      }
      await tester.pumpAndSettle();
      expect(haptics, hasLength(1));
    });

    testWidgets('settleHaptic false: no haptic', (WidgetTester tester) async {
      final List<Object?> haptics = _haptics(tester);
      await pumpAura(tester, scope(settleHaptic: false));
      await tester.pumpAndSettle();
      expect(_opacity(tester, find.byKey(keys[3])), 1);
      expect(haptics, isEmpty);
    });

    testWidgets('reduced motion: all shown in the first frame, no haptic', (WidgetTester tester) async {
      final List<Object?> haptics = _haptics(tester);
      await pumpAura(tester, scope(), reduceMotion: true);
      for (int i = 0; i < 4; i++) {
        expect(_opacity(tester, find.byKey(keys[i])), 1);
      }
      await tester.pumpAndSettle();
      expect(haptics, isEmpty);
    });

    testWidgets('outside a scope an item draws its child unchanged', (WidgetTester tester) async {
      await pumpAura(tester, AuraStaggerItem(index: 0, child: SizedBox(key: keys[0], width: 10, height: 10)));
      expect(find.ancestor(of: find.byKey(keys[0]), matching: find.byType(Opacity)), findsNothing);
    });

    testWidgets('with route arrival and no route: shown at once', (WidgetTester tester) async {
      await pumpAura(tester, scope(timing: AuraStaggerTiming.withRouteArrival));
      expect(_opacity(tester, find.byKey(keys[0])), 1);
      expect(_opacity(tester, find.byKey(keys[3])), 1);
    });

    testWidgets('after arrival waits for an arriving route, then plays', (WidgetTester tester) async {
      final GlobalKey<NavigatorState> navigator = GlobalKey<NavigatorState>();
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          height: 300,
          child: Navigator(
            key: navigator,
            onGenerateRoute: (RouteSettings s) =>
                PageRouteBuilder<void>(pageBuilder: (_, _, _) => const SizedBox()),
          ),
        ),
      );
      navigator.currentState!.push(
        PageRouteBuilder<void>(
          transitionDuration: _ms(300),
          pageBuilder: (_, _, _) => Center(child: scope()),
        ),
      );
      await tester.pump();
      await tester.pump(_ms(250));
      expect(_opacity(tester, find.byKey(keys[0])), 0, reason: 'the route is still arriving');
      await tester.pump(_ms(100)); // Arrived at 300; the timeline starts.
      await tester.pump(_ms(100));
      expect(_opacity(tester, find.byKey(keys[0])), inExclusiveRange(0, 1));
      await tester.pumpAndSettle();
      expect(_opacity(tester, find.byKey(keys[3])), 1);
    });

    testWidgets('with route arrival rides the route frame for frame', (WidgetTester tester) async {
      final GlobalKey<NavigatorState> navigator = GlobalKey<NavigatorState>();
      await pumpAura(
        tester,
        SizedBox(
          width: 300,
          height: 300,
          child: Navigator(
            key: navigator,
            onGenerateRoute: (RouteSettings s) =>
                PageRouteBuilder<void>(pageBuilder: (_, _, _) => const SizedBox()),
          ),
        ),
      );
      navigator.currentState!.push(
        PageRouteBuilder<void>(
          transitionDuration: _motion.durMedium,
          pageBuilder: (_, _, _) => Center(child: scope(timing: AuraStaggerTiming.withRouteArrival)),
        ),
      );
      await tester.pump();
      await tester.pump(_ms(110)); // Half the route's arrival.
      final StaggerPlan plan = StaggerPlan.resolve(
        timing: AuraStaggerTiming.withRouteArrival,
        itemCount: 4,
        motion: _motion,
      );
      final (double a, double b) = plan.sliceOf(0);
      final double expected = _motion.settle.transform(((0.5 - a) / (b - a)).clamp(0, 1));
      expect(_opacity(tester, find.byKey(keys[0])), closeTo(expected, 1e-6));
      await tester.pump(_ms(110));
      expect(_opacity(tester, find.byKey(keys[3])), 1, reason: 'complete with the route');
    });
  });

  // -------------------------------------------------------------------------------------------
  // AuraStepTransition

  group('step transition', () {
    late AuraStepTransitionController controller;
    late int swaps;
    late int step;

    Future<void> pumpStep(WidgetTester tester, {bool reduceMotion = false}) async {
      swaps = 0;
      step = 0;
      await pumpAura(
        tester,
        _StepHost(onController: (AuraStepTransitionController c) => controller = c, step: () => step),
        reduceMotion: reduceMotion,
      );
    }

    Future<void> go(WidgetTester tester) async {
      final _StepHostState host = tester.state(find.byType(_StepHost));
      controller.transition(host.context, () {
        swaps++;
        step++;
        host.refresh();
      });
      await tester.pump();
    }

    double offset(WidgetTester tester) =>
        tester.getTopLeft(find.byKey(const ValueKey<String>('content'))).dy -
        tester.getTopLeft(find.byType(AuraStepTransition)).dy;

    testWidgets('clears in 120, holds 320 while it resizes, reveals in 270', (WidgetTester tester) async {
      await pumpStep(tester);
      final double shortHeight = tester.getSize(find.byType(AuraStepTransition)).height;
      await go(tester);
      expect(controller.isTransitioning, isTrue);
      expect(controller.isLeaving, isTrue);

      await tester.pump(_ms(60));
      final double v = controller.visibility;
      expect(v, inExclusiveRange(0, 1));
      expect(v, closeTo(1 - _motion.accelerate.transform(0.5), 1e-6));
      expect(offset(tester), closeTo(-6 * (1 - v), 1e-6), reason: 'it lifts as it leaves');
      expect(swaps, 0);

      // A second request mid-change is ignored.
      await go(tester);
      await tester.pump(_ms(60));
      expect(swaps, 1, reason: 'swapped on the frame the clearing ends');
      expect(controller.visibility, 0);
      expect(controller.isLeaving, isFalse);

      await tester.pump(_ms(160)); // Halfway through the resize.
      final double midHeight = tester.getSize(find.byType(AuraStepTransition)).height;
      expect(midHeight, greaterThan(shortHeight));
      expect(midHeight, lessThan(40.0 + 60));
      expect(controller.visibility, 0);

      await tester.pump(_ms(160)); // 440: the hold is over; the reveal starts.
      expect(tester.getSize(find.byType(AuraStepTransition)).height, 40.0 + 60);
      expect(controller.visibility, 0);
      await tester.pump(_ms(135));
      final double r = controller.visibility;
      expect(r, closeTo(_motion.settle.transform(0.5), 1e-6));
      expect(offset(tester), closeTo(6 * (1 - r), 1e-6), reason: 'it rises as it arrives');
      expect(controller.isTransitioning, isTrue);

      await tester.pump(_ms(135)); // 710.
      expect(controller.visibility, 1);
      await tester.pump(_ms(1)); // The clock is done on the frame after its last.
      expect(controller.isTransitioning, isFalse);
      expect(offset(tester), 0);
      expect(swaps, 1);
    });

    testWidgets('blocks input and hides from screen readers only while it changes', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await pumpStep(tester);
      expect(find.semantics.byLabel('Step 0'), findsOne);
      IgnorePointer gate() => tester.widget<IgnorePointer>(
        find
            .ancestor(of: find.byKey(const ValueKey<String>('content')), matching: find.byType(IgnorePointer))
            .first,
      );
      expect(gate().ignoring, isFalse);
      await go(tester);
      await tester.pump(_ms(10));
      expect(gate().ignoring, isTrue);
      expect(find.semantics.byLabel('Step 0'), findsNothing);
      await tester.pumpAndSettle();
      expect(gate().ignoring, isFalse);
      expect(find.semantics.byLabel('Step 1'), findsOne);
      semantics.dispose();
    });

    testWidgets('reduced motion swaps at once', (WidgetTester tester) async {
      await pumpStep(tester, reduceMotion: true);
      await go(tester);
      expect(swaps, 1);
      expect(controller.isTransitioning, isFalse);
      expect(controller.visibility, 1);
    });

    testWidgets('reveal after the first frame: hidden, then only the 270 ms reveal', (
      WidgetTester tester,
    ) async {
      await pumpStep(tester);
      controller.revealAfterFirstFrame(tester.element(find.byType(_StepHost)));
      expect(controller.visibility, 0);
      expect(controller.isTransitioning, isTrue);
      await tester.pump();
      await tester.pump();
      await tester.pump(_ms(270));
      expect(controller.visibility, 1);
      await tester.pump(_ms(1));
      expect(controller.isTransitioning, isFalse);
    });
  });

  // -------------------------------------------------------------------------------------------
  // AuraRoute

  group('route surface, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      testWidgets('${density.name}: bar 48, chevron 34 in a 48 tap area, gap 4, end padding', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = AuraPartRegistry();
        addTearDown(parts.dispose);
        await _pumpRoute(tester, parts: parts, density: density);
        final Rect bar = parts.rectOf('top-bar')!, back = parts.rectOf('back')!;
        final Rect chevron = parts.rectOf('chevron')!, title = parts.rectOf('title')!;
        final Rect surface = parts.rectOf('surface')!, body = parts.rectOf('body')!;
        expect(bar.height, 48);
        expect(back.size, const Size.square(48));
        expect(back.left, surface.left, reason: 'the tap area starts at the edge');
        expect(chevron.size, const Size.square(34));
        expect(chevron.center, back.center);
        expect(title.left - back.right, 4);
        expect(bar.right - title.right, AuraSpacing.of(density).padScreen);
        expect(title.center.dy, bar.center.dy);
        expect(body.top, bar.bottom);
        expect(body.bottom, surface.bottom);
      });
    }
  });

  testWidgets('route: back is announced and pops; the title is a heading', (WidgetTester tester) async {
    final SemanticsHandle semantics = tester.ensureSemantics();
    await _pumpRoute(tester);
    expect(
      tester.getSemantics(find.bySemanticsLabel('Back')),
      matchesSemantics(
        label: 'Back',
        isButton: true,
        hasEnabledState: true,
        isEnabled: true,
        hasTapAction: true,
        isFocusable: true,
        hasFocusAction: true,
      ),
    );
    expect(
      tester.getSemantics(find.text('Notifications')),
      matchesSemantics(label: 'Notifications', isHeader: true),
    );
    await tester.tap(find.bySemanticsLabel('Back'));
    await tester.pumpAndSettle();
    expect(find.text('Notifications'), findsNothing);
    expect(find.text('Home'), findsOneWidget);
    semantics.dispose();
  });

  testWidgets('route: right to left, the chevron leads from the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await _pumpRoute(tester, parts: parts, direction: TextDirection.rtl);
    final Rect bar = parts.rectOf('top-bar')!, back = parts.rectOf('back')!, title = parts.rectOf('title')!;
    expect(back.right, bar.right);
    expect(back.left - title.right, 4);
    expect(title.left - bar.left, 20);
  });

  testWidgets('route: at 200% text the title stays one line, and nothing overflows', (
    WidgetTester tester,
  ) async {
    await pumpAura(
      tester,
      SizedBox(
        width: 240,
        height: 400,
        child: Navigator(
          onGenerateInitialRoutes: (NavigatorState n, String name) => <Route<void>>[
            AuraRoute<void>(title: 'Notifications and reminders', builder: (_) => const Text('Reminders')),
          ],
        ),
      ),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
    final Size title = tester.getSize(find.text('Notifications and reminders'));
    expect(title.height, 48, reason: 'one line of 24, doubled');
  });

  group('route transition', () {
    double dx(WidgetTester tester) => tester.getTopLeft(find.text('Notifications')).dx;

    testWidgets('enters from the trailing edge over 240 ms, fading in on decelerate', (
      WidgetTester tester,
    ) async {
      final GlobalKey<NavigatorState> navigator = await _pumpRoute(tester);
      final double rest = dx(tester);
      navigator.currentState!.pop();
      await tester.pumpAndSettle();

      navigator.currentState!.push(_notifications());
      await tester.pump();
      await tester.pump(_ms(120));
      final double p = _motion.decelerate.transform(0.5);
      expect(dx(tester) - rest, closeTo(48 * (1 - p), 1e-6));
      expect(_opacity(tester, find.text('Notifications')), closeTo(p, 1e-6));
      await tester.pump(_ms(120));
      expect(dx(tester), rest);
      expect(_opacity(tester, find.text('Notifications')), 1);
      await tester.pump(_ms(1)); // Arrived: the clock is done on the frame after its last.

      // Leaves the same way over 200 ms, accelerating.
      navigator.currentState!.pop();
      await tester.pump();
      await tester.pump(_ms(100));
      final double q = 1 - _motion.accelerate.transform(0.5);
      expect(dx(tester) - rest, closeTo(48 * (1 - q), 1e-6));
      await tester.pump(_ms(100));
      await tester.pump(_ms(1));
      await tester.pump(); // Gone once its clock is done.
      expect(find.text('Notifications'), findsNothing);
    });

    testWidgets('right to left: enters from the left', (WidgetTester tester) async {
      final GlobalKey<NavigatorState> navigator = await _pumpRoute(
        tester,
        open: false,
        direction: TextDirection.rtl,
      );
      navigator.currentState!.push(_notifications());
      await tester.pump();
      await tester.pump(_ms(120));
      final double moving = dx(tester);
      await tester.pumpAndSettle();
      expect(moving - dx(tester), closeTo(-48 * (1 - _motion.decelerate.transform(0.5)), 1e-6));
    });

    testWidgets('reduced motion: it only fades', (WidgetTester tester) async {
      final GlobalKey<NavigatorState> navigator = await _pumpRoute(tester, open: false, reduceMotion: true);
      navigator.currentState!.push(_notifications());
      await tester.pump();
      await tester.pump(_ms(120));
      final double moving = dx(tester);
      expect(_opacity(tester, find.text('Notifications')), inExclusiveRange(0, 1));
      await tester.pumpAndSettle();
      expect(moving, dx(tester));
    });
  });
}

/// A step host: a box whose content is taller at each step, read from [step].
class _StepHost extends StatefulWidget {
  const _StepHost({required this.onController, required this.step});

  final ValueChanged<AuraStepTransitionController> onController;
  final int Function() step;

  @override
  State<_StepHost> createState() => _StepHostState();
}

class _StepHostState extends State<_StepHost> with SingleTickerProviderStateMixin {
  late final AuraStepTransitionController _controller = AuraStepTransitionController(vsync: this);

  @override
  void initState() {
    super.initState();
    widget.onController(_controller);
  }

  void refresh() => setState(() {});

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final int step = widget.step();
    return SizedBox(
      width: 200,
      child: AuraStepTransition(
        controller: _controller,
        child: KeyedSubtree(
          key: ValueKey<int>(step),
          child: Semantics(
            label: 'Step $step',
            container: true,
            child: SizedBox(key: const ValueKey<String>('content'), height: 40.0 + 60 * step),
          ),
        ),
      ),
    );
  }
}
