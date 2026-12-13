import 'package:flutter/rendering.dart' show RenderParagraph;

import 'support/aura_tester.dart';

/// The specimen's variants, in its order.
List<Widget> _variants({VoidCallback? onPressed = noop, bool loading = false}) => <Widget>[
  AuraButton(label: 'Save changes', loading: loading, onPressed: onPressed),
  AuraButton(
    label: 'Get started',
    variant: AuraButtonVariant.inverse,
    loading: loading,
    onPressed: onPressed,
  ),
  AuraButton(label: 'Save draft', variant: AuraButtonVariant.ghost, loading: loading, onPressed: onPressed),
  AuraButton(
    label: 'Delete account',
    variant: AuraButtonVariant.destructive,
    loading: loading,
    onPressed: onPressed,
  ),
  AuraButton(label: 'Continue', icon: AuraIconName.arrowRight, loading: loading, onPressed: onPressed),
  AuraButton(label: 'Apply', size: AuraButtonSize.sm, loading: loading, onPressed: onPressed),
  AuraButton(label: 'Place order', size: AuraButtonSize.lg, loading: loading, onPressed: onPressed),
  AuraButton.iconOnly(
    icon: AuraIconName.share,
    semanticsLabel: 'Share',
    loading: loading,
    onPressed: onPressed,
  ),
];

