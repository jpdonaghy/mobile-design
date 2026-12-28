import 'support/aura_tester.dart';

/// A phone-sized page.
const Size _page = Size(360, 600);

/// Pumps [screen] filling a [size] surface under a part scope, then lets the post-frame
/// measures land.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget screen, {
  AuraDensity density = auraDefaultDensity,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
  double textScale = 1,
  Size size = _page,
}) async {
  final AuraPartRegistry parts = await pumpAuraParts(
    tester,
    SizedBox.fromSize(size: size, child: screen),
    density: density,
    direction: direction,
    reduceMotion: reduceMotion,
    textScale: textScale,
    size: size,
  );
  await tester.pump();
  return parts;
}

Rect _rect(WidgetTester tester, String key) => tester.getRect(find.byKey(ValueKey<String>(key)));

/// A block of [height], found by [id].
Widget _block(String id, [double height = 40]) => SizedBox(key: ValueKey<String>(id), height: height);

void main() {
  testWidgets('a pinned bar keeps its width with an empty body under loose constraints', (tester) async {
    await _pump(
      tester,
      Align(
        alignment: Alignment.topCenter,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 320),
          child: AuraScreen(pinned: _block('rail', 72), children: const []),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(_rect(tester, 'rail').size, const Size(320, 72));
  });

  group('goldens', () {
    for (final Brightness brightness in Brightness.values) {
      testWidgets('screen golden, ${brightness.name}', (WidgetTester tester) async {
        // The floating button casts a shadow: drawn soft, as on a device.
        await withRealShadows(() async {
          await pumpAura(tester, const _Sheet(), brightness: brightness, size: const Size(1176, 840));
          await tester.pump();
          await expectGolden('screen', brightness);
        });
      });
    }
  });

  group('gutters, gaps and boundaries, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing s = AuraSpacing.of(density);

      testWidgets('${density.name}: plain', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraScreen(children: <Widget>[_block('a'), _block('band').fullBleed(), _block('b')]),
          density: density,
        );
        final Rect a = _rect(tester, 'a'), band = _rect(tester, 'band'), b = _rect(tester, 'b');
        expect(a.left, s.padScreen, reason: 'gutter, start');
        expect(_page.width - a.right, s.padScreen, reason: 'gutter, end');
        expect(band.left, 0, reason: 'full bleed reaches the edge');
        expect(band.width, _page.width);
        expect(a.top, 16, reason: 'padTop, s4');
        expect(band.top - a.bottom, s.related);
        expect(b.top - band.bottom, s.related);
        expect(parts.rectOf('column')!.bottom - b.bottom, 32, reason: 'padBottom, s7');
      });

      testWidgets('${density.name}: sectioned', (WidgetTester tester) async {
        await _pump(
          tester,
          AuraScreen(sectioned: true, children: <Widget>[_block('a'), _block('b')]),
          density: density,
        );
        final Rect a = _rect(tester, 'a'), b = _rect(tester, 'b');
        final Color line = AuraThemeData.compose(density: density).colors.hairlines.lineStrong;
        final Rect rule = tester.getRect(
          find.byWidgetPredicate((Widget w) => w is ColoredBox && w.color == line),
        );
        expect(rule.top - a.bottom, s.sectioned - s.related, reason: 'air before the rule');
        expect(rule.height, 1);
        expect(rule.width, _page.width, reason: 'the rule is full bleed');
        expect(b.top - rule.bottom, s.related, reason: 'air after the rule');
      });

      testWidgets('${density.name}: each child is told where it sits', (WidgetTester tester) async {
        final List<AuraSectionHeaderSlot?> plain = <AuraSectionHeaderSlot?>[];
        await _pump(
          tester,
          AuraScreen(
            children: <Widget>[
              _Probe(plain),
              _Probe(plain),
              const _Header(key: ValueKey<String>('header')),
              _Probe(plain, id: 'after-header'),
            ],
          ),
          density: density,
        );
        expect(plain, <AuraSectionHeaderSlot>[
          (first: true, above: 0),
          (first: false, above: s.related),
          (first: true, above: 0),
        ]);
        expect(
          _rect(tester, 'after-header').top,
          _rect(tester, 'header').bottom,
          reason: 'no gap after a header',
        );
        expect(_rect(tester, 'header').left, 0, reason: 'a bare header pads itself');

        final List<AuraSectionHeaderSlot?> sectioned = <AuraSectionHeaderSlot?>[];
        await _pump(
          tester,
          AuraScreen(sectioned: true, children: <Widget>[_Probe(sectioned), _Probe(sectioned)]),
          density: density,
        );
        expect(sectioned.last, (first: false, above: s.sectioned + 1));
      });
    }
  });

  testWidgets('a header wrapped in other widgets takes the gutter', (WidgetTester tester) async {
    await _pump(
      tester,
      AuraScreen(
        children: <Widget>[
          _block('a'),
          Semantics(container: true, child: const _Header(key: ValueKey<String>('header'))),
        ],
      ),
    );
    expect(_rect(tester, 'header').left, 20);
  });

  group('the floating button', () {
    const Widget fab = SizedBox(key: ValueKey<String>('fab'), width: 60, height: 60);

    testWidgets('sits 18 from the end and bottom edges, so its 56 visual sits 20 in', (
      WidgetTester tester,
    ) async {
      for (final TextDirection direction in TextDirection.values) {
        final AuraPartRegistry parts = await _pump(
          tester,
          AuraScreen(fab: fab, children: <Widget>[_block('a')]),
          direction: direction,
        );
        final Rect slot = _rect(tester, 'fab');
        expect(_page.height - slot.bottom, 18);
        expect(
          direction == TextDirection.ltr ? _page.width - slot.right : slot.left,
          18,
          reason: direction.name,
        );
        expect(parts.rectOf('fab-slot'), slot);
      }
    });

    testWidgets('the last child scrolls clear: bottom padding 20 + 56 + 16', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraScreen(fab: fab, children: <Widget>[_block('a')]),
      );
      expect(parts.rectOf('column')!.bottom - _rect(tester, 'a').bottom, 92);
    });

    testWidgets('a shell anchor moves it and the clearance', (WidgetTester tester) async {
      final AuraPartRegistry parts = await _pump(
        tester,
        AuraFabAnchor(
          bottom: 100,
          end: 30,
          child: AuraScreen(fab: fab, children: <Widget>[_block('a')]),
        ),
      );
      final Rect slot = _rect(tester, 'fab');
      expect(_page.height - slot.bottom, 98);
      expect(_page.width - slot.right, 28);
      expect(parts.rectOf('column')!.bottom - _rect(tester, 'a').bottom, 100 + 56 + 16);
    });

    testWidgets('one per screen, only in the slot, and screens with one do not nest', (
      WidgetTester tester,
    ) async {
      await _pump(tester, AuraScreen(fab: const _CheckIn(), children: <Widget>[_block('a')]));
      expect(tester.takeException(), isNull, reason: 'one, in the slot');

      await _pump(tester, AuraScreen(children: <Widget>[const _CheckIn()]));
      expect(tester.takeException(), isFlutterError, reason: 'outside the slot');

      await _pump(
        tester,
        AuraScreen(
          fab: const Column(mainAxisSize: MainAxisSize.min, children: <Widget>[_CheckIn(), _CheckIn()]),
          children: <Widget>[_block('a')],
        ),
      );
      expect(tester.takeException(), isFlutterError, reason: 'a second in one slot');

      await _pump(
        tester,
        AuraScreen(
          fab: fab,
          scrollable: false,
          children: <Widget>[
            SizedBox(
              height: 200,
              child: AuraScreen(fab: fab, children: <Widget>[_block('a')]),
            ),
          ],
        ),
      );
      expect(tester.takeException(), isFlutterError, reason: 'nested screens with a button');

      await _pump(
        tester,
        const AuraFabRegistry.specimen(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[_CheckIn(), _CheckIn(), _CheckIn()],
          ),
        ),
      );
      expect(tester.takeException(), isNull, reason: 'a specimen registry has no limit');
    });
  });

  group('the pinned bar', () {
    testWidgets('pads the page by its open height; hidden but in semantics until measured', (
      WidgetTester tester,
    ) async {
      final SemanticsHandle semantics = tester.ensureSemantics();
      await pumpAura(
        tester,
        SizedBox.fromSize(
          size: _page,
          child: AuraScreen(
            pinned: const SizedBox(height: 80),
            children: <Widget>[_block('a'), const Text('Today')],
          ),
        ),
        size: _page,
      );
      final Finder page = find.byWidgetPredicate((Widget w) => w is Opacity && w.alwaysIncludeSemantics);
      expect(tester.widget<Opacity>(page).opacity, 0, reason: 'first frame, not measured');
      expect(find.bySemanticsLabel('Today'), findsOneWidget);
      await tester.pump();
      expect(tester.widget<Opacity>(page).opacity, 1);
      expect(_rect(tester, 'a').top, 16 + 80);
      semantics.dispose();
    });

    testWidgets('a rail\'s reported open height wins; when it goes the screen measures again', (
      WidgetTester tester,
    ) async {
      await _pump(tester, _RailPage(rail: true));
      expect(_rect(tester, 'page-0').top, 16 + 120, reason: 'reported open height');
      await _pump(tester, _RailPage(rail: false));
      await tester.pump();
      expect(_rect(tester, 'page-0').top, 16 + 50, reason: 'measured height of what replaced it');
    });

    group('settles to the end it was heading for', () {
      Future<ScrollController> scrollTo(
        WidgetTester tester,
        List<double> moves, {
        bool reduceMotion = false,
      }) async {
        final ScrollController controller = ScrollController();
        addTearDown(controller.dispose);
        await _pump(tester, _RailPage(controller: controller), reduceMotion: reduceMotion);
        final TestGesture gesture = await tester.startGesture(const Offset(180, 400));
        for (final double dy in moves) {
          await gesture.moveBy(Offset(0, -dy));
          await tester.pump();
        }
        // Hold still, so the release carries no fling.
        await tester.pump(const Duration(milliseconds: 300));
        expect(controller.offset, moves.fold<double>(0, (double a, double b) => a + b));
        await gesture.up();
        return controller;
      }

      testWidgets('down: to the collapse range, over 180 ms', (WidgetTester tester) async {
        final ScrollController controller = await scrollTo(tester, <double>[25]);
        await tester.pump();
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 90));
        expect(controller.offset, inExclusiveRange(25, 60), reason: 'on its way');
        await tester.pump(const Duration(milliseconds: 100));
        expect(controller.offset, 60, reason: 'open 120 less compact 60');
      });

      testWidgets('up: back to the top', (WidgetTester tester) async {
        final ScrollController controller = await scrollTo(tester, <double>[40, -15]);
        await tester.pumpAndSettle();
        expect(controller.offset, 0);
      });

      testWidgets('reduced motion: at once', (WidgetTester tester) async {
        final ScrollController controller = await scrollTo(tester, <double>[25], reduceMotion: true);
        await tester.pump();
        expect(controller.offset, 60);
      });
    });

    testWidgets('a new selection keeps a compact rail compact', (WidgetTester tester) async {
      final ScrollController controller = ScrollController();
      addTearDown(controller.dispose);
      await _pump(tester, _RailPage(controller: controller));
      controller.jumpTo(400);
      await tester.pump();
      tester.state<_RailPageState>(find.byType(_RailPage)).select(1);
      await tester.pump();
      await tester.pump();
      expect(controller.offset, 60);
    });
  });

  group('the page swipe', () {
    Future<_RailPageState> swipe(
      WidgetTester tester,
      Offset from,
      double dx, {
      TextDirection direction = TextDirection.ltr,
      int start = 0,
    }) async {
      await _pump(tester, _RailPage(swipe: true, start: start), direction: direction);
      await tester.timedDragFrom(from, Offset(dx, 0), const Duration(milliseconds: 400));
      return tester.state<_RailPageState>(find.byType(_RailPage));
    }

    testWidgets('past 30 steps to the next item, which slides in from that side', (
      WidgetTester tester,
    ) async {
      final _RailPageState page = await swipe(tester, const Offset(200, 400), -40);
      expect(page.index, 1);
      await tester.pump();
      expect(_rect(tester, 'page-1').left, greaterThan(300), reason: 'starts where the neighbour was');
      await tester.pumpAndSettle();
      expect(_rect(tester, 'page-1').left, 20);
    });

    testWidgets('a short slow drag eases back', (WidgetTester tester) async {
      final _RailPageState page = await swipe(tester, const Offset(200, 400), -25);
      expect(page.index, 0);
      await tester.pumpAndSettle();
      expect(_rect(tester, 'page-0').left, 20);
    });

    testWidgets('a short fast flick steps', (WidgetTester tester) async {
      await _pump(tester, _RailPage(swipe: true));
      final TestGesture gesture = await tester.startGesture(const Offset(200, 400));
      // 27 px in 30 ms: short of the commit distance, well past the flick speed.
      for (int i = 1; i <= 3; i++) {
        await gesture.moveBy(const Offset(-9, 0), timeStamp: Duration(milliseconds: 10 * i));
      }
      await gesture.up(timeStamp: const Duration(milliseconds: 30));
      expect(tester.state<_RailPageState>(find.byType(_RailPage)).index, 1);
    });

    testWidgets('at an end it resists and stays', (WidgetTester tester) async {
      await _pump(tester, _RailPage(swipe: true));
      final TestGesture gesture = await tester.startGesture(const Offset(200, 400));
      for (int i = 0; i < 10; i++) {
        await gesture.moveBy(const Offset(20, 0));
        await tester.pump();
      }
      final double shift = _rect(tester, 'page-0').left - 20;
      expect(shift, inExclusiveRange(0, 44), reason: 'rubber band toward touchTarget');
      await gesture.up();
      await tester.pumpAndSettle();
      expect(tester.state<_RailPageState>(find.byType(_RailPage)).index, 0);
      expect(_rect(tester, 'page-0').left, 20);
    });

    testWidgets('a drag from the back-gesture edge is not claimed', (WidgetTester tester) async {
      final _RailPageState page = await swipe(tester, const Offset(15, 400), -120, start: 1);
      expect(page.index, 1);
      final _RailPageState back = await swipe(tester, const Offset(15, 400), 120, start: 1);
      expect(back.index, 1, reason: 'the edge gives the system its back gesture');
    });

    testWidgets('right to left: toward the start edge is next', (WidgetTester tester) async {
      final _RailPageState page = await swipe(
        tester,
        const Offset(160, 400),
        40,
        direction: TextDirection.rtl,
      );
      expect(page.index, 1);
    });
  });

  testWidgets('at 200% text nothing overflows', (WidgetTester tester) async {
    await _pump(
      tester,
      AuraScreen(
        fab: const SizedBox(width: 60, height: 60),
        sectioned: true,
        children: <Widget>[
          const Text('Your plans for the week, with every booking and reminder'),
          const _Header(),
          const Text('Nothing else today'),
        ],
      ),
      textScale: 2,
    );
    expect(tester.takeException(), isNull);
  });
}

