import 'support/aura_tester.dart';

void _noop(AuraChipRailItem item) {}

const List<AuraChipRailItem> _prompts = <AuraChipRailItem>[
  AuraChipRailItem(label: 'Why is my pay lower?', icon: AuraIconName.spark),
  AuraChipRailItem(label: 'Set up direct deposit', icon: AuraIconName.spark),
  AuraChipRailItem(label: 'Show last month', icon: AuraIconName.spark),
  AuraChipRailItem(label: 'Download my statement', icon: AuraIconName.spark),
];

Widget _rail({
  String? kicker = 'Try asking',
  AuraChipVariant variant = AuraChipVariant.defaultStyle,
  ValueChanged<AuraChipRailItem>? onTap = _noop,
  double width = 360,
}) => SizedBox(
  width: width,
  child: AuraChipRail(kicker: kicker, items: _prompts, variant: variant, onTap: onTap),
);

void main() {
  goldens('chip_rail', () {
    return sheet(<List<Widget>>[
      <Widget>[_rail(), _rail(kicker: null)],
      <Widget>[_rail(variant: AuraChipVariant.prompt), _rail(onTap: null)],
    ]);
  }, size: const Size(840, 640));

  for (final AuraDensity density in AuraDensity.values) {
    testWidgets('gutters and gaps, ${density.name}', (WidgetTester tester) async {
      final AuraSpacing spacing = AuraSpacing.of(density);
      final AuraPartRegistry parts = await pumpAuraParts(tester, _rail(), density: density);
      final Rect outer = parts.rectOf('outer-padding')!;
      final Rect kicker = parts.rectOf('kicker')!;
      final Rect chips = parts.rectOf('chips')!;
      expect(kicker.left - outer.left, spacing.padScreen);
      expect(outer.right - chips.right, spacing.padScreen);
      expect(kicker.top - outer.top, 8);
      expect(outer.bottom - chips.bottom, 8);
      expect(chips.top - kicker.bottom, 8);
    });
  }

  testWidgets('chips are 44 tall, spaced 8, and wrap with their tap areas touching', (WidgetTester tester) async {
    await pumpAuraParts(tester, _rail(width: 520));
    final List<Rect> boxes = <Rect>[
      for (final Element e in find.byType(AuraChip).evaluate()) tester.getRect(find.byWidget(e.widget)),
    ];
    expect(boxes.length, 4);
    for (final Rect r in boxes) {
      expect(r.height, 44);
    }
    expect(boxes[1].left - boxes[0].right, 8);
    final Rect last = boxes.last;
    expect(last.top, greaterThan(boxes.first.top), reason: 'the set wraps onto a second line');
    final double firstLineBottom = boxes
        .where((Rect r) => r.top == boxes.first.top)
        .map((Rect r) => r.bottom)
        .reduce((double a, double b) => a > b ? a : b);
    expect(last.top - firstLineBottom, 0, reason: 'rows of 32 pills in 44 boxes: the pills are 12 apart');
  });

  testWidgets('a tap reports its item; null makes chips display-only', (WidgetTester tester) async {
    AuraChipRailItem? tapped;
    await pumpAuraParts(tester, _rail(onTap: (AuraChipRailItem i) => tapped = i));
    await tester.tap(find.text('Show last month'));
    expect(tapped, _prompts[2]);
    await pumpAuraParts(tester, _rail(onTap: null));
    expect(find.byType(AuraPressable), findsNothing);
  });

  testWidgets('right to left: chips flow from the right', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _rail(), direction: TextDirection.rtl);
    final Rect outer = parts.rectOf('outer-padding')!;
    expect(outer.right - parts.rectOf('kicker')!.right, 20);
    final Rect first = tester.getRect(find.byType(AuraChip).first);
    expect(outer.right - first.right, 20);
  });

  testWidgets('at 200% text nothing overflows', (WidgetTester tester) async {
    await pumpAuraParts(tester, _rail(), textScale: 2);
    expect(tester.takeException(), isNull);
  });
}
