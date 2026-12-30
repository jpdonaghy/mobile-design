import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

// Keep this in its own isolate. Other glass tests preload the shader.
void main() {
  testWidgets('a cold pane waits for its shader before taking the page', (tester) async {
    final picture = AuraGlassPicture();
    addTearDown(picture.dispose);
    final theme = AuraThemeData.compose(material: AuraMaterial.glass);
    await tester.pumpWidget(
      Directionality(
        textDirection: TextDirection.ltr,
        child: AuraTheme(
          data: theme,
          child: Center(
            child: SizedBox(
              width: 80,
              height: 40,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  AuraGlassPictured(
                    picture: picture,
                    child: ColoredBox(color: theme.colors.surfaces.paper),
                  ),
                  AuraGlassBackdrop.picture(
                    picture: picture,
                    child: AuraGlassPane(
                      radius: 20,
                      tint: theme.colors.surfaces.surface2,
                      surface: theme.colors.surfaces.paper,
                      child: const SizedBox.expand(),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
    expect(picture.version, 0, reason: 'the flat stand-in never samples the page');
    await tester.pumpAndSettle();
    expect(picture.version, greaterThan(0), reason: 'the loaded pane reads the current page');
    await tester.pumpWidget(const SizedBox.shrink());
    await tester.pump(const Duration(seconds: 1));
  });
}
