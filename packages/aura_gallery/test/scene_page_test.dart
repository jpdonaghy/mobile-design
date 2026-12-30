import 'package:aura/aura.dart';
import 'package:aura_gallery/src/scene.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('material changes preserve the screen and its bars above scrolled content', (tester) async {
    final scroll = ScrollController();
    addTearDown(scroll.dispose);
    final hits = <String>[];
    Widget target(String id, double height) => SceneSlot(
      id: id,
      child: GestureDetector(
        key: ValueKey(id),
        behavior: HitTestBehavior.opaque,
        onTap: () => hits.add(id),
        child: SizedBox(height: height),
      ),
    );

    final scene = Scene(
      id: 'sample',
      name: 'Sample',
      slots: const [
        (id: 'top', component: 'top-nav'),
        (id: 'row', component: 'card'),
        (id: 'bar', component: 'nav-pill'),
      ],
      live: const ['top', 'row', 'bar'],
      builder: (_) => ScenePage(
        top: target('top', 73),
        page: AuraScreen(controller: scroll, padTop: 7, children: [target('row', 900)]),
        bar: target('bar', 51),
      ),
    );
    const size = Size(360, 560);
    Future<void> show(AuraMaterial material) => tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(size: size),
        child: Directionality(
          textDirection: TextDirection.rtl,
          child: AuraTheme(
            data: AuraThemeData.compose(material: material),
            child: Center(
              child: SizedBox.fromSize(size: size, child: SceneView(scene: scene, screen: size)),
            ),
          ),
        ),
      ),
    );

    await show(AuraMaterial.flat);
    await tester.pumpAndSettle();
    final page = find.byType(ScenePage);
    final pictured = find.descendant(of: page, matching: find.byType(AuraGlassPictured));
    final content = tester.element(find.byType(AuraScreen));
    final viewport = tester.getRect(page);
    final row = find.byKey(const ValueKey('row'));
    expect(tester.getTopLeft(row).dy, viewport.top + 80);
    scroll.jumpTo(100);
    await tester.pumpAndSettle();
    // Moving a keyed screen between the Column and Stack can replace its
    // ScrollPosition. The screen and the visible content must stay put.
    final rowTop = tester.getTopLeft(row).dy;
    expect(rowTop, viewport.top - 20);

    for (final material in [AuraMaterial.glass, AuraMaterial.flat]) {
      await show(material);
      expect(tester.element(find.byType(AuraScreen)), same(content));
      expect(scroll.offset, 100);
      expect(tester.getTopLeft(row).dy, rowTop);
      expect(tester.getRect(pictured).top, viewport.top + (material == AuraMaterial.flat ? 73 : 0));
      expect(tester.getRect(pictured).bottom, viewport.bottom);
      expect(tester.getRect(find.byKey(const ValueKey('bar'))).bottom, viewport.bottom);
      await tester.tapAt(viewport.topCenter + const Offset(0, 60));
      await tester.tapAt(viewport.center);
      await tester.tapAt(viewport.bottomCenter - const Offset(0, 20));
      await tester.pumpAndSettle();
      expect(hits, ['top', 'row', 'bar']);
      hits.clear();
    }
  });
}
