// What a component test needs, and nothing more. A test is usually three lines plus its checks:
//
//   import 'support/aura_tester.dart';
//
//   void main() {
//     goldens('button', () => sheet([[/* variants at rest */], [/* the same, pressed */]]));
//     testWidgets('48 tall', (tester) async {
//       await pumpAura(tester, const AuraButton(label: 'Save', onPressed: noop));
//       expect(tester.getSize(find.byType(AuraButton)).height, 48);
//     });
//   }
//
// `goldens` writes `goldens/<id>_light.png` and `goldens/<id>_dark.png` beside the test
// (`flutter test --update-goldens` to accept a change). Every pump loads the package's bundled
// face and the icon font first, so goldens show real letters and real glyphs. Shadows in a golden
// are drawn soft, as they are on a device (`withRealShadows`).
//
// Also here: `pumpAuraParts` (a pump that returns where the named parts landed, read as
// `parts['label']`), `expectSameParts` (two widgets, the same named parts in the same boxes:
// choosing never moves anything), `noop` (the callback of a control a test only needs enabled) and
// `showKeyboardFocus` (draw focus whatever was used last).
library;

import 'package:aura/aura.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';

export 'package:aura/aura.dart';
export 'package:flutter/widgets.dart';
export 'package:flutter_test/flutter_test.dart';

/// The surface a sheet is drawn on, in logical pixels, unless a test asks for another.
const Size sheetSize = Size(640, 480);

const Key _surfaceKey = ValueKey<String>('aura-test-surface');

/// The whole surface: what a golden captures.
final Finder surface = find.byKey(_surfaceKey);

