import 'package:aura/aura.dart';
import 'package:aura_gallery/src/scene.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('a paused scene settles once, then resumes measurements and glass on return', (tester) async {
    final paused = ValueNotifier<bool>(true);
    final left = ValueNotifier<double>(20);
    addTearDown(paused.dispose);
    addTearDown(left.dispose);
    final lit = <Rect?>[];
    final boxes = <Map<String, List<double>>>[];
    int builds = 0;
    int settled = 0;
    final scene = Scene(
      id: 'sample',
      name: 'Sample',
      slots: const [(id: 'item', component: 'button')],
      builder: (context) {
        builds++;
        return ValueListenableBuilder(
          valueListenable: left,
          builder: (_, x, child) => Stack(
            children: [Positioned(left: x, top: 100, child: child!)],
          ),
          child: const SceneSlot(id: 'item', child: SizedBox(width: 80, height: 48)),
        );
      },
    );
    const size = Size(400, 600);
    await tester.pumpWidget(
      MediaQuery(
        data: const MediaQueryData(size: size),
        child: Directionality(
          textDirection: TextDirection.ltr,
          child: AuraTheme(
            data: AuraThemeData.compose(),
            child: ValueListenableBuilder(
              valueListenable: paused,
              builder: (context, hidden, child) => SceneActivity(paused: hidden, child: child!),
              child: SceneView(
                scene: scene,
                screen: size,
                slot: 'item',
                onSettled: () => settled++,
                onLit: lit.add,
                onAnatomy: boxes.add,
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
    expect(settled, 1);
    expect(lit.single, isNotNull);
    expect(boxes.single, contains('item'));
    left.value = 120;
    await tester.pump();
    final picture = tester.widget<AuraGlassPictured>(find.byType(AuraGlassPictured)).picture;
    picture.addListener(() {});
    await tester.pump();
    expect(picture.version, 0);
    expect(lit, hasLength(1));
    expect(boxes, hasLength(1));

    paused.value = false;
    await tester.pump();
    expect(lit.last!.left, greaterThan(lit.first!.left));
    expect(boxes.last['item']!.first, greaterThan(boxes.first['item']!.first));
    expect(picture.version, 1, reason: 'capture the new layer on the first resumed frame');
    await tester.pump();
    expect(picture.version, 1, reason: 'a pending request cannot duplicate the resumed capture');

    // A visible page normally takes two more pictures for late changes in its layers.
    paused.value = true;
    await tester.pump();
    await tester.pump(const Duration(seconds: 1));
    expect(picture.version, 1);
    paused.value = false;
    await tester.pumpAndSettle();
    expect(picture.version, 2);
    await tester.pump(const Duration(milliseconds: 250));
    await tester.pump(const Duration(milliseconds: 700));
    expect(picture.version, 4);
    paused.value = true;
    await tester.pump();
    paused.value = false;
    await tester.pumpAndSettle();
    expect(picture.version, 4, reason: 'a settled, unchanged page needs no new picture');
    expect(builds, 1);
    expect(settled, 1);
  });
}
