part of 'full_screen_modal.dart';

/// Opens the page [builder] returns, usually an [AuraFullScreenModal], over everything, and
/// completes with the value its route is popped with (full-screen-modal.md, API).
///
/// [useRootNavigator] null takes the [AuraOverlayScope] above, and with none opens on the root
/// navigator, so the page covers the app's own navigation too (overlays.md).
Future<T?> pushAuraFullScreenModal<T>(
  BuildContext context, {
  required WidgetBuilder builder,
  bool? useRootNavigator,
  RouteSettings? settings,
}) {
  final NavigatorState navigator = Navigator.of(
    context,
    rootNavigator: AuraOverlayScope.rootNavigator(context, useRootNavigator),
  );
  final AuraThemeData here = context.aura;
  // A navigator under the same theme hands it on live; a different one, or none, is replaced by
  // the theme the page was opened from.
  final AuraThemeData? there = navigator.context.getInheritedWidgetOfExactType<AuraTheme>()?.data;
  return navigator.push<T>(
    AuraFullScreenModalRoute<T>(builder: builder, theme: here == there ? null : here, settings: settings),
  );
}

/// The route behind [pushAuraFullScreenModal]: opaque, with no barrier, kept alive while covered,
/// presented as a full-screen dialog (full-screen-modal.md, Layout & behaviour; Motion).
///
/// It rises from below over `durSlow` on `decelerate` and leaves over `durMedium` on `accelerate`.
/// Under reduced motion it does not move: it fades in over the first `durReveal` of its clock and
/// out on the exit clock.
class AuraFullScreenModalRoute<T> extends PageRoute<T> {
  AuraFullScreenModalRoute({required this.builder, this.theme, super.settings}) : super(fullscreenDialog: true);

  /// The page.
  final WidgetBuilder builder;

  /// The theme the page draws in, for a navigator that sits outside it. Null: the navigator's.
  final AuraThemeData? theme;

  AuraMotion get _motion {
    final BuildContext? context = navigator?.context;
    return (theme ?? context?.getInheritedWidgetOfExactType<AuraTheme>()?.data)?.motion ?? const AuraMotion();
  }

  @override
  Duration get transitionDuration => _motion.durSlow;

  @override
  Duration get reverseTransitionDuration => _motion.durMedium;

  @override
  bool get opaque => true;

  @override
  bool get maintainState => true;

  @override
  Color? get barrierColor => null;

  @override
  String? get barrierLabel => null;

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondaryAnimation) {
    final Widget page = Builder(builder: builder);
    final AuraThemeData? carried = theme;
    return carried == null ? page : AuraTheme(data: carried, child: page);
  }

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) => _ModalTransition(progress: animation, child: child);
}

/// The page's rise and fall, or its fade under reduced motion (full-screen-modal.md, Motion).
class _ModalTransition extends StatefulWidget {
  const _ModalTransition({required this.progress, required this.child});

  final Animation<double> progress;
  final Widget child;

  @override
  State<_ModalTransition> createState() => _ModalTransitionState();
}

class _ModalTransitionState extends State<_ModalTransition> {
  CurvedAnimation? _travel;
  CurvedAnimation? _fade;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_travel == null) _follow();
  }

  @override
  void didUpdateWidget(_ModalTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.progress != oldWidget.progress) _follow();
  }

  void _follow() {
    _travel?.dispose();
    _fade?.dispose();
    final AuraMotion motion = context.aura.motion;
    _travel = CurvedAnimation(
      parent: widget.progress,
      curve: motion.decelerate,
      // The exit runs the clock backwards; flipped, it accelerates in time as the curve is
      // written, starting gently and leaving fast.
      reverseCurve: motion.accelerate.flipped,
    );
    _fade = CurvedAnimation(
      parent: widget.progress,
      // In over the first `durReveal` of the enter clock; out over the whole exit clock.
      curve: Interval(0, motion.durReveal.inMicroseconds / motion.durSlow.inMicroseconds),
      reverseCurve: Curves.linear,
    );
  }

  @override
  void dispose() {
    _travel?.dispose();
    _fade?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
      return FadeTransition(opacity: _fade!, child: widget.child);
    }
    return SlideTransition(
      position: _travel!.drive(Tween<Offset>(begin: const Offset(0, 1), end: Offset.zero)),
      child: widget.child,
    );
  }
}
