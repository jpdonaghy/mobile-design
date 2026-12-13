import 'support/aura_tester.dart';

List<AuraActionSheetItem<String>> _items({bool disabledLast = false}) => <AuraActionSheetItem<String>>[
  const AuraActionSheetItem<String>(id: 'download', label: 'Download PDF', icon: AuraIconName.download),
  const AuraActionSheetItem<String>(
    id: 'draft',
    label: 'Save as draft',
    subtitle: 'Finish it later from your drafts',
    icon: AuraIconName.edit,
  ),
  const AuraActionSheetItem<String>(id: 'browser', label: 'Open in browser', trailingIcon: AuraIconName.send),
  const AuraActionSheetItem<String>(
    id: 'folder',
    label: 'Blue folder',
    iconColor: Color(0xFF3B6FD4),
    icon: AuraIconName.check,
  ),
  AuraActionSheetItem<String>(
    id: 'delete',
    label: 'Delete',
    icon: AuraIconName.close,
    destructive: true,
    enabled: !disabledLast,
  ),
];

/// The rows on the surface of a sheet, at a phone's width.
Widget _surface(Widget child, {double width = 390}) => Builder(
  builder: (BuildContext context) => SizedBox(
    width: width,
    child: ColoredBox(
      color: context.aura.colors.surfaces.surface,
      child: Padding(
        padding: EdgeInsets.only(bottom: context.aura.spacing.s3),
        child: child,
      ),
    ),
  ),
);

Widget _rows({bool disabledLast = false}) => _surface(
  AuraActionSheet<String>(items: _items(disabledLast: disabledLast), onSelected: (_) {}),
);

/// The whole of it as a page sees it, drawn in place on a box for the screen: the sheet's scrim,
/// and the sheet with its title and Close over a few rows.
Widget _open() => Builder(
  builder: (BuildContext context) => SizedBox(
    width: 390,
    height: 360,
    child: Stack(
      fit: StackFit.expand,
      children: <Widget>[
        ColoredBox(color: AuraSheet.scrimOf(context)),
        AuraSheet(
          fitContent: true,
          flushBody: true,
          head: const AuraSheetHeader(title: 'Pay statement', closeSemanticLabel: 'Close', onClose: noop),
          body: <Widget>[
            AuraActionSheet<String>(
              items: <AuraActionSheetItem<String>>[_items()[0], _items()[2], _items()[4]],
              onSelected: (_) {},
            ),
          ],
        ),
      ],
    ),
  ),
);

