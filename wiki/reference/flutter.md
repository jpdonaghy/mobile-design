[Aura wiki](../index.md)

# Aura Flutter package

Paths here are relative to `packages/aura/`. See [release notes](releases.md) and [component maintenance](../guides/components.md).

Aura's Flutter reference implementation: the theme and its tokens, and a widget for each
component the specification describes. See the [specifications](specs.md) and [live gallery](gallery.md). The package is pre-release and is not published (`publish_to: 'none'`).

```dart
import 'package:aura/aura.dart';

// Register a theme above the surfaces that use it.
AuraTheme(
  data: AuraThemeData.compose(brightness: Brightness.light),
  child: Builder(
    builder: (context) {
      final aura = context.aura; // tokens: aura.colors, aura.spacing, ...
      return AuraButton(label: 'Save', onPressed: () {});
    },
  ),
)
```

`AuraThemeData.compose` takes the theme axes (palette, density, radius, card style, material and
brightness) and an optional type family. With no `AuraTheme` above it, `context.aura` falls back
to the default composition. Components read the theme and hold no literal color, size or style.

An app that uses the package needs `uses-material-design: true` in its pubspec, for the icons.

## Tests

Run from `packages/aura/`.

```sh
../../tools/flutter.sh test                     # every test
../../tools/flutter.sh test --update-goldens    # after a change to a golden is approved
```

`tools/flutter.sh` uses the SDK pinned in `./.flutter` at the repository root when there is one.
A component's test is `test/<id>_test.dart`.

## Layout

- `lib/src/tokens/` holds the generated token files. Do not edit them: `npm run tokens`, from the
  repository root, writes them from the foundation specs.
- `lib/src/theme/` holds the theme.
- `lib/src/components/<id>/` holds one widget each.
- `lib/src/components.g.dart` is the export list for the components. It is generated: run
  `node tools/exports.mjs` from the repository root after adding a component.
