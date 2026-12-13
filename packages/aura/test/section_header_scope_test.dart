import 'dart:math' as math;

import 'support/aura_tester.dart';

void main() {
  goldens(
    'section_header_scope',
    () => sheet(<List<Widget>>[
      <Widget>[for (final String v in _variants.take(3)) _variant(v)],
      <Widget>[for (final String v in _variants.skip(3)) _variant(v)],
    ]),
    size: const Size(1176, 800),
  );

  group('the worked examples, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing s = AuraSpacing.of(density);
      final double related = _related(s), grouped = _grouped(s), sectioned = _sectioned(s);

      testWidgets('${density.name}: air above and below each header', (WidgetTester tester) async {
        Future<AuraPartRegistry> page(String variant) => _pump(tester, _variant(variant), density: density);

        AuraPartRegistry p = await page('after-content');
        expect(p['row'].top - p['above'].bottom, grouped, reason: 'h3 tops a plain gap up to grouped');
        expect(
          p['below'].top - p['row'].bottom,
          math.max<double>(0, related - s.s3),
          reason: 'over rows, related less the rows\' own top padding',
        );
        expect(p['row'].height, 44, reason: 'touchTarget');
        expect(p['label'].left - p['row'].left, s.padScreen, reason: 'the header pads itself');
        expect(p['row'].width, _pageWidth, reason: 'a bare header takes no gutter from the page');

        p = await page('over-a-card');
        expect(p['outer-spacing'].top, tester.getTopLeft(find.byType(_Page)).dy, reason: 'first: no top gap');
        expect(p['below'].top - p['row'].bottom, related, reason: 'over a card, related');

        p = await page('new-topic');
        expect(p['row'].top - p['above'].bottom, sectioned, reason: 'h2 tops a plain gap up to sectioned');

        p = await page('section-line');
        expect(p['rule'].top - p['above'].bottom, sectioned - related);
        expect(p['row'].top - p['rule'].bottom, related, reason: 'h2 adds nothing after the line');

        p = await page('heading-after-heading');
        final Rect second = tester.getRect(find.byType(AuraSectionHeader).at(1));
        expect(second.top - p['row'].bottom, related, reason: 'the first header owns the gap');
        expect(p['outer-spacing'].bottom - p['row'].bottom, related);

        p = await page('top-of-a-group');
        expect(p['row'].top - p['above'].bottom, grouped, reason: 'the group passes on its own slot');
      });
    }
  });

  testWidgets('at 200% text the air holds and nothing clips', (WidgetTester tester) async {
    for (final String variant in _variants) {
      final AuraPartRegistry p = await _pump(tester, _variant(variant), textScale: 2);
      expect(p['row'].height, greaterThanOrEqualTo(44));
      expect(p['label'].height, lessThanOrEqualTo(p['row'].height));
      expect(tester.takeException(), isNull, reason: variant);
    }
    final AuraPartRegistry p = await _pump(tester, _variant('after-content'), textScale: 2);
    expect(p['row'].top - p['above'].bottom, 16);
  });

  testWidgets('right to left: the label sits at the start, padScreen in', (WidgetTester tester) async {
    final AuraPartRegistry p = await _pump(tester, _variant('after-content'), direction: TextDirection.rtl);
    expect(p['row'].right - p['label'].right, 20);
  });

  group('markers', () {
    // Bare markers: the contract alone, with no component behind it.
    const Widget header = _Probe(header: true);
    const Widget rows = _Probe(inset: 12);
    const Widget card = _Probe();

    test('a header is known through wrappers that keep its top', () {
      expect(auraIsSectionHeader(header), isTrue);
      expect(auraIsBareSectionHeader(header), isTrue);
      for (final Widget w in <Widget>[
        Semantics(label: 'Bills', child: header),
        const MergeSemantics(child: header),
        const ExcludeSemantics(child: header),
        const KeyedSubtree(child: header),
        const Padding(padding: EdgeInsetsDirectional.only(start: 20, end: 20, bottom: 8), child: header),
        Semantics(child: const KeyedSubtree(child: header)),
      ]) {
        expect(auraIsSectionHeader(w), isTrue, reason: '$w');
        expect(auraIsBareSectionHeader(w), isFalse, reason: 'wrapped, it keeps the gutter: $w');
      }
      for (final Widget w in <Widget>[
        const Padding(padding: EdgeInsets.only(top: 1), child: header),
        const SizedBox(child: header),
        const Column(children: <Widget>[header]),
        card,
        rows,
      ]) {
        expect(auraIsSectionHeader(w), isFalse, reason: '$w');
      }
      // A forwarding marker answers for its child, and is itself bare.
      expect(auraIsSectionHeader(const _Forward(header)), isTrue);
      expect(auraIsBareSectionHeader(const _Forward(header)), isTrue);
      expect(auraIsSectionHeader(const _Forward(card)), isFalse);
    });

    test('the top inset is read through the same wrappers and into a column\'s first child', () {
      final AuraThemeData aura = AuraThemeData.compose();
      final Map<Widget, double> table = <Widget, double>{
        rows: 12,
        Semantics(
          child: const Padding(padding: EdgeInsets.symmetric(horizontal: 20), child: rows),
        ): 12,
        const Column(children: <Widget>[rows, card]): 12,
        // The cross axis does not move the top.
        const Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: <Widget>[rows]): 12,
        const Column(children: <Widget>[card, rows]): 0,
        const Column(mainAxisAlignment: MainAxisAlignment.center, children: <Widget>[rows]): 0,
        const Column(verticalDirection: VerticalDirection.up, children: <Widget>[rows]): 0,
        const Column(children: <Widget>[]): 0,
        const Row(children: <Widget>[rows]): 0,
        const Padding(padding: EdgeInsets.only(top: 8), child: rows): 0,
        const SizedBox(child: rows): 0,
        card: 0,
        header: 0,
        const _Forward(rows): 12,
      };
      table.forEach((Widget w, double inset) => expect(auraTopInsetOf(w, aura), inset, reason: '$w'));
      expect(auraTopInsetOf(rows, AuraThemeData.compose(density: AuraDensity.compact)), 12);
    });
  });

  group('the slot reaches only the top of a stacker child', () {
    Future<AuraSectionHeaderSlot?> slotUnder(
      WidgetTester tester,
      Widget Function(Widget probe) around,
    ) async {
      _probes.clear();
      // A fresh key each time, so the probe builds anew under every wrapper.
      await pumpAura(
        tester,
        AuraSectionHeaderSlotScope(key: UniqueKey(), first: false, above: 12, child: around(const _Probe())),
      );
      expect(_probes, hasLength(1));
      return _probes.single.slot;
    }

    testWidgets('through what keeps the top', (WidgetTester tester) async {
      for (final Widget Function(Widget) around in <Widget Function(Widget)>[
        (Widget p) => p,
        (Widget p) => _Composed(child: p),
        (Widget p) => Semantics(container: true, child: p),
        (Widget p) => GestureDetector(onTap: () {}, child: p),
        (Widget p) => DecoratedBox(decoration: const BoxDecoration(), child: p),
        (Widget p) => ConstrainedBox(constraints: const BoxConstraints(minHeight: 44), child: p),
        (Widget p) => Padding(padding: const EdgeInsetsDirectional.only(start: 20, bottom: 8), child: p),
        (Widget p) => Column(children: <Widget>[p, const SizedBox(height: 10)]),
        (Widget p) => Column(
          children: <Widget>[
            Flexible(child: p),
            const SizedBox(height: 10),
          ],
        ),
        (Widget p) => AuraSectionHeaderContentInsetScope(inset: 12, child: p),
        (Widget p) => AuraPartScope(
          child: AuraPart(id: 'label', child: p),
        ),
      ]) {
        expect(await slotUnder(tester, around), (first: false, above: 12.0));
      }
    });

    testWidgets('not past what moves it', (WidgetTester tester) async {
      for (final Widget Function(Widget) around in <Widget Function(Widget)>[
        (Widget p) => Padding(padding: const EdgeInsets.all(20), child: p),
        (Widget p) => Column(children: <Widget>[const SizedBox(height: 10), p]),
        (Widget p) => Column(mainAxisAlignment: MainAxisAlignment.end, children: <Widget>[p]),
        (Widget p) => Column(verticalDirection: VerticalDirection.up, children: <Widget>[p]),
        (Widget p) => Row(children: <Widget>[p]),
        (Widget p) => Stack(children: <Widget>[p]),
        (Widget p) => Align(alignment: AlignmentDirectional.topStart, child: p),
        (Widget p) => SizedBox(
          width: 200,
          child: Padding(padding: const EdgeInsets.only(top: 4), child: p),
        ),
      ]) {
        expect(await slotUnder(tester, around), isNull);
      }
      _probes.clear();
      await pumpAura(tester, const _Probe());
      expect(_probes.single.slot, isNull, reason: 'no stacker at all');
    });

    testWidgets('the nearest scope answers, and a new slot reaches the reader', (WidgetTester tester) async {
      Widget tree(double above) => AuraSectionHeaderSlotScope(
        first: true,
        above: 0,
        child: AuraSectionHeaderSlotScope(first: false, above: above, child: const _Probe()),
      );
      _probes.clear();
      await pumpAura(tester, tree(12));
      await pumpAura(tester, tree(33));
      expect(
        <AuraSectionHeaderSlot?>[for (final _Seen s in _probes) s.slot],
        <AuraSectionHeaderSlot>[(first: false, above: 12), (first: false, above: 33)],
      );
    });
  });

  testWidgets('the stacker: slots, gaps only after content, the inset of what follows a header', (
    WidgetTester tester,
  ) async {
    final List<int> asked = <int>[];
    final List<Widget> wrapped = <Widget>[];
    const List<Widget> children = <Widget>[
      _Probe(id: 'card'),
      _Probe(id: 'h1', header: true),
      _Probe(id: 'rows', inset: 12),
      _Probe(id: 'h2', header: true),
      _Probe(id: 'h3', header: true),
      _Probe(id: 'card 2'),
      _Probe(id: 'h4', header: true),
    ];
    final List<Widget> laid = auraStackWithSectionHeaders(
      children: children,
      aura: AuraThemeData.compose(),
      opener: (first: false, above: 5),
      gapAfter: (int i) {
        asked.add(i);
        return (widget: const SizedBox(height: 7), height: 7);
      },
      wrap: (Widget scoped, Widget child) {
        wrapped.add(child);
        return scoped;
      },
    );
    expect(asked, <int>[0, 2, 5], reason: 'no gap after a header');
    expect(laid, hasLength(children.length + 3));
    expect(wrapped, children);

    _probes.clear();
    await pumpAura(tester, Column(children: laid));
    // Each probe's slot, and the content inset it was told.
    expect(
      <String, (AuraSectionHeaderSlot?, double)>{for (final _Seen s in _probes) s.id: (s.slot, s.inset)},
      <String, (AuraSectionHeaderSlot?, double)>{
        'card': ((first: false, above: 5), 0),
        'h1': ((first: false, above: 7), 12),
        'rows': ((first: true, above: 0), 0),
        'h2': ((first: false, above: 7), 0),
        'h3': ((first: true, above: 0), 0),
        'card 2': ((first: true, above: 0), 0),
        'h4': ((first: false, above: 7), 0),
      },
    );
    expect(find.byType(AuraSectionHeaderContentInsetScope), findsOneWidget, reason: 'left out when 0');
  });

  testWidgets('a keyed child keeps its state when another comes in above it', (WidgetTester tester) async {
    List<Widget> stack(List<Widget> children) => auraStackWithSectionHeaders(
      children: children,
      aura: AuraThemeData.compose(),
      opener: (first: true, above: 0),
      gapAfter: (int i) => (widget: const SizedBox(height: 12), height: 12),
      wrap: (Widget scoped, Widget child) => scoped,
    );
    const Widget kept = _Kept(key: ValueKey<String>('kept'));
    await pumpAura(tester, Column(children: stack(const <Widget>[kept])));
    final State before = tester.state(find.byType(_Kept));
    await pumpAura(tester, Column(children: stack(const <Widget>[SizedBox(height: 20), kept])));
    expect(tester.state(find.byType(_Kept)), same(before));
  });

  testWidgets('content inset is 0 with no scope; the centred-actions scope is there or not', (
    WidgetTester tester,
  ) async {
    _probes.clear();
    await pumpAura(tester, const _Probe());
    expect(_probes.single.inset, 0);
    expect(_probes.single.centred, isFalse);
    _probes.clear();
    await pumpAura(tester, const AuraSectionHeaderCenteredActionsScope(child: _Probe()));
    expect(_probes.single.centred, isTrue);
  });
}

