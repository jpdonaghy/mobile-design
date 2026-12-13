import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants({VoidCallback? onPressed = noop}) => <Widget>[
  AuraTextButton(label: 'Edit', onPressed: onPressed),
  AuraTextButton(label: 'Skip', emphasis: AuraTextButtonEmphasis.ink, onPressed: onPressed),
  AuraTextButton(label: 'Options', emphasis: AuraTextButtonEmphasis.muted, onPressed: onPressed),
  AuraTextButton(label: 'Sign out', emphasis: AuraTextButtonEmphasis.destructive, onPressed: onPressed),
  AuraTextButton(label: 'See all', trailingIcon: AuraIconName.chevron, onPressed: onPressed),
  AuraTextButton(label: 'Terms of use', underline: true, onPressed: onPressed),
  AuraTextButton.iconOnly(icon: AuraIconName.more, semanticsLabel: 'More options', onPressed: onPressed),
];

Future<AuraPartRegistry> _pump(WidgetTester tester, Widget button) =>
    pumpAuraParts(tester, Center(child: button));

void main() {
  goldens('text_button', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget b in _variants()) held(b, hovered: true)],
      <Widget>[for (final Widget b in _variants()) held(b, pressed: true)],
      _variants(onPressed: null),
    ];
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(640, 640));

  testWidgets('label form: 32 tall, 8 side padding, 4 gap, 18 icon, 48 tap area', (tester) async {
    final parts = await _pump(
      tester,
      AuraTextButton(label: 'See all', trailingIcon: AuraIconName.chevron, onPressed: noop),
    );
    final content = parts['padded-content'], label = parts['label'], icon = parts['trailing-icon'];
    expect(content.height, 32);
    expect(label.left - content.left, 8);
    expect(content.right - icon.right, 8);
    expect(icon.left - label.right, 4);
    expect(icon.size, const Size.square(18));
    expect(parts['hit-area'].height, 48);
    expect(parts['hit-area'].center, content.center);
  });

  testWidgets('muted is 28 tall', (tester) async {
    final parts = await _pump(
      tester,
      AuraTextButton(label: 'Options', emphasis: AuraTextButtonEmphasis.muted, onPressed: noop),
    );
    expect(parts['padded-content'].height, 28);
  });

  testWidgets('icon-only: 36 box, 20 glyph; sized adds 8', (tester) async {
    var parts = await _pump(
      tester,
      AuraTextButton.iconOnly(icon: AuraIconName.more, semanticsLabel: 'More', onPressed: noop),
    );
    expect(parts['padded-content'].size, const Size.square(36));
    expect(parts['icon'].size, const Size.square(20));
    parts = await _pump(
      tester,
      AuraTextButton.iconOnly(icon: AuraIconName.more, semanticsLabel: 'More', size: 32, onPressed: noop),
    );
    expect(parts['padded-content'].size, const Size.square(40));
  });

  testWidgets('minimum tap target is 44; baseline pins to the bottom', (tester) async {
    var parts = await _pump(
      tester,
      AuraTextButton(label: 'Edit', tapTarget: AuraTapTarget.minimum, onPressed: noop),
    );
    expect(parts['hit-area'].height, 44);
    parts = await _pump(tester, AuraTextButton(label: 'Edit', alignToBaseline: true, onPressed: noop));
    expect(parts['hit-area'].bottom, parts['padded-content'].bottom);
  });

  testWidgets('semantics: one button label; disabled is announced', (tester) async {
    final handle = tester.ensureSemantics();
    await _pump(tester, AuraTextButton(label: 'Edit', onPressed: null));
    expect(
      tester.getSemantics(find.bySemanticsLabel('Edit')),
      matchesSemantics(
        label: 'Edit',
        isButton: true,
        hasEnabledState: true,
        isEnabled: false,
        size: const Size(48, 48),
      ),
    );
    handle.dispose();
  });

  testWidgets('a tap calls onPressed', (tester) async {
    int taps = 0;
    await _pump(tester, AuraTextButton(label: 'Edit', onPressed: () => taps++));
    await tester.tap(find.text('Edit'));
    expect(taps, 1);
  });
}