/// Records the slot it is placed in.
class _Probe extends StatelessWidget {
  const _Probe(this.into, {this.id});

  final List<AuraSectionHeaderSlot?> into;
  final String? id;

  @override
  Widget build(BuildContext context) {
    into.add(auraSectionHeaderSlotOf(context));
    return SizedBox(key: id == null ? null : ValueKey<String>(id!), height: 40);
  }
}

/// A bare section header marker with a 44 row that pads itself: the screen's contract, alone.
class _Header extends StatelessWidget implements AuraSectionHeaderMarker {
  const _Header({super.key});

  @override
  bool get isSectionHeader => true;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsetsDirectional.symmetric(horizontal: context.aura.spacing.padScreen),
    child: const SizedBox(height: 44, child: Text('Today')),
  );
}

/// Checks a floating button in, as the button will.
class _CheckIn extends StatefulWidget {
  const _CheckIn();

  @override
  State<_CheckIn> createState() => _CheckInState();
}

class _CheckInState extends State<_CheckIn> {
  VoidCallback? _out;

  @override
  void initState() {
    super.initState();
    _out = AuraFabRegistry.debugCheckIn(context);
  }

  @override
  void dispose() {
    _out?.call();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => const SizedBox(width: 60, height: 60);
}

/// A page of three items under a stand-in rail that reports open 120 and compact 60.
class _RailPage extends StatefulWidget {
  _RailPage({this.controller, this.rail = true, this.swipe = false, this.start = 0}) : super(key: _key);