// ---------------------------------------------------------------------------------------------
// Probes.

typedef _Seen = ({String id, AuraSectionHeaderSlot? slot, double inset, bool centred});

/// What each probe saw, in build order.
final List<_Seen> _probes = <_Seen>[];

/// Records the slot, content inset and centred-actions scope it sees. Optionally a header or
/// content with a top inset, for the stacker.
class _Probe extends StatelessWidget implements AuraSectionHeaderMarker, AuraTopInsetMarker {
  const _Probe({this.id = 'probe', this.header = false, this.inset = 0});

  final String id;
  final bool header;
  final double inset;

  @override
  bool get isSectionHeader => header;

  @override
  double topInset(AuraThemeData aura) => inset;

  @override
  Widget build(BuildContext context) {
    _probes.add((
      id: id,
      slot: auraSectionHeaderSlotOf(context),
      inset: AuraSectionHeaderContentInsetScope.of(context),
      centred: AuraSectionHeaderCenteredActionsScope.of(context),
    ));
    return const SizedBox(width: 10, height: 10);
  }
}

class _Composed extends StatelessWidget {
  const _Composed({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => child;
}

/// Forwards both markers to its child, as a full-bleed wrapper does.
class _Forward extends StatelessWidget implements AuraSectionHeaderMarker, AuraTopInsetMarker {
  const _Forward(this.child);

  final Widget child;

  @override
  bool get isSectionHeader => auraIsSectionHeader(child);

  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(child, aura);

  @override
  Widget build(BuildContext context) => child;
}

class _Kept extends StatefulWidget {
  const _Kept({super.key});

  @override
  State<_Kept> createState() => _KeptState();
}

class _KeptState extends State<_Kept> {
  @override
  Widget build(BuildContext context) => const SizedBox(height: 10);
}

/// Pumps [page] under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget page, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
}) async {
  return pumpAuraParts(
    tester,
    page,
    density: density,
    textScale: textScale,
    direction: direction,
    size: const Size(480, 1200),
  );
}

