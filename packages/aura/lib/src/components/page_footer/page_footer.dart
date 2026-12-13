import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../toast/toast_obstruction.dart';

/// The top line (page-footer.md, Variants: top border 1 px).
const double _borderWidth = 1;

/// The bar pinned to the bottom of a full-screen page, above the scrolling content
/// (page-footer.md).
///
/// A line on the page's colour: the page's ground with a 1 px line on its top edge, as a sheet's
/// footer is. It fills its parent's width and is as tall as its child plus its padding. Place it under an
/// expanded body: `Column[Expanded(body), AuraPageFooter(child)]`. Toasts rise above it.
class AuraPageFooter extends StatelessWidget {
  const AuraPageFooter({super.key, required this.child});

  /// The foot content: one action or one workflow step, usually a full-width button.
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final EdgeInsets inset = MediaQuery.paddingOf(context);
    final double gutter = spacing.padScreen;

    // The safe-area padding is a minimum: the larger of the listed padding and the inset wins.
    final EdgeInsetsDirectional padding = EdgeInsetsDirectional.only(
      start: math.max(gutter, inset.left),
      end: math.max(gutter, inset.right),
      top: spacing.s3,
      bottom: math.max(spacing.s6 + spacing.s1, inset.bottom),
    );

    return AuraToastObstruction(
      child: AuraPart.around(
        id: 'foot-surface',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(
                  color: aura.colors.surfaces.paper,
                  border: Border(
                    top: BorderSide(color: aura.colors.hairlines.line, width: _borderWidth),
                  ),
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