  static final GlobalKey<_RailPageState> _key = GlobalKey<_RailPageState>();

  final ScrollController? controller;
  final bool rail, swipe;
  final int start;

  @override
  State<_RailPage> createState() => _RailPageState();
}

class _RailPageState extends State<_RailPage> {
  late int index = widget.start;

  void select(int i) => setState(() => index = i);

  @override
  Widget build(BuildContext context) => AuraScreen(
    controller: widget.controller,
    pageSwipe: widget.swipe,
    pinned: widget.rail ? _Rail(index: index, count: 3, onStep: select) : const SizedBox(height: 50),
    children: <Widget>[_block('page-$index', 2000)],
  );
}

class _Rail extends StatefulWidget {
  const _Rail({required this.index, required this.count, required this.onStep});

  final int index, count;
  final ValueChanged<int> onStep;

  @override
  State<_Rail> createState() => _RailState();
}

class _RailState extends State<_Rail> implements AuraPinnedStepper {
  AuraPinnedHost? _host;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _host = AuraPinnedScope.maybeOf(context)?..attachStepper(this);
    WidgetsBinding.instance.addPostFrameCallback((_) => _host?.reportExtents(120, 60));
  }

  @override
  void didUpdateWidget(_Rail oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.index != widget.index) _host?.selectionChanged();
  }

  @override
  void dispose() {
    _host?.detachStepper(this);
    super.dispose();
  }

  @override
  bool canStep(int direction) => (widget.index + direction) >= 0 && (widget.index + direction) < widget.count;

  @override
  void step(int direction) => widget.onStep(widget.index + direction);

  @override
  Widget build(BuildContext context) => const SizedBox(height: 120);
}

