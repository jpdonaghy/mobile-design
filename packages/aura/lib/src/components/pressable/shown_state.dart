import 'package:flutter/widgets.dart';

/// Holds the components below it in a state no pointer or keyboard is producing
/// (pressable.md, Shown states). The gallery puts one above a specimen; apps never do.
///
/// [AuraPressable] draws [pressed], [hovered] and, where it takes focus, [focused], and the
/// focus pieces draw [focused], exactly as real input would, at rest in that state, and fire no
/// haptic and no callback for it. Real input keeps working underneath.
///
/// The lookup is [BuildContext.dependOnInheritedWidgetOfExactType]: one hash-map probe per
/// build. With no scope above, which is every app, nothing is registered and nothing rebuilds.
class AuraShownState extends InheritedWidget {
  const AuraShownState({
    super.key,
    this.pressed = false,
    this.hovered = false,
    this.focused = false,
    required super.child,
  });

  final bool pressed;
  final bool hovered;
  final bool focused;

  /// The nearest scope, or null when nothing above is holding a state.
  static AuraShownState? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraShownState>();

  /// A held state belongs on one row of a list, the one a person would be on, never on all of
  /// them. Gives [child] the state held above [context] when [shown], and no state otherwise.
  /// Every row of the list takes this, so a row keeps its place in the tree as the shown one
  /// moves. With nothing held above, which is every app, the child comes back as it is.
  static Widget only(BuildContext context, {required bool shown, required Widget child}) {
    final AuraShownState? held = maybeOf(context);
    if (held == null) return child;
    return AuraShownState(
      pressed: shown && held.pressed,
      hovered: shown && held.hovered,
      focused: shown && held.focused,
      child: child,
    );
  }

  @override
  bool updateShouldNotify(AuraShownState oldWidget) =>
      pressed != oldWidget.pressed || hovered != oldWidget.hovered || focused != oldWidget.focused;
}