/// Pumps [child] under [AuraTheme], centred on a [size] surface painted `surfaces.paper`, at
/// device pixel ratio 1. Every axis of the theme, the text scale, the reading direction and
/// reduced motion can be set; the defaults are the default composition.
Future<void> pumpAura(
  WidgetTester tester,
  Widget child, {
  Brightness brightness = Brightness.light,
  AuraPalette palette = auraDefaultPalette,
  AuraDensity density = auraDefaultDensity,
  AuraRadiusScale radius = auraDefaultRadius,
  AuraCardStyle card = auraDefaultCardStyle,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
  Size size = sheetSize,
}) async {
  await tester.runAsync(loadAuraFonts);
  tester.view
    ..physicalSize = size
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);

  final theme = AuraThemeData.compose(
    brightness: brightness,
    palette: palette,
    density: density,
    radius: radius,
    card: card,
  );
  await tester.pumpWidget(
    MediaQuery(
      data: MediaQueryData(
        size: size,
        textScaler: TextScaler.linear(textScale),
        disableAnimations: reduceMotion,
        platformBrightness: brightness,
      ),
      child: Directionality(
        textDirection: direction,
        child: AuraTheme(
          data: theme,
          child: DefaultTextStyle(
            style: theme.typography.body.copyWith(color: theme.colors.ink.primary),
            child: RepaintBoundary(
              key: _surfaceKey,
              child: ColoredBox(
                color: theme.colors.surfaces.paper,
                child: Center(child: child),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/// Does nothing: the callback of a control a test only needs enabled.
void noop() {}

/// [pumpAura] under a part scope. Returns where the parts landed, so a test reads a piece's box
/// by the name its spec's Anatomy gives it: `parts['label'].height`. Takes what [pumpAura] takes.
Future<AuraPartRegistry> pumpAuraParts(
  WidgetTester tester,
  Widget child, {
  Brightness brightness = Brightness.light,
  AuraPalette palette = auraDefaultPalette,
  AuraDensity density = auraDefaultDensity,
  AuraRadiusScale radius = auraDefaultRadius,
  AuraCardStyle card = auraDefaultCardStyle,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
  Size size = sheetSize,
}) async {
  final AuraPartRegistry parts = AuraPartRegistry();
  addTearDown(parts.dispose);
  await pumpAura(
    tester,
    AuraPartScope(registry: parts, child: child),
    brightness: brightness,
    palette: palette,
    density: density,
    radius: radius,
    card: card,
    textScale: textScale,
    direction: direction,
    reduceMotion: reduceMotion,
    size: size,
  );
  return parts;
}

/// Pumps [a], records where each of [parts] landed, pumps [b], and expects every one in the same
/// box: choosing, focusing or pressing never moves a part. A failure names the part and both
/// boxes. Takes what [pumpAuraParts] takes.
Future<void> expectSameParts(
  WidgetTester tester,
  Widget a,
  Widget b,
  List<String> parts, {
  Brightness brightness = Brightness.light,
  AuraPalette palette = auraDefaultPalette,
  AuraDensity density = auraDefaultDensity,
  AuraRadiusScale radius = auraDefaultRadius,
  AuraCardStyle card = auraDefaultCardStyle,
  double textScale = 1,
  TextDirection direction = TextDirection.ltr,
  bool reduceMotion = false,
  Size size = sheetSize,
}) async {
  Future<Map<String, Rect>> boxes(Widget child) async {
    final AuraPartRegistry registry = await pumpAuraParts(
      tester,
      child,
      brightness: brightness,
      palette: palette,
      density: density,
      radius: radius,
      card: card,
      textScale: textScale,
      direction: direction,
      reduceMotion: reduceMotion,
      size: size,
    );
    return <String, Rect>{for (final String part in parts) part: registry[part]};
  }

  final Map<String, Rect> before = await boxes(a);
  final Map<String, Rect> after = await boxes(b);
  for (final String part in parts) {
    if (before[part] != after[part]) {
      fail('part "$part" moved: ${before[part]} became ${after[part]}');
    }
  }
}

/// A part's box by its id. A test that names a part nothing drew fails here, with the id.
extension AuraPartRects on AuraPartRegistry {
  Rect operator [](String id) => rectOf(id) ?? (throw TestFailure('no part "$id" was drawn'));
}

/// A page where Tab moves focus as it does in an app: the app's own shortcuts and actions, and
/// a place outside the Tab order that holds the focus first, so the first Tab lands on the first
/// control in [child]. A new [key] starts again from the top.
Widget tabPage(Widget child, {Key? key}) => Shortcuts(
  key: key,
  shortcuts: WidgetsApp.defaultShortcuts,
  child: Actions(
    actions: WidgetsApp.defaultActions,
    child: Focus(autofocus: true, skipTraversal: true, child: child),
  ),
);

/// Draws keyboard focus for the rest of this test, whatever was last used. Focus is otherwise
/// drawn only after a key (focus-and-keyboard.md, When focus is shown).
void showKeyboardFocus() {
  FocusManager.instance.highlightStrategy = FocusHighlightStrategy.alwaysTraditional;
  addTearDown(() => FocusManager.instance.highlightStrategy = FocusHighlightStrategy.automatic);
}

/// Lays variants out for a golden: one row per list, items start-aligned with even gaps, rows
/// wrapping rather than overflowing when the text is large.
Widget sheet(List<List<Widget>> rows, {double gap = 24}) => Padding(
  padding: EdgeInsets.all(gap),
  child: Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    spacing: gap,
    children: <Widget>[
      for (final row in rows)
        Wrap(spacing: gap, runSpacing: gap, crossAxisAlignment: WrapCrossAlignment.center, children: row),
    ],
  ),
);

/// Registers two golden tests for component [id]: the sheet [build] returns, drawn in light and
/// in dark, compared with `goldens/<id>_light.png` and `goldens/<id>_dark.png`.
void goldens(String id, Widget Function() build, {Size size = sheetSize}) {
  for (final brightness in Brightness.values) {
    testWidgets('$id golden, ${brightness.name}', (WidgetTester tester) async {
      await withRealShadows(() async {
        await pumpAura(tester, build(), brightness: brightness, size: size);
        await expectGolden(id, brightness);
      });
    });
  }
}

/// Runs [body] with shadows drawn soft, as people see them. A Flutter test draws every shadow
/// as a flat block unless told otherwise, which makes a lifted surface look stepped in a golden.
/// A test that pumps its own golden sheet wraps the pump and the comparison in this.
Future<void> withRealShadows(Future<void> Function() body) async {
  debugDisableShadows = false;
  try {
    await body();
  } finally {
    debugDisableShadows = true;
  }
}

/// Compares the surface with `goldens/<id>_<brightness>.png` beside the test. A hyphen in an id
/// is an underscore in the file name, as everywhere else, whichever way the test spells it.
Future<void> expectGolden(String id, Brightness brightness) =>
    expectLater(surface, matchesGoldenFile('goldens/${id.replaceAll('-', '_')}_${brightness.name}.png'));

Future<void>? _fonts;

/// Registers the face package:aura bundles, under the family name the theme draws in, and the
/// icon font, which the test engine does not load on its own (without it `AuraIcon` draws
/// boxes). Safe to call more than once; [pumpAura] calls it.
Future<void> loadAuraFonts() => _fonts ??= Future.wait(<Future<void>>[
  (FontLoader(AuraThemeData.bundledFontFamily)..addFont(rootBundle.load('fonts/figtree/figtree.ttf'))).load(),
  (FontLoader('MaterialIcons')..addFont(rootBundle.load('fonts/MaterialIcons-Regular.otf'))).load(),
]);