/// Every form side by side, each page outlined so its margins read.
class _Sheet extends StatelessWidget {
  const _Sheet();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    Widget framed(Widget screen) => Container(
      width: 264,
      height: 372,
      foregroundDecoration: BoxDecoration(border: Border.all(color: aura.colors.hairlines.lineStrong)),
      child: screen,
    );
    Widget note(String title, String line) => AuraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Text(title, style: aura.typography.bodyStrong(color: aura.colors.ink.primary)),
          Text(line, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
        ],
      ),
    );
    const Widget table = AuraTable(
      columns: <AuraTableColumn>[
        AuraTableColumn(key: 'what', label: 'This week'),
        AuraTableColumn(key: 'amount', label: 'Amount', align: AuraTableAlign.end, mono: true),
      ],
      rows: <Map<String, String>>[
        <String, String>{'what': 'Spent', 'amount': '212.40'},
      ],
    );
    final Widget fab = AuraFab.circle(icon: AuraIconName.plus, semanticLabel: 'New note', onPressed: () {});
    final Widget bar = Container(
      height: 72,
      color: aura.colors.surfaces.surface2,
      alignment: AlignmentDirectional.centerStart,
      padding: EdgeInsetsDirectional.only(start: aura.spacing.padScreen),
      child: Text('This week', style: aura.typography.title(color: aura.colors.ink.primary)),
    );
    return sheet(<List<Widget>>[
      <Widget>[
        framed(
          AuraScreen(
            children: <Widget>[
              note('Next payment', 'Rent, 950.00 on the 1st.'),
              table.fullBleed(),
              note('Car service', 'Thursday at 9:00.'),
            ],
          ),
        ),
        framed(
          AuraScreen(
            sectioned: true,
            children: <Widget>[note('Today', 'Dentist at 9:30.'), note('Tomorrow', 'Car service at 8:00.')],
          ),
        ),
        framed(
          AuraScreen(
            children: <Widget>[
              const AuraSectionHeader(label: 'This month', level: AuraSectionHeaderLevel.h2),
              note('Spending', 'On track this month.'),
              note('Savings', 'Up 45.00.'),
            ],
          ),
        ),
        framed(
          AuraScreen(
            fab: fab,
            children: <Widget>[
              note('Groceries', 'Milk, eggs, bread.'),
              note('Garden', 'Water the tomatoes.'),
            ],
          ),
        ),
      ],
      <Widget>[
        framed(
          AuraFabAnchor(
            bottom: 88,
            child: AuraScreen(fab: fab, children: <Widget>[note('Groceries', 'Milk, eggs, bread.')]),
          ),
        ),
        framed(
          AuraScreen(
            pinned: bar,
            children: <Widget>[
              note('Dentist', 'Main Street at 9:30.'),
              note('Yoga', 'Community hall at 18:00.'),
            ],
          ),
        ),
        framed(
          Directionality(
            textDirection: TextDirection.rtl,
            child: AuraScreen(
              fab: fab,
              children: <Widget>[note('Groceries', 'Milk, eggs and bread'), table.fullBleed()],
            ),
          ),
        ),
        framed(
          AuraScreen(
            scrollable: false,
            gap: aura.spacing.s1,
            children: <Widget>[note('Close together', 'A gap of s1.'), note('Second', 'Right below.')],
          ),
        ),
      ],
    ]);
  }
}