// ---------------------------------------------------------------------------------------------
// The specimen's variants, as packages/aura_gallery/lib/specimens/section_header_scope.dart draws
// them: the real components on a small page column.

const List<String> _variants = <String>[
  'after-content',
  'over-a-card',
  'new-topic',
  'section-line',
  'heading-after-heading',
  'top-of-a-group',
];

Widget _variant(String variant) => switch (variant) {
  'over-a-card' => _Page(<Widget>[
    _heading('Reminders'),
    _card('Car service', 'Booked for Thursday at 9:00.', part: 'below'),
  ]),
  'new-topic' => _Page(<Widget>[
    _card('This week', 'Four things planned, one still to book.', part: 'above'),
    _heading('Next week', main: true),
    _rows(_nextWeek, part: 'below'),
  ]),
  'section-line' => _Page(sectioned: true, <Widget>[
    AuraPart(
      id: 'above',
      child: AuraGroup(header: _heading('Today', main: true), children: <Widget>[_rows(_today)]),
    ).fullBleed(),
    AuraGroup(
      header: _heading('Tomorrow', main: true),
      children: <Widget>[_rows(_tomorrow, part: 'below')],
    ).fullBleed(),
  ]),
  'heading-after-heading' => _Page(<Widget>[
    _heading('This month', main: true),
    _heading('Bills'),
    _rows(_bills, part: 'below'),
  ]),
  'top-of-a-group' => _Page(<Widget>[
    _card('Spending', 'You are on track this month.', part: 'above'),
    AuraGroup(
      header: _heading('Recent activity'),
      children: <Widget>[_rows(_activity, part: 'below')],
    ).fullBleed(),
  ]),
  _ => _Page(<Widget>[
    _card('Spending', 'You are on track this month.', part: 'above'),
    _heading('Recent activity'),
    _rows(_activity, part: 'below'),
  ]),
};

