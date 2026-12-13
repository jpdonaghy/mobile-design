import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../toast/toast_obstruction.dart';

/// The top border (page-footer.md, Variants: top border 1 px).
const double _borderWidth = 1;

/// Padding above the child: `s5` (page-footer.md, Sizes / Dimensions).
const double _padTop = 20;

/// Minimum padding below the child: `s3`; the device inset wins when larger.
const double _padBottomMin = 12;

/// The bar pinned to the bottom of a full-screen page, above the scrolling content
/// (page-footer.md).
///
/// It fills its parent's width and is as tall as its child plus its padding. Place it under an
/// expanded body: `Column[Expanded(body), AuraPageFooter(child)]`. Toasts rise above it.
class AuraPageFooter extends StatelessWidget {
  const AuraPageFooter({super.key, required this.child});

  /// The foot content: one action or one workflow step, usually a full-width button.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool dark = aura.brightness == Brightness.dark;
    final EdgeInsets inset = MediaQuery.paddingOf(context);
    final double gutter = aura.spacing.padScreen;

    // The navResting shadow cast upward: its offsets negated (page-footer.md, Variants).
    final List<BoxShadow> shadow = <BoxShadow>[
      for (final BoxShadow s in aura.shadows.navResting)
        BoxShadow(offset: Offset(s.offset.dx, -s.offset.dy), blurRadius: s.blurRadius, color: s.color),
    ];

    // The safe-area padding is a minimum: the larger of the listed padding and the inset wins.
    final EdgeInsetsDirectional padding = EdgeInsetsDirectional.only(
      start: math.max(gutter, inset.left),
      end: math.max(gutter, inset.right),
      top: _padTop,
      bottom: math.max(_padBottomMin, inset.bottom),
    );

    return AuraToastObstruction(
      child: AuraPart.around(
        id: 'foot-surface',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(
                  color: dark ? aura.colors.surfaces.surface2 : aura.colors.surfaces.surface,
                  border: Border(
                    top: BorderSide(color: aura.colors.hairlines.lineStrong, width: _borderWidth),
                  ),
                  boxShadow: shadow,
                )
              : const BoxDecoration(),
          child: child,
        ),
        child: AuraPart.around(
          id: 'safe-area-padding',
          builder: (BuildContext context, bool drawn, Widget child) =>
              Padding(padding: padding, child: child),
          child: AuraPart(id: 'child', child: child),
        ),
      ),
    );
  }
}
