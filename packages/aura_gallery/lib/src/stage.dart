// What specimens share to stand a component on a phone's screen: the screen, a navigator of its
// own for what opens over it, and the scrim an overlay brings.
import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import 'scene.dart' show SceneRoutes, SceneRoutesPage;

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
/// inside the specimen. Tab past either end moves on to the page around the view. In a scene
/// shown plain, what the page opens takes the pointer though the page's own places may not
/// ([SceneRoutes]).
class LocalOverlay extends StatelessWidget {
  const LocalOverlay({super.key, this.navigatorKey, required this.page});

  /// For a specimen that pushes onto the navigator itself.
  final GlobalKey<NavigatorState>? navigatorKey;

  /// Built in the route, so it opens what it opens on this navigator.
  final WidgetBuilder page;

  @override
  Widget build(BuildContext context) => AuraOverlayScope.local(
    SceneRoutes(
      child: Navigator(
        key: navigatorKey,
        routeTraversalEdgeBehavior: TraversalEdgeBehavior.parentScope,
        onGenerateInitialRoutes: (NavigatorState navigator, String name) => <Route<void>>[
          PageRouteBuilder<void>(
            pageBuilder: (BuildContext context, Animation<double> a, Animation<double> b) =>
                SceneRoutesPage(child: page(context)),
          ),
        ],
      ),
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

/// A sheet or a page drawn in place that comes and goes, for a scene that plays a flow: it
/// slides by its own height on the clock and the curves the real one takes from its route
/// (sheet.md and full-screen-modal.md, Motion). Gone, it is not in the tree. Under reduced
/// motion it fades.
class RaisedInPlace extends StatefulWidget {
  /// A sheet: its scrim fades with it, and it comes and goes on one clock and one curve.
  const RaisedInPlace.sheet({super.key, required this.shown, this.onGone, required this.child})
    : scrim = const Scrim(AuraSheet.scrimOf),
      page = false;

  /// A page over the whole screen: no scrim, a slower arrival and a quick leave.
  const RaisedInPlace.page({super.key, required this.shown, this.onGone, required this.child})
    : scrim = null,
      page = true;

  final bool shown;

  /// It has left and is out of the tree.
  final VoidCallback? onGone;

  final Widget? scrim;
  final bool page;
  final Widget child;

  @override
  State<RaisedInPlace> createState() => _RaisedInPlaceState();
}

class _RaisedInPlaceState extends State<RaisedInPlace> with SingleTickerProviderStateMixin {
  late final AnimationController _clock = AnimationController(vsync: this, value: widget.shown ? 1 : 0)
    ..addStatusListener(_turned);

  void _turned(AnimationStatus status) {
    if (status == AnimationStatus.dismissed) widget.onGone?.call();
  }

  @override
  void didUpdateWidget(RaisedInPlace oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.shown == oldWidget.shown) return;
    final AuraMotion motion = context.aura.motion;
    _clock
      ..duration = widget.page ? motion.durSlow : motion.durMedium
      ..reverseDuration = motion.durMedium;
    if (widget.shown) {
      _clock.forward();
    } else {
      _clock.reverse();
    }
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraMotion motion = context.aura.motion;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return AnimatedBuilder(
      animation: _clock,
      child: widget.child,
      builder: (BuildContext context, Widget? child) {
        if (_clock.isDismissed) return const SizedBox.shrink();
        // A sheet takes one curve both ways; a page leaves on another.
        final bool leaving = _clock.status == AnimationStatus.reverse;
        final double up = still
            ? _clock.value
            : (widget.page && leaving ? 1 - motion.accelerate.transform(1 - _clock.value) : motion.decelerate.transform(_clock.value));
        final Widget? scrim = widget.scrim;
        return Stack(
          fit: StackFit.expand,
          children: <Widget>[
            if (scrim != null) Opacity(opacity: up, child: scrim),
            if (still) Opacity(opacity: up, child: child) else FractionalTranslation(translation: Offset(0, 1 - up), child: child),
          ],
        );
      },
    );
  }
}

/// A tap, press or close that does nothing, for a control that must look live.
void noop() {}