const List<_Item> _activity = <_Item>[('Groceries', 'Today', '42.10'), ('Bus pass', 'Monday', '25.00')];
const List<_Item> _bills = <_Item>[('Rent', 'Due on the 1st', '950.00'), ('Phone', 'Paid', '30.00')];
const List<_Item> _today = <_Item>[
  ('Dentist', 'Main Street clinic', '9:30'),
  ('Yoga', 'Community hall', '18:00'),
];
const List<_Item> _tomorrow = <_Item>[
  ('Car service', 'City garage', '8:00'),
  ('Call the bank', 'About the new card', '11:00'),
];
const List<_Item> _nextWeek = <_Item>[
  ('Book club', 'Library, room 2', 'Tue'),
  ('Swimming', 'Leisure centre', 'Thu'),
];

typedef _Item = (String, String, String);

const double _pageWidth = 360;
const double _ruleWidth = 1;

double _related(AuraSpacing s) => s.related;
double _grouped(AuraSpacing s) => s.grouped;
double _sectioned(AuraSpacing s) => s.sectioned;

AuraSectionHeader _heading(String label, {bool main = false}) =>
    AuraSectionHeader(label: label, level: main ? AuraSectionHeaderLevel.h2 : AuraSectionHeaderLevel.h3);

Widget _card(String title, String line, {String? part}) {
  final Widget card = AuraCard(
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[Text(title), Text(line)],
    ),
  );
  return part == null ? card : AuraPart(id: part, child: card);
}