void main() {
  goldens('button', () {
    Widget held(Widget child, {bool hovered = false, bool pressed = false, bool focused = false}) =>
        AuraShownState(hovered: hovered, pressed: pressed, focused: focused, child: child);
    final List<List<Widget>> columns = <List<Widget>>[
      _variants(),
      <Widget>[for (final Widget b in _variants()) held(b, hovered: true)],
      <Widget>[for (final Widget b in _variants()) held(b, pressed: true)],
      <Widget>[for (final Widget b in _variants()) held(b, focused: true)],
      _variants(onPressed: null),
      _variants(loading: true),
    ];
    // One row per variant: at rest, hovered, pressed, focused, unavailable, loading.
    return sheet(<List<Widget>>[
      for (int v = 0; v < columns.first.length; v++) <Widget>[for (final List<Widget> c in columns) c[v]],
    ]);
  }, size: const Size(1120, 760));

  group('sizes, in every density', () {
    for (final AuraDensity density in AuraDensity.values) {
      final AuraSpacing spacing = AuraSpacing.of(density);
      final Map<AuraButtonSize, (double height, double padX)> table = <AuraButtonSize, (double, double)>{
        AuraButtonSize.sm: (36, 12),
        AuraButtonSize.md: (spacing.controlH, 16),
        AuraButtonSize.lg: (56, 20),
      };
      for (final MapEntry<AuraButtonSize, (double, double)> row in table.entries) {
        final AuraButtonSize size = row.key;
        final (double height, double padX) = row.value;

        testWidgets('${size.name}, ${density.name}: height, paddings, gap, icon, tap area', (
          WidgetTester tester,
        ) async {
          final AuraPartRegistry parts = await pumpAuraParts(
            tester,
            AuraButton(label: 'Continue', size: size, icon: AuraIconName.arrowRight, onPressed: noop),
            density: density,
          );
          final Rect container = parts['container'], label = parts['label'], icon = parts['end-icon'];
          final Rect hit = parts['hit-area'];
          expect(container.height, height);
          expect(label.left - container.left, padX, reason: 'side padding, start');
          expect(container.right - icon.right, padX, reason: 'side padding, end');
          expect(icon.left - label.right, 8, reason: 'label to icon');
          expect(icon.size, const Size.square(18));
          expect(icon.center.dy, container.center.dy);
          expect(hit.height, height < 48 ? 48 : height, reason: 'the tap area is at least 48');
          expect(hit.center, container.center, reason: 'the shape is centred in its tap area');
        });

        testWidgets('${size.name}, ${density.name}: full width takes padCard', (WidgetTester tester) async {
          final AuraPartRegistry parts = await pumpAuraParts(
            tester,
            SizedBox(
              width: 320,
              child: AuraButton(
                label: 'Continue',
                size: size,
                icon: AuraIconName.arrowRight,
                full: true,
                onPressed: noop,
              ),
            ),
            density: density,
          );
          final Rect container = parts['container'], label = parts['label'], icon = parts['end-icon'];
          expect(container.width, 320);
          expect(label.left - container.left, spacing.padCard);
          expect(container.right - icon.right, spacing.padCard);
          expect(icon.left - label.right, 8, reason: 'the label fills the row up to the gap');
        });

        testWidgets('${size.name}, ${density.name}: icon-only circle', (WidgetTester tester) async {
          final AuraPartRegistry parts = await pumpAuraParts(
            tester,
            AuraButton.iconOnly(
              icon: AuraIconName.share,
              semanticsLabel: 'Share',
              size: size,
              onPressed: noop,
            ),
            density: density,
          );
          final Rect container = parts['container'], glyph = parts['icon'], hit = parts['hit-area'];
          expect(container.size, Size.square(height));
          expect(glyph.size, const Size.square(18));
          expect(glyph.center, container.center);
          expect(hit.size, Size.square(height < 48 ? 48 : height));
          expect(hit.center, container.center);
        });
      }
    }
  });

  testWidgets('a short small button still takes a 48 x 48 tap area', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraButton(label: 'OK', size: AuraButtonSize.sm, onPressed: noop),
    );
    expect(parts['container'].width, lessThan(48));
    expect(parts['hit-area'].size, const Size(48, 48));
    expect(parts['hit-area'].center, parts['container'].center);
  });

  testWidgets('a long label wraps and the button grows by 4 above and below', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const SizedBox(
        width: 200,
        child: AuraButton(
          label: 'Review and confirm your new payment details',
          icon: AuraIconName.arrowRight,
          onPressed: noop,
        ),
      ),
    );
    final Rect container = parts['container'], label = parts['label'];
    expect(label.height, greaterThanOrEqualTo(48), reason: 'two lines or more');
    expect(container.height, label.height + 8);
    expect(container.width, lessThanOrEqualTo(200));
    expect(parts['end-icon'].left - label.right, 8, reason: 'the label is as wide as its longest line');
    expect(tester.takeException(), isNull);
  });

  testWidgets('at 200% text nothing clips', (WidgetTester tester) async {
    for (final double width in <double>[600, 220]) {
      final AuraPartRegistry parts = await pumpAuraParts(
        tester,
        SizedBox(
          width: width,
          child: const Center(
            child: AuraButton(label: 'Save changes', icon: AuraIconName.arrowRight, onPressed: noop),
          ),
        ),
        textScale: 2,
      );
      final Rect container = parts['container'], label = parts['label'];
      expect(container.height, label.height + 8);
      expect(
        container.contains(label.topLeft) && container.contains(label.bottomRight - const Offset(1, 1)),
        isTrue,
      );
      final RenderParagraph text = tester.renderObject(find.text('Save changes'));
      expect(text.didExceedMaxLines, isFalse);
      expect(text.size.width, lessThanOrEqualTo(label.width));
      expect(tester.takeException(), isNull);
    }
  });

  group('loading keeps the width the spec keeps', () {
    Future<double> width(WidgetTester tester, Widget button) async =>
        (await pumpAuraParts(tester, button))['container'].width;

    testWidgets('with an end icon: the spinner takes the icon\'s place', (WidgetTester tester) async {
      final double idle = await width(
        tester,
        const AuraButton(label: 'Continue', icon: AuraIconName.arrowRight, onPressed: noop),
      );
      final AuraPartRegistry busy = await pumpAuraParts(
        tester,
        const AuraButton(label: 'Continue', icon: AuraIconName.arrowRight, loading: true, onPressed: noop),
      );
      expect(busy['container'].width, idle);
      expect(busy['spinner'].size, const Size.square(18));
      expect(busy.rectOf('end-icon'), isNull);
    });

    testWidgets('full: the width stays and the spinner is centred', (WidgetTester tester) async {
      final AuraPartRegistry busy = await pumpAuraParts(
        tester,
        const SizedBox(
          width: 320,
          child: AuraButton(label: 'Save changes', full: true, loading: true, onPressed: noop),
        ),
      );
      expect(busy['container'].width, 320);
      expect(busy['spinner'].center, busy['container'].center);
    });

    testWidgets('hugging with no icon: shrinks to the spinner and its padding', (WidgetTester tester) async {
      final AuraPartRegistry busy = await pumpAuraParts(
        tester,
        const AuraButton(label: 'Save changes', loading: true, onPressed: noop),
      );
      expect(busy['container'].width, 16 + 18 + 16);
      expect(busy.rectOf('label'), isNull);
    });
  });

  testWidgets('right to left: the icon sits at the other end', (WidgetTester tester) async {
    final AuraPartRegistry parts = await pumpAuraParts(
      tester,
      const AuraButton(label: 'Continue', icon: AuraIconName.arrowRight, onPressed: noop),
      direction: TextDirection.rtl,
    );
    final Rect container = parts['container'], label = parts['label'], icon = parts['end-icon'];
    expect(icon.left - container.left, 16);
    expect(label.left - icon.right, 8);
    expect(container.right - label.right, 16);
  });
}
