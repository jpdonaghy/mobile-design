import 'support/aura_tester.dart';

/// The specimen's sheet: a row each for enabled, in error and disabled; in each, the box off, on
/// and mixed, then the circle off and on.
List<List<Widget>> _sheet() => <List<Widget>>[
  for (final (bool enabled, bool error) in <(bool, bool)>[(true, false), (true, true), (false, false)])
    <Widget>[
      for (final AuraSelectionMarkValue value in AuraSelectionMarkValue.values)
        AuraSelectionMark.box(value: value, enabled: enabled, error: error),
      for (final bool selected in <bool>[false, true])
        AuraSelectionMark.radio(selected: selected, enabled: enabled, error: error),
    ],
];

void main() {
  goldens('selection-mark', () => sheet(_sheet()), size: const Size(320, 200));

  testWidgets('the side is 22, box and circle', (WidgetTester tester) async {
    for (final Widget mark in <Widget>[
      const AuraSelectionMark.box(value: AuraSelectionMarkValue.on),
      const AuraSelectionMark.radio(selected: true),
    ]) {
      final AuraPartRegistry parts = await pumpAuraParts(tester, mark);
      expect(parts['indicator'].size, const Size.square(22));
    }
  });
}