Widget _rows(List<_Item> items, {String? part}) {
  final Widget list = Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: <Widget>[
      for (final (int i, (String t, String sub, String v)) in items.indexed)
        AuraListRow(title: t, subtitle: sub, right: v, last: i == items.length - 1),
    ],
  );
  return AuraFullBleed(child: part == null ? list : _NamedList(part, list));
}

class _NamedList extends StatelessWidget implements AuraTopInsetMarker {
  const _NamedList(this.part, this.list);

  final String part;
  final Widget list;

  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(list, aura);

  @override
  Widget build(BuildContext context) => AuraPart(id: part, child: list);
}

Widget Function(Widget, Widget) _gutter(AuraSpacing s) =>
    (Widget scoped, Widget child) => child is AuraFullBleed || auraIsBareSectionHeader(child)
    ? scoped
    : Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
        child: scoped,
      );

class _Page extends StatelessWidget {
  const _Page(this.children, {this.sectioned = false});

  final List<Widget> children;
  final bool sectioned;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    AuraStackGap gap(int _) => sectioned
        ? (
            widget: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                SizedBox(height: _sectioned(s) - _related(s)),
                AuraPart(
                  id: 'rule',
                  child: SizedBox(
                    height: _ruleWidth,
                    child: ColoredBox(color: aura.colors.hairlines.lineStrong),
                  ),
                ),
                SizedBox(height: _related(s)),
              ],
            ),
            height: _sectioned(s) + _ruleWidth,
          )
        : (widget: SizedBox(height: _related(s)), height: _related(s));
    return SizedBox(
      width: _pageWidth,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: auraStackWithSectionHeaders(
          children: children,
          aura: aura,
          opener: (first: true, above: 0),
          gapAfter: gap,
          wrap: _gutter(s),
        ),
      ),
    );
  }
}