void main() {
  // At rest, the last row off, pressed and focused; then the whole sheet. The sheet's body
  // reveals itself once, so the golden waits for it.
  for (final Brightness brightness in Brightness.values) {
    testWidgets('action_sheet golden, ${brightness.name}', (WidgetTester tester) async {
      Widget held(Widget child, {bool pressed = false, bool focused = false}) =>
          AuraShownState(pressed: pressed, focused: focused, child: child);
      await withRealShadows(() async {
        await pumpAura(
          tester,
          sheet(<List<Widget>>[
            <Widget>[_rows(), _rows(disabledLast: true)],
            <Widget>[held(_rows(), pressed: true), held(_rows(), focused: true)],
            <Widget>[_open()],
          ]),
          brightness: brightness,
          size: const Size(880, 1100),
        );
        await tester.pumpAndSettle();
        await expectGolden('action_sheet', brightness);
      });
    });
  }

  for (final AuraDensity density in AuraDensity.values) {
    final AuraSpacing spacing = AuraSpacing.of(density);
    testWidgets('rows, ${density.name}: height, padding, gaps, glyphs', (WidgetTester tester) async {
      await pumpAura(tester, _rows(), density: density, size: const Size(480, 900));
      final List<Rect> rows = <Rect>[
        for (final Element e in find.byType(AuraActionSheetRow).evaluate()) tester.getRect(find.byWidget(e.widget)),
      ];
      expect(rows, hasLength(5));
      expect(rows.first.height, spacing.rowH, reason: 'a one-line row is rowH tall');
      expect(rows.first.width, 390, reason: 'rows run the full width');
      expect(rows.first.height, greaterThanOrEqualTo(44));

      final Rect label = tester.getRect(find.text('Download PDF'));
      final Rect glyph = tester.getRect(find.byType(AuraIcon).first);
      expect(glyph.size, const Size.square(20));
      expect(glyph.left - rows.first.left, spacing.padScreen + spacing.s1, reason: 'start padding');
      expect(label.left - glyph.right, 14, reason: 'glyph to text');
      expect(glyph.center.dy, rows.first.top + spacing.s3 + 12, reason: 'on the first label line');
    });
  }

  testWidgets('dividers are 1 px and inset by padScreen', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(tester, _rows(), size: const Size(480, 900));
    final Rect divider = parts['divider'];
    final Rect row = tester.getRect(find.byType(AuraActionSheetRow).first);
    final double pad = AuraSpacing.of(auraDefaultDensity).padScreen;
    expect(divider.height, 1);
    expect(divider.left - row.left, pad);
    expect(row.right - divider.right, pad);
  });

  testWidgets('a swatch is a 36 circle and the row centres on it', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      _surface(
        const AuraActionSheet<String>(
          items: <AuraActionSheetItem<String>>[
            AuraActionSheetItem<String>(id: 'a', label: 'Blue folder', iconColor: Color(0xFF3B6FD4)),
          ],
        ),
      ),
      size: const Size(480, 900),
    );
    final Rect swatch = parts['leading'];
    final Rect row = tester.getRect(find.byType(AuraActionSheetRow));
    expect(swatch.size, const Size.square(36));
    expect(swatch.left - row.left, 24);
    expect(swatch.center.dy, row.center.dy);
    expect(row.height, 60, reason: '36 swatch and 12 above and below');
  });

  testWidgets('at 200% text nothing clips and rows grow', (WidgetTester tester) async {
    await pumpAura(tester, _rows(), textScale: 2, size: const Size(480, 900));
    expect(tester.takeException(), isNull);
    expect(tester.getSize(find.byType(AuraActionSheetRow).first).height, greaterThan(56));
  });

  testWidgets('right to left: the glyph sits at the right edge, padded', (WidgetTester tester) async {
    await pumpAura(tester, _rows(), direction: TextDirection.rtl, size: const Size(480, 900));
    final Rect row = tester.getRect(find.byType(AuraActionSheetRow).first);
    final Rect glyph = tester.getRect(find.byType(AuraIcon).first);
    expect(row.right - glyph.right, 24);
  });

  testWidgets('showAuraActionSheet: a picked row gives its id, Close gives null', (WidgetTester tester) async {
    late BuildContext host;
    await pumpAura(
      tester,
      Navigator(
        onGenerateRoute: (RouteSettings s) => PageRouteBuilder<void>(
          settings: s,
          pageBuilder: (BuildContext c, Animation<double> a, Animation<double> b) {
            host = c;
            return const SizedBox.expand();
          },
        ),
      ),
      size: const Size(480, 900),
    );

    Future<String?> pick(Finder Function() target) async {
      String? result = 'unset';
      showAuraActionSheet<String>(
        host,
        items: _items(),
        title: 'Pay statement',
        closeSemanticLabel: 'Close',
        barrierLabel: 'Close actions',
        useRootNavigator: false,
      ).then((String? v) => result = v);
      await tester.pumpAndSettle();
      expect(find.text('Pay statement'), findsOneWidget, reason: 'the title is in the head');
      await tester.tap(target());
      await tester.pumpAndSettle();
      expect(find.text('Pay statement'), findsNothing, reason: 'the sheet closed');
      return result;
    }

    expect(await pick(() => find.text('Save as draft')), 'draft');
    expect(
      await pick(() => find.descendant(of: find.byType(AuraSheetHeader), matching: find.byType(AuraPressable))),
      isNull,
    );
  });
}
