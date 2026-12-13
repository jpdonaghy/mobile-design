import 'support/aura_tester.dart';

Widget _footer(String variant, {VoidCallback? onPressed = noop}) {
  final Widget f = switch (variant) {
    'with-icon' => AuraSectionFooter(
      label: 'Download statement',
      leadingIcon: AuraIconName.download,
      onPressed: onPressed,
    ),
    'with-metadata' => AuraSectionFooter(
      label: 'Download statement',
      leadingIcon: AuraIconName.download,
      trailingMetadata: 'PDF',
      onPressed: onPressed,
    ),
    'long-metadata' => AuraSectionFooter(
      label: 'Download statement',
      leadingIcon: AuraIconName.download,
      trailingMetadata: 'PDF, 2.4 MB',
      onPressed: onPressed,
    ),
    _ => AuraSectionFooter(label: 'See all activity', onPressed: onPressed),
  };
  return SizedBox(width: variant == 'long-metadata' ? 220 : 320, child: f);
}

const List<String> _variants = <String>['action', 'with-icon', 'with-metadata', 'long-metadata'];

void main() {
  goldens('section_footer', () {
    return sheet(<List<Widget>>[
      <Widget>[for (final String v in _variants) _footer(v)],
      <Widget>[
        for (final String v in _variants) AuraShownState(hovered: true, child: _footer(v)),
      ],
      <Widget>[
        for (final String v in _variants) AuraShownState(pressed: true, child: _footer(v)),
      ],
      <Widget>[for (final String v in _variants) _footer(v, onPressed: null)],
    ]);
  }, size: const Size(760, 700));

  testWidgets('the action keeps a 48 tall tap area and the label sits 12 before the gutter', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _footer('with-metadata'));
    final Rect hit = parts.rectOf('hit-area')!, icon = parts.rectOf('leading-icon')!;
    final Rect row = tester.getRect(find.byType(AuraSectionFooter));
    expect(hit.height, 48);
    expect(hit.left, row.left - 12, reason: 'translated toward the start');
    expect(icon.left - hit.left, 8, reason: 'inner padding, start');
    expect(parts.rectOf('label')!.left - icon.right, 4, reason: 'icon to label');
    expect(icon.size, const Size.square(18));
  });

  testWidgets('metadata sits at the end on one line', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _footer('with-metadata'));
    final Rect row = tester.getRect(find.byType(AuraSectionFooter));
    final Rect meta = parts.rectOf('trailing-metadata')!;
    expect(meta.right, row.right);
    expect(meta.center.dy, closeTo(parts.rectOf('hit-area')!.center.dy, 0.5));
  });

  testWidgets('metadata that does not fit wraps below, end-aligned, 4 apart', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _footer('long-metadata'));
    final Rect row = tester.getRect(find.byType(AuraSectionFooter));
    final Rect meta = parts.rectOf('trailing-metadata')!;
    expect(meta.right, row.right);
    expect(meta.top - parts.rectOf('hit-area')!.bottom, 4);
  });

  testWidgets('right to left: the action moves to the right and the offset flips', (tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _footer('with-metadata'),
      direction: TextDirection.rtl,
    );
    final Rect row = tester.getRect(find.byType(AuraSectionFooter));
    expect(parts.rectOf('hit-area')!.right, row.right + 12);
    expect(parts.rectOf('trailing-metadata')!.left, row.left);
  });

  testWidgets('at 200% text nothing throws', (tester) async {
    await pumpAuraParts(tester, _footer('with-metadata'), textScale: 2);
    expect(tester.takeException(), isNull);
  });

  testWidgets('disabled announces a disabled button', (tester) async {
    await pumpAuraParts(tester, _footer('with-icon', onPressed: null));
    final SemanticsHandle h = tester.ensureSemantics();
    expect(
      tester.getSemantics(find.bySemanticsLabel('Download statement')),
      matchesSemantics(label: 'Download statement', hasEnabledState: true, isButton: true),
    );
    h.dispose();
  });
}
