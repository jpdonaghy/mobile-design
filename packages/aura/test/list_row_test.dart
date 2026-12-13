import 'dart:typed_data';

import 'support/aura_tester.dart';

/// A 1 x 1 clear PNG: a real picture for the image well.
final Uint8List _pixel = Uint8List.fromList(<int>[
  0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, //
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, //
  0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00, //
  0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, //
  0x42, 0x60, 0x82,
]);

/// A phone's width: rows are full width.
const double _width = 390;

/// The specimen's variants, in its order, one record each.
List<Widget> _variants({VoidCallback? onTap = noop}) => <Widget>[
  AuraListRow(
    icon: AuraIconName.bank,
    title: 'Direct deposit',
    subtitle: 'Checking ••4821',
    right: r'$3,737.00',
    rightSub: 'May 12',
    onTap: onTap,
  ),
  AuraListRow(
    dateBlock: const AuraDateBlock(dow: 'Fri', date: 12),
    title: 'Pay statement',
    subtitle: 'Mar 1 to Mar 15',
    right: r'$2,140.18',
    rightSub: 'Paid',
    onTap: onTap,
  ),
  AuraListRow(
    icon: AuraIconName.wallet,
    title: 'Rainy day fund',
    subtitle: 'Tap to add a deposit',
    rightValue: 4280,
    rightFormatter: _dollars,
    rightSub: 'Saved',
    showChevron: false,
    onTap: onTap,
  ),
  const AuraListRow(icon: AuraIconName.folder, bareIcon: true, groupTitle: true, title: 'Tax documents'),
  AuraListRow(nested: true, rail: true, title: 'Year-end tax form', subtitle: 'Ready', onTap: onTap),
  AuraListRow(nested: true, rail: true, title: 'Withholding choices', onTap: onTap, last: true),
  AuraListRow(
    icon: AuraIconName.doc,
    title: 'Year-end tax form',
    titleBadge: const AuraBadge(label: 'Ready', tone: AuraBadgeTone.success),
    subtitle: 'For last year',
    meta: 'Added Jan 28',
    trailing: const AuraBadge(label: 'PDF'),
    onTap: onTap,
  ),
  AuraListRow(
    icon: AuraIconName.search,
    title: 'Pay schedule and payslips',
    titleMatch: 'pay',
    subtitle: 'Settings',
    quietTitle: true,
    onTap: onTap,
  ),
  const AuraListRow(
    icon: AuraIconName.receipt,
    title: 'Federal income tax',
    subtitle: 'This pay period',
    right: r'$412.50',
    last: true,
  ),
];

Widget _column(List<Widget> rows) => SizedBox(
  width: _width,
  child: Column(mainAxisSize: MainAxisSize.min, children: rows),
);

/// Pumps [row] at a phone's width under a part scope and returns where its parts landed.
Future<AuraPartRegistry> _pump(
  WidgetTester tester,
  Widget row, {
  AuraDensity density = auraDefaultDensity,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  Size size = sheetSize,
}) async {
  return pumpAuraParts(
    tester,
    SizedBox(width: _width, child: row),
    density: density,
    textScale: textScale,
    direction: direction,
    size: size,
  );
}

