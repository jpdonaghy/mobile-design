import 'support/aura_tester.dart';

const List<AuraSelectionOption<String>> _opts = <AuraSelectionOption<String>>[
  AuraSelectionOption(value: 'a', label: 'The price'),
  AuraSelectionOption(value: 'b', label: 'How fast it arrives'),
  AuraSelectionOption(value: 'c', label: 'The service I got'),
  AuraSelectionOption(value: 'd', label: 'The range on offer'),
];

void _noop(Set<String> _) {}

AuraCheckboxGroup<String> _group(Set<String> chosen, {ValueChanged<Set<String>>? onChanged = _noop}) =>
    AuraCheckboxGroup<String>(
      options: _opts,
      selectedValues: chosen,
      maxSelections: 2,
      maximumReachedAnnouncement: 'Maximum of 2 reasons selected',
      onChanged: onChanged,
    );

Widget _field(Widget child, {String? error}) =>
    AuraFieldScope(label: 'Reasons', containerless: true, errorText: error, child: child);

void main() {
  goldens('checkbox_group', () {
    Widget col(Widget w) => SizedBox(width: 360, child: w);
    return sheet(<List<Widget>>[
      <Widget>[
        col(_field(_group(<String>{}))),
        col(_field(_group(<String>{'b'}))),
        col(_field(_group(<String>{'a', 'c'}))),
        col(_field(_group(<String>{}), error: 'Pick at least one reason.')),
        col(_field(_group(<String>{'b'}, onChanged: null))),
      ],
    ]);
  }, size: const Size(1950, 340));

  testWidgets('dimensions: rows, hairlines, message padding', (WidgetTester tester) async {
    final AuraPartRegistry parts = AuraPartRegistry();
    addTearDown(parts.dispose);
    await pumpAura(
      tester,
      AuraPartScope(registry: parts, child: SizedBox(width: 360, child: _field(_group(<String>{'a', 'c'})))),
    );
    final AuraSpacing s = AuraSpacing.of(auraDefaultDensity);
    expect(parts.rectOf('group')!.height, 4 * s.rowH + 3 + 4 + 20);
    expect(parts.rectOf('hairline')!.height, 1);
    expect(parts.rectOf('message')!.left - parts.rectOf('group')!.left, s.padScreen);
    expect(parts.rectOf('message')!.top - parts.rectOf('rows')!.bottom, s.s1);
  });

  testWidgets('logic: source order, bound, disabled rows', (WidgetTester tester) async {
    final List<Set<String>> got = <Set<String>>[];
    await pumpAura(tester, _field(_group(<String>{'c'}, onChanged: got.add)));
    await tester.tap(find.text('The price'));
    expect(got.single.toList(), <String>['a', 'c']);
    expect(() => got.single.add('z'), throwsUnsupportedError);
    got.clear();
    await pumpAura(tester, _field(_group(<String>{'a', 'c'}, onChanged: got.add)));
    expect(find.text('Maximum of 2 reasons selected'), findsOneWidget);
    await tester.tap(find.text('How fast it arrives'));
    expect(got, isEmpty);
    await tester.tap(find.text('The price'));
    expect(got.single.toList(), <String>['c']);
    await pumpAura(tester, _field(_group(<String>{'a'})));
    expect(find.text('Maximum of 2 reasons selected'), findsNothing);
  });
}
