import 'package:flutter/widgets.dart';

/// Placed by the select sheet and layer in immediate mode, where picking closes: there the arrow
/// keys move focus between rows and do not pick, so a keyboard user can reach a row before
/// choosing it with Enter or Space. Not exported.
class SelectArrowsMoveFocusOnly extends InheritedWidget {
  const SelectArrowsMoveFocusOnly({super.key, required super.child});

  /// Whether the arrows below [context] move focus only.
  static bool of(BuildContext context) => context.getInheritedWidgetOfExactType<SelectArrowsMoveFocusOnly>() != null;

  @override
  bool updateShouldNotify(SelectArrowsMoveFocusOnly oldWidget) => false;
}
