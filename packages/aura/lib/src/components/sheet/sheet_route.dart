import 'package:flutter/widgets.dart';

import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../../theme/theme.dart';
import 'sheet_glass.dart';

/// The modal route a sheet or a sheet stack opens in: the scrim, Back and Esc, and the clock the
/// sheet rises on (sheet.md, showAuraSheet; Motion). The sheet draws its own surface and slides
/// itself by its own height, so the route adds no transition, shape or elevation of its own.
class SheetRoute<T> extends PopupRoute<T> {
  SheetRoute({
    required this.label,
    required this.isDismissible,
    required this.enableDrag,
    required this.reduceMotion,
    required this.theme,
    required this.builder,
    super.settings,
  }) : assert(label.trim().isNotEmpty, 'a sheet needs a barrierLabel');

  /// The barrier's accessible name.
  final String label;

  /// A tap on the barrier dismisses.
  final bool isDismissible;

  /// A pull down dismisses.
  final bool enableDrag;

  /// Opens and closes at once.
  final bool reduceMotion;

  /// The theme where it was opened, for a navigator with none above it.
  final AuraThemeData theme;

  final WidgetBuilder builder;

  VoidCallback? _barrierAction;
  bool? _barrierEnabled;

  /// The scrim the barrier was last drawn with: it is chosen where the barrier stands.
  Color? _scrim;

  /// Lets a stack decide what a tap on the barrier does and whether it does anything.
  void setBarrier({required VoidCallback action, required bool enabled}) {
    if (identical(action, _barrierAction) && enabled == _barrierEnabled) return;
    _barrierAction = action;
    _barrierEnabled = enabled;
    if (isActive) changedInternalState();
  }

  @override
  Color get barrierColor => _scrim ?? theme.pageDim();

  @override
  bool get barrierDismissible => _barrierEnabled ?? isDismissible;

  @override
  String get barrierLabel => label;

  @override
  Duration get transitionDuration => reduceMotion ? Duration.zero : theme.motion.durMedium;

  @override
  Widget buildModalBarrier() => Builder(
    builder: (BuildContext context) {
      // The live theme where there is one, so the scrim follows a change of mode while open.
      final AuraThemeData aura = context.dependOnInheritedWidgetOfExactType<AuraTheme>()?.data ?? theme;
      // Halved where the sheet over it is glass: the page is declared above this navigator.
      final Color scrim = _scrim = aura.pageDim(glass: sheetDrawsGlass(context));
      return AnimatedModalBarrier(
        color: animation!.drive(
          ColorTween(begin: scrim.withValues(alpha: 0), end: scrim).chain(CurveTween(curve: barrierCurve)),
        ),
        dismissible: barrierDismissible,
        semanticsLabel: barrierLabel,
        barrierSemanticsDismissible: semanticsDismissible,
        onDismiss: _barrierAction ?? () => navigator?.maybePop(),
      );
    },
  );

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondaryAnimation) {
    Widget page = SheetRouteScope(route: this, child: Builder(builder: builder));
    // Above the focus it starts with, so Esc reaches it from anywhere in the sheet.
    // Esc goes the way Back goes, through anything that guards the pop.
    page = AuraEscapeDismiss(
      onDismiss: () => Navigator.maybePop(context),
      child: Focus(autofocus: true, child: page),
    );
    if (context.getInheritedWidgetOfExactType<AuraTheme>() == null) page = AuraTheme(data: theme, child: page);
    return page;
  }

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) => child;
}

/// Tells a sheet the route it opened in.
class SheetRouteScope extends InheritedWidget {
  const SheetRouteScope({super.key, required this.route, required super.child});

  final SheetRoute<Object?> route;

  /// The sheet route above [context], or null when the sheet is drawn in place.
  static SheetRoute<Object?>? maybeOf(BuildContext context) =>
      context.getInheritedWidgetOfExactType<SheetRouteScope>()?.route;

  @override
  bool updateShouldNotify(SheetRouteScope oldWidget) => route != oldWidget.route;
}

/// Pops the sheet's route the way Back would, through anything that guards it, and says whether
/// the route is now leaving.
Future<bool> sheetPopRoute(BuildContext context, ModalRoute<Object?> route) async {
  await Navigator.of(context).maybePop();
  final AnimationStatus? status = route.animation?.status;
  return !route.isActive || status == AnimationStatus.reverse || status == AnimationStatus.dismissed;
}
