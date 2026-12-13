import 'package:flutter/widgets.dart';

/// The host's Reduce Transparency flag for the glass below it (glass.md, What stands in;
/// interaction-and-accessibility.md, Reduce transparency and high contrast).
///
/// The design system never reads the platform setting itself: the host passes it here. With no
/// scope above, glass stays glass.
class AuraReduceTransparency extends InheritedWidget {
  const AuraReduceTransparency({super.key, required this.enabled, required super.child});

  /// True turns translucent glass into an opaque fill.
  final bool enabled;

  /// The nearest scope's flag, or false when there is none. Subscribes, so a toggle rebuilds.
  static bool enabledOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraReduceTransparency>()?.enabled ?? false;

  @override
  bool updateShouldNotify(AuraReduceTransparency oldWidget) => enabled != oldWidget.enabled;
}
