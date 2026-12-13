// AuraPart: only what part.md states.
import 'package:aura/aura.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

const Color _boxColor = Color(0xFF0000FF), _labelColor = Color(0xFFFF0000), _iconColor = Color(0xFF00FF00);

/// A container (around) with a label in it, and an icon beside it.
Widget _component({VoidCallback? onLabel, VoidCallback? onBox, bool icon = true}) => Directionality(
  textDirection: TextDirection.ltr,
  child: Align(
    alignment: Alignment.topLeft,
    child: Row(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        AuraPart.around(
          id: 'container',
          // The container's own area answers taps, as a pressable surface's would.
          builder: (BuildContext context, bool drawn, Widget child) => GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onBox,
            child: DecoratedBox(
              decoration: drawn ? const BoxDecoration(color: _boxColor) : const BoxDecoration(),
              child: child,
            ),
          ),
          child: Padding(
            padding: const EdgeInsets.all(10),
            child: AuraPart(
              id: 'label',
              child: GestureDetector(
                onTap: onLabel,
                child: const SizedBox(width: 40, height: 20, child: ColoredBox(color: _labelColor)),
              ),
            ),
          ),
        ),
        if (icon)
          const AuraPart(
            id: 'icon',
            child: SizedBox(width: 16, height: 16, child: ColoredBox(color: _iconColor)),
          ),
      ],
    ),
  ),
);

/// Every part, container first, in tree order.
final Finder _parts = find.byWidgetPredicate((Widget w) => w is AuraPart);

void main() {
  testWidgets('with no scope a part adds nothing to the tree', (WidgetTester tester) async {
    await tester.pumpWidget(_component());
    // Each part's render object is its child's own: no box of the part's in between.
    expect(tester.renderObject(_parts.at(2)), isA<RenderConstrainedBox>());
    expect(tester.renderObject(_parts.first), same(tester.renderObject(find.byType(GestureDetector).first)));
  });

  testWidgets('a part the filter leaves out keeps its size and place, is not painted and not hit', (
    WidgetTester tester,
  ) async {
    var labelTaps = 0;
    await tester.pumpWidget(AuraPartScope(child: _component(onLabel: () => labelTaps++)));
    final Rect label = tester.getRect(_parts.at(1));
    final Rect icon = tester.getRect(_parts.at(2));

    await tester.pumpWidget(AuraPartScope(only: const <String>{'icon'}, child: _component(onLabel: () => labelTaps++)));
    expect(tester.getRect(_parts.at(1)), label);
    expect(tester.getRect(_parts.at(2)), icon);
    expect(tester.renderObject(_parts.at(1)), paintsNothing);
    expect(tester.renderObject(_parts.at(2)), paints..rect(color: _iconColor));
    await tester.tapAt(label.center);
    expect(labelTaps, 0);

    await tester.pumpWidget(AuraPartScope(only: const <String>{'label'}, child: _component(onLabel: () => labelTaps++)));
    await tester.tapAt(label.center);
    expect(labelTaps, 1);
  });

  testWidgets('around hides its own paint and still paints its child', (WidgetTester tester) async {
    var boxTaps = 0, labelTaps = 0;
    Widget build(Set<String> only) => AuraPartScope(
      only: only,
      child: _component(onBox: () => boxTaps++, onLabel: () => labelTaps++),
    );
    await tester.pumpWidget(build(const <String>{'label'}));
    final RenderObject container = tester.renderObject(_parts.first);
    expect(container, paints..rect(color: _labelColor));
    expect(container, isNot(paints..rect(color: _boxColor)));
    final Rect box = tester.getRect(_parts.first);
    await tester.tapAt(box.topLeft + const Offset(3, 3)); // the container's own area
    expect(boxTaps, 0);
    await tester.tapAt(tester.getCenter(_parts.at(1))); // the label inside it
    expect(labelTaps, 1);

    await tester.pumpWidget(build(const <String>{'container'}));
    expect(container, paints..rect(color: _boxColor));
    expect(container, isNot(paints..rect(color: _labelColor)));
  });

  testWidgets('a leaf seals what is under it: a part inside is not reported and not filtered', (
    WidgetTester tester,
  ) async {
    final AuraPartRegistry registry = AuraPartRegistry();
    addTearDown(registry.dispose);
    // An icon that names its own piece, used inside another component's `end-icon`.
    const Widget inner = AuraPart(
      id: 'glyph',
      child: SizedBox(width: 16, height: 16, child: ColoredBox(color: _iconColor)),
    );
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: Align(
          alignment: Alignment.topLeft,
          child: AuraPartScope(
            only: const <String>{'end-icon'},
            registry: registry,
            child: const AuraPart(id: 'end-icon', child: inner),
          ),
        ),
      ),
    );
    await tester.pump();
    expect(registry.ids, <String>['end-icon']);
    // Nothing of the part's sits between the outer piece and the inner one's child: it paints.
    expect(tester.renderObject(find.byWidget(inner)), isA<RenderConstrainedBox>());
  });

  testWidgets('the registry answers ids in paint order and rectangles, and notifies', (WidgetTester tester) async {
    final registry = AuraPartRegistry();
    addTearDown(registry.dispose);
    var notified = 0;
    registry.addListener(() => notified++);

    await tester.pumpWidget(AuraPartScope(registry: registry, child: _component(icon: false)));
    expect(registry.ids, <String>['container', 'label']);
    expect(registry.rectOf('container'), const Rect.fromLTWH(0, 0, 60, 40));
    expect(registry.rectOf('label'), const Rect.fromLTWH(10, 10, 40, 20));
    expect(registry.rectOf('icon'), isNull);
    expect(notified, 1);

    await tester.pumpWidget(AuraPartScope(registry: registry, child: _component()));
    expect(registry.ids, <String>['container', 'label', 'icon']);
    expect(registry.rectOf('icon'), const Rect.fromLTWH(60, 0, 16, 16));
    expect(notified, 2);

    await tester.pump();
    expect(notified, 2); // Nothing moved.
  });
}
