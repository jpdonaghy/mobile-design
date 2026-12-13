import 'package:flutter/widgets.dart';

import '../tokens/axes.g.dart';
import 'aura_theme_data.dart';

/// Registers a composed [AuraThemeData] for a subtree (theming.md, Theme scoping).
class AuraTheme extends InheritedWidget {
  const AuraTheme({super.key, required this.data, required super.child});

  final AuraThemeData data;

  /// The nearest registered theme. With none registered this silently falls back to the default
  /// composition for the ambient platform brightness: tests keep working, but production surfaces
  /// should register a theme explicitly.
  static AuraThemeData of(BuildContext context) {
    final scope = context.dependOnInheritedWidgetOfExactType<AuraTheme>();
    if (scope != null) return scope.data;
    final brightness =
        MediaQuery.maybePlatformBrightnessOf(context) ??
        View.maybeOf(context)?.platformDispatcher.platformBrightness ??
        auraDefaultBrightness;
    return AuraThemeData.compose(brightness: brightness);
  }

  @override
  bool updateShouldNotify(AuraTheme oldWidget) => data != oldWidget.data;
}

/// `final aura = context.aura;` then `aura.colors.ink.primary`, `aura.spacing.s1`, ...
extension AuraThemeContext on BuildContext {
  AuraThemeData get aura => AuraTheme.of(this);
}
