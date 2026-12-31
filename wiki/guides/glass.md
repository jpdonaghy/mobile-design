[Aura wiki](../index.md) · [Flutter package](../reference/flutter.md) · [Shared primitives](../reference/primitives.md)

# Glass performance in custom Flutter components

If your app uses Aura widgets, update your local Aura dependency to a revision containing the [backdrop recording](../../packages/aura/lib/src/components/glass/lens.dart) and [rail cache](../../packages/aura/lib/src/components/glass/lens_scene.dart) changes and rebuild. Existing glass widgets use them automatically. **Pausing capture is a separate choice for a host that keeps hidden pages mounted.** The Gallery's web renderer and view pool are independent of these Flutter changes.

## Choose what to reuse

Import `package:aura/aura.dart`. The [glass exports](../../packages/aura/lib/src/components/glass/glass.dart) expose the widgets below. `LensPictures` and `LensSceneCache` are implementation details. If your component draws its own glass, move the glass drawing to these primitives to pick up the optimizations.

| Your component | Use | Keep in your component |
|---|---|---|
| A floating bar or menu | [`AuraGlassPane`](../../packages/aura/lib/src/components/glass/pane.dart) over a declared backdrop | Shape, tint and content |
| One selection moving between equal slots | [`AuraLensTrack`](../../packages/aura/lib/src/components/glass/lens_track.dart), as in [Segmented control](../../packages/aura/lib/src/components/segmented_control/segmented_control_glass.dart) | Slot labels, selection, geometry and `paintOption` |
| A handle with custom travel or multiple thumbs | [`AuraLensField`](../../packages/aura/lib/src/components/glass/lens_field.dart), as in [Range picker](../../packages/aura/lib/src/components/range_picker/range_picker_glass.dart) | Lens positions, gestures, snapping, focus, semantics and `paintBeneath` |

