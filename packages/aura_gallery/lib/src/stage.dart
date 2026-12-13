// What specimens share to stand a component on a phone's screen: the screen, a navigator of its
// own for what opens over it, and the scrim an overlay brings.
import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

/// The gallery's phone screen, as `site/lib/screens.ts` has it: what a scene is drawn on when the
/// host names none, and the box a specimen stands for a screen with.
const Size phoneScreen = Size(360, 720);

/// A box that stands for a phone's screen: [child] clipped to [size], a hairline round it, and
/// paper behind it unless the child brings its own page ([paper] false).
class PhoneScreen extends StatelessWidget {
  const PhoneScreen({super.key, this.size = phoneScreen, this.paper = true, required this.child});

  final Size size;
  final bool paper;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SizedBox.fromSize(
      size: size,
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: paper ? aura.colors.surfaces.paper : null,
          border: Border.all(color: aura.colors.hairlines.line),
        ),
        child: ClipRect(child: child),
      ),
    );
  }
}

/// A navigator of its own with [page] on it, so a sheet, menu or toast opened from the page opens
/// inside the specimen. Tab past either end moves on to the page around the view.
class LocalOverlay extends StatelessWidget {
  const LocalOverlay({super.key, this.navigatorKey, required this.page});

  /// For a specimen that pushes onto the navigator itself.
  final GlobalKey<NavigatorState>? navigatorKey;

  /// Built in the route, so it opens what it opens on this navigator.
  final WidgetBuilder page;

  @override
  Widget build(BuildContext context) => AuraOverlayScope.local(
    Navigator(
      key: navigatorKey,
      routeTraversalEdgeBehavior: TraversalEdgeBehavior.parentScope,
      onGenerateInitialRoutes: (NavigatorState navigator, String name) => <Route<void>>[
        PageRouteBuilder<void>(
          pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) => page(context),
        ),
      ],
    ),
  );
}

/// The scrim an overlay drawn in place brings, as the Layers piece `scrim`. [colorOf] is the
/// real route's own, such as [AuraSheet.scrimOf], read where the scrim stands.
class Scrim extends StatelessWidget {
  const Scrim(this.colorOf, {super.key});

  final Color Function(BuildContext context) colorOf;

  @override
  Widget build(BuildContext context) => AuraPart(
    id: 'scrim',
    child: ColoredBox(color: colorOf(context)),
  );
}

/// A tap, press or close that does nothing, for a control that must look live.
void noop() {}