void main() {
  goldens('list-row', () {
    Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
        AuraShownState(pressed: pressed, focused: focused, child: child);
    // At rest, pressed, focused.
    return sheet(<List<Widget>>[
      <Widget>[
        _column(_variants()),
        _column(<Widget>[for (final Widget r in _variants()) held(r, pressed: true)]),
        _column(<Widget>[for (final Widget r in _variants()) held(r, focused: true)]),
      ],
    ]);
  }, size: const Size(1290, 840));

  group('sizes, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);

      testWidgets('${density.name}: one line is rowH tall, with padScreen and s3 round it', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          const AuraListRow(title: 'Direct deposit', right: r'$3,737.00', onTap: noop),
          density: density,
        );
        final Rect row = parts['row-surface'], text = parts['text-column'];
        expect(row.height, spacing.rowH);
        expect(row.width, _width);
        expect(text.left - row.left, spacing.padScreen, reason: 'start padding');
        expect(row.right - parts['chevron'].right, spacing.padScreen, reason: 'end padding');
        expect(parts['chevron'].center.dy, row.center.dy);
        expect(text.center.dy, row.center.dy, reason: 'centred in the row');
        expect(parts['bottom-hairline'].height, 1);
        expect(parts['bottom-hairline'].width, _width, reason: 'full width, no inset');
        expect(parts['bottom-hairline'].top, row.bottom);
      });

      testWidgets('${density.name}: a taller row grows by s3 above and below', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          const AuraListRow(
            icon: AuraIconName.bank,
            title: 'Direct deposit',
            subtitle: 'Checking ••4821',
            right: r'$3,737.00',
            rightSub: 'May 12',
            onTap: noop,
          ),
          density: density,
        );
        final Rect row = parts['row-surface'], text = parts['text-column'];
        expect(text.top - row.top, 12);
        expect(row.bottom - text.bottom, 12);
      });

      testWidgets('${density.name}: contained has no side padding', (WidgetTester tester) async {
        final AuraPartRegistry parts = await _pump(
          tester,
          const AuraListRow(icon: AuraIconName.bank, title: 'Direct deposit', onTap: noop, contained: true),
          density: density,
        );
        expect(parts['leading-slot'].left, parts['row-surface'].left);
        expect(parts['chevron'].right, parts['row-surface'].right);
      });

      testWidgets('${density.name}: nested aligns under a bare-icon title, rail on its glyph', (
        WidgetTester tester,
      ) async {
        final AuraPartRegistry parent = await _pump(
          tester,
          const AuraListRow(icon: AuraIconName.folder, bareIcon: true, groupTitle: true, title: 'Tax documents'),
          density: density,
        );
        final double parentTitle = parent['title'].left - parent['row-surface'].left;
        final double parentGlyph = parent['leading-slot'].center.dx - parent['row-surface'].left;
        expect(parentTitle, spacing.padScreen + 18 + 8);

        final AuraPartRegistry child = await _pump(
          tester,
          const AuraListRow(nested: true, rail: true, title: 'Year-end tax form', onTap: noop),
          density: density,
        );
        final Rect row = child['row-surface'], rail = child['rail'];
        expect(child['title'].left - row.left, parentTitle, reason: 'gutter + 26');
        expect(rail.width, 1);
        expect(rail.left - row.left, spacing.padScreen + 9 - 0.5);
        expect(rail.center.dx - row.left, parentGlyph);
        expect(rail.top, row.top);
        expect(rail.bottom, row.bottom + 1, reason: 'down through the hairline');
      });
    }
  });

  testWidgets('the leading well is 40 square, s3 from the text', (WidgetTester tester) async {
    for (final AuraListRow row in <AuraListRow>[
      const AuraListRow(icon: AuraIconName.bank, title: 'Direct deposit'),
      const AuraListRow(svgAsset: 'icons/bank.svg', title: 'Direct deposit'),
      AuraListRow(image: MemoryImage(_pixel), title: 'Direct deposit'),
    ]) {
      final AuraPartRegistry parts = await _pump(tester, row);
      expect(parts['leading-slot'].size, const Size.square(40));
      expect(parts['text-column'].left - parts['leading-slot'].right, 12);
      expect(parts['leading-slot'].center.dy, parts['row-surface'].center.dy);
    }
  });

  testWidgets('a date block keeps its own size, s3 from the text', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraListRow(dateBlock: AuraDateBlock(dow: 'Fri', date: 12), title: 'Pay statement'),
    );
    expect(parts['leading-slot'].size, const Size(48, 50));
    expect(parts['text-column'].left - parts['leading-slot'].right, 12);
  });

  testWidgets('a bare icon rides the first title line, 8 from the title', (WidgetTester tester) async {
    for (final double scale in <double>[1, 1.3, 2]) {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraListRow(
          icon: AuraIconName.folder,
          bareIcon: true,
          title: 'Tax documents and every form from the last few years',
          subtitle: 'Twelve files',
        ),
        textScale: scale,
      );
      final Rect glyph = parts['leading-slot'], title = parts['title'];
      expect(glyph.width, 18);
      expect(glyph.height, moreOrLessEquals(24 * scale), reason: 'one title line at this text size');
      expect(glyph.top, title.top);
      expect(title.left - glyph.right, 8);
    }
  });

  testWidgets('end gaps: text to value, value to trailing, trailing to chevron are s2', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraListRow(
        title: 'Year-end tax form',
        right: r'$12.00',
        rightSub: 'Fee',
        trailing: AuraBadge(label: 'PDF'),
        onTap: noop,
      ),
    );
    final Rect end = parts['right-column'], trailing = parts['trailing'], chevron = parts['chevron'];
    expect(end.left - parts['text-column'].right, 8);
    expect(trailing.left - end.right, 8);
    expect(chevron.left - trailing.right, 8);
    expect(chevron.size, const Size.square(26));
    expect(parts['right-value'].right, end.right, reason: 'the value is end-aligned');
    expect(parts['right-sub'].right, end.right);
    expect(parts['right-sub'].top - parts['right-value'].bottom, 1);
  });

  testWidgets('text gaps: subtitle 1, badge 8, meta 4, title badge 8 across', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraListRow(
        title: 'Tax form',
        titleBadge: AuraBadge(label: 'Ready'),
        subtitle: 'For last year',
        badge: AuraBadge(label: 'New'),
        meta: 'Added Jan 28',
      ),
    );
    final Rect title = parts['title'];
    expect(parts['title-badge'].left - title.right, 8);
    expect(parts['title-badge'].center.dy, title.center.dy);
    expect(parts['subtitle'].top - title.bottom, 1);
    expect(parts['badge'].top - parts['subtitle'].bottom, 8);
    expect(parts['meta'].top - parts['badge'].bottom, 4);
  });

  testWidgets('a long title drops its badge under it, s1 below', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraListRow(
        title: 'Year-end tax form for every job you held last year',
        titleBadge: AuraBadge(label: 'Ready'),
      ),
    );
    expect(parts['title-badge'].top - parts['title'].bottom, 4);
    expect(parts['title-badge'].left, parts['title'].left);
  });

  testWidgets('a hidden chevron can keep its 26 + s2', (WidgetTester tester) async {
    final double shown = (await _pump(
      tester,
      const AuraListRow(title: 'Direct deposit', right: r'$3,737.00', onTap: noop),
    ))['right-column'].right;
    final AuraPartRegistry reserved = await _pump(
      tester,
      const AuraListRow(
        title: 'Direct deposit',
        right: r'$3,737.00',
        onTap: noop,
        showChevron: false,
        reserveChevronSpace: true,
      ),
    );
    expect(reserved.rectOf('chevron'), isNull);
    expect(reserved['right-column'].right, shown);
    final AuraPartRegistry hidden = await _pump(
      tester,
      const AuraListRow(title: 'Direct deposit', right: r'$3,737.00', onTap: noop, showChevron: false),
    );
    expect(hidden['right-column'].right, shown + 26 + 8);
  });

  testWidgets('last: no hairline, and the rail stops at the middle', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraListRow(nested: true, rail: true, title: 'Withholding choices', onTap: noop, last: true),
    );
    expect(parts.rectOf('bottom-hairline'), isNull);
    expect(parts['rail'].top, parts['row-surface'].top);
    expect(parts['rail'].height, parts['row-surface'].height / 2);
    final AuraPartRegistry quiet = await _pump(
      tester,
      const AuraListRow(title: 'Withholding choices', showDivider: false),
    );
    expect(quiet.rectOf('bottom-hairline'), isNull);
  });

  testWidgets('right to left: padding, value and chevron mirror', (WidgetTester tester) async {
    final AuraPartRegistry parts = await _pump(
      tester,
      const AuraListRow(
        icon: AuraIconName.bank,
        title: 'Direct deposit',
        right: r'$3,737.00',
        onTap: noop,
      ),
      direction: TextDirection.rtl,
    );
    final Rect row = parts['row-surface'];
    expect(row.right - parts['leading-slot'].right, 20);
    expect(parts['chevron'].left - row.left, 20);
    expect(parts['right-column'].left - parts['chevron'].right, 8);
    expect(parts['text-column'].left - parts['right-column'].right, 8);
  });

  testWidgets('from 150% text the end column moves under the text', (WidgetTester tester) async {
    for (final double scale in <double>[1.5, 2]) {
      final AuraPartRegistry parts = await _pump(
        tester,
        const AuraListRow(
          icon: AuraIconName.bank,
          title: 'Direct deposit',
          subtitle: 'Checking ••4821',
          right: r'$3,737.00',
          rightSub: 'May 12',
          trailing: AuraBadge(label: 'New'),
          onTap: noop,
        ),
        textScale: scale,
        size: const Size(640, 720),
      );
      final Rect text = parts['text-column'], end = parts['right-column'];
      expect(end.top - text.bottom, 1);
      expect(end.left, text.left, reason: 'start-aligned under the text');
      expect(parts['right-value'].left, end.left);
      expect(parts['trailing'].left - end.right, 8);
      expect(parts['row-surface'].bottom - end.bottom, greaterThanOrEqualTo(12));
      expect(tester.takeException(), isNull);
    }
    final AuraPartRegistry below = await _pump(
      tester,
      const AuraListRow(title: 'Direct deposit', right: r'$3,737.00'),
      textScale: 1.49,
    );
    expect(below['right-column'].left, greaterThan(below['text-column'].right));
  });

  testWidgets('at 200% text nothing clips or overflows', (WidgetTester tester) async {
    await _pump(
      tester,
      _column(_variants()),
      textScale: 2,
      size: const Size(640, 2400),
    );
    expect(tester.takeException(), isNull);
  });
}

/// Dollars and cents with a comma every three digits, as the gallery's specimen draws the amount.
String _dollars(num value) {
  final String fixed = value.abs().toStringAsFixed(2);
  final String whole = fixed.substring(0, fixed.length - 3);
  final StringBuffer out = StringBuffer(value < 0 ? r'-$' : r'$');
  for (int i = 0; i < whole.length; i++) {
    if (i > 0 && (whole.length - i) % 3 == 0) out.write(',');
    out.write(whole[i]);
  }
  return '$out${fixed.substring(fixed.length - 3)}';
}
