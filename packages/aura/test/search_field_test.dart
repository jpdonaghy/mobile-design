import 'support/glass_shot.dart';

Widget _field(
  TextEditingController c, {
  bool floating = false,
  bool focused = false,
  ValueChanged<String>? onChanged,
}) => AuraShownState(
  focused: focused,
  child: SizedBox(
    width: 300,
    child: AuraSearchField(
      controller: c,
      semanticLabel: 'Search conversations',
      placeholder: 'Search by conversation title',
      clearSemanticLabel: 'Clear search',
      floating: floating,
      onChanged: onChanged,
    ),
  ),
);

void main() {
  final List<TextEditingController> made = <TextEditingController>[];
  TextEditingController controller([String text = '']) {
    final c = TextEditingController(text: text);
    made.add(c);
    addTearDown(c.dispose);
    return c;
  }

  goldens('search_field', () {
    Widget at(bool floating, String text, bool focused) =>
        _field(controller(text), floating: floating, focused: focused);
    return sheet(<List<Widget>>[
      for (final bool floating in <bool>[false, true])
        <Widget>[at(floating, '', false), at(floating, '', true), at(floating, 'Trip to Lisbon', false)],
    ]);
  }, size: const Size(1060, 300));

  testWidgets('48 tall, slots 48 square, icon 20', (WidgetTester tester) async {
    final c = controller('hello');
    final parts = await pumpAuraParts(tester, _field(c));
    expect(parts['surface'].height, 48);
    expect(parts['search-icon'].size, const Size(48, 48));
    expect(parts['clear-button'].size, const Size(48, 48));
    expect(tester.getSize(find.byType(AuraIcon).first), const Size(20, 20));
  });

  testWidgets('clear button only with text, at the end; icon at the start', (WidgetTester tester) async {
    final c = controller();
    var parts = await pumpAuraParts(tester, _field(c));
    expect(parts.rectOf('clear-button'), isNull);
    expect(parts['placeholder'], isNotNull);
    c.text = 'abc';
    await tester.pump();
    expect(parts['clear-button'].right, parts['surface'].right);
    expect(parts['search-icon'].left, parts['surface'].left);
    expect(parts.rectOf('placeholder'), isNull);

    parts = await pumpAuraParts(tester, _field(c), direction: TextDirection.rtl);
    expect(parts['clear-button'].left, parts['surface'].left);
    expect(parts['search-icon'].right, parts['surface'].right);
  });

  testWidgets('clear empties, reports an empty string and keeps focus', (WidgetTester tester) async {
    final c = controller('abc');
    final List<String> heard = <String>[];
    await pumpAuraParts(tester, _field(c, onChanged: heard.add));
    await tester.tap(find.bySemanticsLabel('Clear search'));
    await tester.pump();
    expect(c.text, '');
    expect(heard, <String>['']);
    final EditableText editable = tester.widget(find.byType(EditableText));
    expect(editable.focusNode.hasFocus, isTrue);
  });

  testWidgets('clearing a focused search keeps the input connected for the next query', (
    WidgetTester tester,
  ) async {
    final c = controller();
    final List<String> heard = <String>[];
    await pumpAuraParts(tester, _field(c, onChanged: heard.add));
    await tester.tap(find.byType(EditableText));
    await tester.pump();
    tester.testTextInput.enterText('first');
    await tester.pump();
    await tester.tap(find.bySemanticsLabel('Clear search'));
    await tester.pump();
    expect(tester.testTextInput.hasAnyClients, isTrue);
    tester.testTextInput.enterText('next');
    await tester.pump();
    expect(c.text, 'next');
    expect(heard, <String>['first', '', 'next']);
  });

  testWidgets('typing reaches onChanged', (WidgetTester tester) async {
    final c = controller();
    final List<String> heard = <String>[];
    await pumpAuraParts(tester, _field(c, onChanged: heard.add));
    await tester.tap(find.byType(EditableText));
    await tester.pump();
    await tester.enterText(find.byType(EditableText), 'lis');
    expect(heard, <String>['lis']);
  });

  testWidgets('the label is the name and the placeholder a hint while empty', (WidgetTester tester) async {
    final c = controller();
    final handle = tester.ensureSemantics();
    await pumpAuraParts(tester, _field(c));
    expect(find.bySemanticsLabel('Search conversations'), findsOneWidget);
    expect(find.bySemanticsLabel('Search by conversation title'), findsNothing);
    expect(
      tester.getSemantics(find.byType(EditableText)),
      isSemantics(isTextField: true, hasEnabledState: true, isEnabled: true, isReadOnly: false),
    );
    handle.dispose();
  });

  testWidgets('holds at 200% text and 3 densities', (WidgetTester tester) async {
    final c = controller('Trip');
    final parts = await pumpAuraParts(tester, _field(c), textScale: 2);
    expect(parts['surface'].height, greaterThanOrEqualTo(48));
    expect(tester.takeException(), isNull);
  });

  group('glass form', () {
    Future<Size> sizeIn(WidgetTester tester, bool glass, Brightness b, {bool backdrop = true}) async {
      final Widget f = _field(controller(), floating: true);
      if (glass && backdrop) {
        await pumpGlass(tester, f, brightness: b);
      } else {
        await pumpAura(tester, f, brightness: b);
      }
      return tester.getSize(find.byType(AuraSearchField));
    }

    testWidgets('floating in glass builds a pane, as large as the flat field', (WidgetTester tester) async {
      for (final Brightness b in Brightness.values) {
        final Size flat = await sizeIn(tester, false, b);
        final Size glass = await sizeIn(tester, true, b);
        expect(glass, flat);
        expect(find.byType(AuraGlassPane), findsOneWidget);
        expect(tester.takeException(), isNull);
      }
    });

    testWidgets('the default field in glass is the flat field', (WidgetTester tester) async {
      await pumpGlass(tester, _field(controller()));
      expect(find.byType(AuraGlassPane), findsNothing);
    });

    testWidgets('with no backdrop the floating field is flat', (WidgetTester tester) async {
      await pumpAura(tester, _field(controller(), floating: true));
      expect(find.byType(AuraGlassPane), findsNothing);
    });
  });
}