Follow the [material rules](../../specs/foundations/glass.md#where-it-goes) and [primitive contract](../../specs/components/00-primitives/glass.md). Read `AuraGlass.of(context)` **inside** the backdrop. Use `form.pane` for a floating surface and `form.lenses` for a moving selection. Keep the flat selection when lenses are disabled. A pane can still be opaque or outlined for accessibility. A selection in the page flow can have a lens on a flat rail.

## First use

Update the Aura dependency and rebuild the app, including its shader assets. Existing panes, tracks and lens fields pick up the [smaller lens shader](../../packages/aura/shaders/liquid_lens.frag) automatically. The [Dart painter](../../packages/aura/lib/src/components/glass/lens.dart) and shader share a new internal uniform layout. Ship them together. Public APIs, theme tokens and motion are unchanged.

For a custom selection, provide `paintOption` to [`AuraLensTrack`](../../packages/aura/lib/src/components/glass/lens_track.dart) as [Segmented control](../../packages/aura/lib/src/components/segmented_control/segmented_control_glass.dart) does. The track clips and fades the selected label over the lens. You can omit a separate foreground texture. With a custom shader, check whether its inputs ever contain pixels before removing any texture. Keep both black and white evaluations when the background is unknown so the surface beneath can show through.

Aura loads the shader on demand. A temporary flat pane skips page capture while the shader loads. Once ready, the glass reads the current page. The flat fallback remains available if loading fails. No startup changes are required.

When the next screen is certain to use Glass, you can start `AuraGlass.load()` during existing setup after the Flutter binding is initialized. The [Gallery entry point](../../packages/aura_gallery/lib/main.dart) does this during font registration for a live Stage opening in Glass. It lets the screen render while the request is in flight. Other screens keep the on-demand behavior.

Measure the first frame containing glass, screen readiness and the first tap separately on a target device. A fallback can be ready before the glass. Loading the asset does not guarantee the GPU has compiled every drawing operation. Keep the normal fallback for a slow or unavailable asset and avoid hidden warm-up draws. See the [Chrome measurement procedure](quality.md#measure-the-first-glass-frame).

When every thumb in an [`AuraLensField`](../../packages/aura/lib/src/components/glass/lens_field.dart) is fully frosted and unlit on a flat rail, the field can skip recording the backdrop. It still draws with the same shader and mask. The first partly open thumb needs the current picture, even before the rail changes size. For custom fields, keep `paintBeneath` free of state changes and update the content key while closed too. Change a label with the field closed and open a second thumb slightly. Check the new label through the lens. Glass rails and partly transparent resting thumbs continue to capture their backgrounds.

### Web hosts and custom effects

The Gallery's scheduling changes are specific to its web host. Existing components need no migration. Flutter web hosts can use the renderer's own worker on a [compatible origin](../reference/gallery.md#rendering-on-a-worker). Keep the same scene resolution and motion settings on both rendering paths. Reuse the mounted page during appearance changes so a floating header can move without discarding scroll state or the backdrop layer.

If you own a WebGL effect, [Afterlight](../../site/lib/afterlight/renderer.ts) shows how to use the [Gallery program helper](../../site/lib/gl-programs.ts). Submit the requested programs together, share identical shader stages within the context and start independent work such as geometry or artwork preparation. Check the batch before the first uniform lookup or draw. Release it when the surface is disposed and rebuild after a context loss. A link failure must still reach the original fallback. This overlaps real work with compilation. A driver that is still busy at first use can block.

Run `node --test tools/gl-programs.test.mjs tools/afterlight.test.mjs` in the repository. Then [measure material changes](quality.md#measure-component-interactions) with and without isolation and confirm the same pixels, scroll offset and selection on return. Check the first visit separately from repeat changes.

## Keep the right pixels fresh

Aura records the backdrop drawing commands once per capture and replays them for the sharp, soft and far images at the same resolution. During a press or selection change, the lens can redraw its contents while the glass rail reuses the page behind it. Keep paint callbacks free of side effects. Their call count can change.

For a custom two-option filter, give each layer its own inputs.

| What changed | What to update |
|---|---|
| The painter behind the control | Set [`AuraGlassBackdrop.token`](../../packages/aura/lib/src/components/glass/backdrop.dart) to a value such as `(artworkRevision, scrollOffset, backgroundColor)`. A pictured widget page already tracks its own picture version. |
| Text or icons painted on the rail | Set [`AuraLensTrackLook.contentKey`](../../packages/aura/lib/src/components/glass/lens_scene.dart) to the values the painter reads. Include any custom state that changes its output. |
| Only the active slot | Update `AuraLensTrack.selected`. Aura tracks this separately. Leave the backdrop token alone. |

For example, use the following value for `contentKey` when the painter reads two labels, a base text style including the resting ink, two other inks and the current text settings.

```dart
Object filterKey(BuildContext context, String first, String second,
    TextStyle style, Color throughInk, Color selectedInk) {
  return (first, second, style, throughInk, selectedInk,
      MediaQuery.textScalerOf(context), Directionality.of(context));
}
```

Equal inputs should yield equal keys. A fresh `Object()` on every build defeats reuse. A constant key or a list mutated in place can leave old text visible through the lens. Aura tracks sampling position, size, device pixel ratio and glass tokens itself.

## Pause a retained page

For an ordinary visible page, use `AuraGlassHost(page: page, floating: bar)`. It owns the picture and captures only while glass listens. If your app keeps inactive tabs mounted, use the [picture API](../../packages/aura/lib/src/components/glass/picture.dart) to control capture. The example below wraps one tab in a bounded area. Pass `visible: true` while any part of that page is visible, including during transitions.

```dart
import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

class RetainedGlassPage extends StatefulWidget {
  const RetainedGlassPage({
    super.key, required this.visible, required this.page, required this.floating,
  });

  final bool visible;
  final Widget page;
  final Widget floating;

  @override
  State<RetainedGlassPage> createState() => _RetainedGlassPageState();
}

class _RetainedGlassPageState extends State<RetainedGlassPage> {
  late final _picture = AuraGlassPicture()..paused = !widget.visible;

  @override
  void didUpdateWidget(RetainedGlassPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    _picture.paused = !widget.visible;
  }

  @override
  Widget build(BuildContext context) => Visibility(
    visible: widget.visible,
    maintainState: true,
    child: Stack(fit: StackFit.expand, children: [
      AuraGlassPictured(picture: _picture, child: widget.page),
      AuraGlassBackdrop.picture(picture: _picture, child: widget.floating),
    ]),
  );

  @override
  void dispose() {
    _picture.dispose();
    super.dispose();
  }
}
```

Keep the floating control outside the captured subtree so it never samples itself. Use one picture per page. Pausing stops captures and pending late checks. A change while paused is remembered and sampled on return when glass is listening. If a host resumes during a post-frame callback, Aura can capture the freshly painted layer immediately. A settled page needs no new capture. The flag controls picture capture only. The host owns visibility and animation policy.

## Verify the result

1. Press, drag and switch slots. Change a label, the text scale and the theme. Check both the resting rail and the text seen through the moving lens. Scroll the background and confirm the lens follows it.
2. Hide a page while glass is listening. Check that `picture.version` stays fixed while hidden, including after a pending late check. Change the page, return and confirm the new content appears with the original selection and scroll position. See the [host test](../../packages/aura_gallery/test/scene_activity_test.dart).
3. Compare light and dark captures at the same device scale, including a fractional scale. Exercise flat material, high contrast, reduced transparency and reduced motion. The [glass tests](../../packages/aura/test/glass_test.dart) compare the three images pixel for pixel and check rail reuse and invalidation.
4. Measure first and repeat interactions in your app on a target device with the same resolution, blur and motion. [Gallery timings](quality.md#measure-component-interactions) also include browser rendering and scene loading. They cannot isolate a native widget's speedup.

Run the reference checks from the Aura repository root. The [cold-start test](../../packages/aura/test/glass_startup_test.dart) exercises the first pane without preloading the shader. For custom animated controls, also check [first-frame motion](../reference/flutter.md#first-interaction-in-custom-controls).

```sh
(cd packages/aura && ../../tools/flutter.sh test test/glass_test.dart test/glass_startup_test.dart test/switch_test.dart)
(cd packages/aura_gallery && ../../tools/flutter.sh test test/scene_activity_test.dart)
```
