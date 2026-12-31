import 'package:flutter/widgets.dart';

import '../tokens/axes.g.dart';
import '../tokens/colors.g.dart';
import '../tokens/motion.g.dart';
import '../tokens/spacing.g.dart';
import 'aura_theme_data.dart';

/// Registers a composed [AuraThemeData] for a subtree (theming.md, Theme scoping).
class AuraTheme extends InheritedModel<Object> {
  const AuraTheme({super.key, required this.data, required super.child});

  final AuraThemeData data;

  /// The nearest registered theme. With none registered this silently falls back to the default
  /// composition for the ambient platform brightness: tests keep working, but production surfaces
  /// should register a theme explicitly.
  static AuraThemeData of(BuildContext context) => _of(context);

  static AuraThemeData _of(BuildContext context, {Object? aspect}) {
    final scope = context.dependOnInheritedWidgetOfExactType<AuraTheme>(aspect: aspect);
    if (scope != null) return scope.data;
    final brightness =
        MediaQuery.maybePlatformBrightnessOf(context) ??
        View.maybeOf(context)?.platformDispatcher.platformBrightness ??
        auraDefaultBrightness;
    return AuraThemeData.compose(brightness: brightness);
  }

  @override
  bool updateShouldNotify(AuraTheme oldWidget) => data != oldWidget.data;

  // A full theme read in the same element always wins, including a custom focus builder.
  @override
  bool updateShouldNotifyDependent(AuraTheme oldWidget, Set<Object> dependencies) =>
      dependencies.length != 1 ||
      !dependencies.contains(_interaction) ||
      _tokens(data) != _tokens(oldWidget.data);
}

// A calendar can retain dozens of day buttons when the surrounding material changes.
// Restrict what those buttons can read here to exactly the values compared above.
final Object _interaction = Object();

typedef InteractionTokens = ({
  AuraColors colors,
  AuraSpacing spacing,
  AuraAffordance affordance,
  AuraMotion motion,
});

InteractionTokens _tokens(AuraThemeData data) =>
    (colors: data.colors, spacing: data.spacing, affordance: data.affordance, motion: data.motion);

InteractionTokens interactionTokensOf(BuildContext context) =>
    _tokens(AuraTheme._of(context, aspect: _interaction));

/// `final aura = context.aura;` then `aura.colors.ink.primary`, `aura.spacing.s1`, ...
extension AuraThemeContext on BuildContext {
  AuraThemeData get aura => AuraTheme.of(this);
}
