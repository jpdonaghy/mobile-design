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

For custom widgets, see [glass performance in Flutter components](../guides/glass.md). It covers which rendering improvements apply automatically, how to key a custom painter and how to pause backdrop capture for retained tabs.

## First interaction in custom controls

Update the Aura dependency and rebuild. The glass `AuraSwitch` uses the first positive interval of its spring. `AuraDatePicker` and `AuraDatePickerPanel` reuse unchanged day buttons. Existing callers need no migration. The Gallery’s view scheduling is separate.

- **Moving controls.** If you drive a spring with a Flutter `Ticker`, reset the previous elapsed time to `Duration.zero` each time you start the ticker. Its first callback can already include time since the start. Subtract the previous value, save the current value, and advance only for a positive interval. Keep your integration limit, motion tokens and reduced-motion behavior. See [the Switch ticker](../../packages/aura/lib/src/components/switch/switch_glass.dart).
- **Stationary presses.** The glass Switch also stops ticking when both springs settle under a held finger. For a custom thumb, paint the final position and openness before stopping. Restart on drag, release, cancel or a new target. Keep changing backdrops and colour animations on their own listeners. In the [Switch tests](../../packages/aura/test/switch_test.dart), a held press settles fully open, a drag moves the thumb and release closes it even when the parent declines the change.
- **Selectable grids.** Resolve each item's selection state once for the row and cell. Reuse a button only while its inputs match. The [calendar](../../packages/aura/lib/src/components/date_picker/date_picker_calendar.dart) compares the date, selection state, today flag, complete spoken label and the colour, type and geometry tokens the day uses. A material change alone leaves those inputs intact. Its handlers read the current widget when invoked, so changing a callback does not leave a stale action behind. Keep focus on the keyed cell.
- **Retained buttons.** After updating Aura, [press feedback](../../packages/aura/lib/src/components/pressable/pressable.dart) and [focus rings](../../packages/aura/lib/src/components/focus_and_keyboard/focus_and_keyboard.dart) subscribe to their interaction tokens. An unchanged button can keep its gesture and ring widgets when only the surrounding material changes. Normal `context.aura` reads still follow the entire theme, including in a custom focus builder. Keep those reads wherever your drawing uses other axes. Verify by changing material on a focused button, then changing palette during a press. See the [pressable tests](../../packages/aura/test/pressable_test.dart).

Run the [Switch](../../packages/aura/test/switch_test.dart) and [calendar](../../packages/aura/test/date_picker_panel_test.dart) checks from `packages/aura/`.

```sh
../../tools/flutter.sh test test/switch_test.dart test/date_picker_panel_test.dart
```

After a tap, the thumb should move on the first elapsed frame and settle at its original endpoint. Select a day, replace the host callback and change the spoken labels. Check that the new callback receives the date, the selected state is announced and the labels refresh. Compare [first and repeat taps](../guides/quality.md#measure-component-interactions) on your own release build as well.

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
