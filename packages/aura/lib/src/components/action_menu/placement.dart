// Where an open action menu goes and how it moves (action-menu.md, Placement; Motion). Pure
// functions of the anchor, the overlay and the motion tokens, so they are tested on their own.
import 'dart:math' as math;
import 'dart:ui' show lerpDouble;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';

/// Whether the panel opens above its anchor: when the anchor's centre is below the overlay's
/// vertical centre (action-menu.md, Placement).
bool actionMenuOpensAbove(Rect anchor, Size overlay) => anchor.center.dy > overlay.height / 2;

/// The panel's rectangle in the overlay's coordinates (action-menu.md, Placement).
///
/// [alignEnd]: the overflow and labelled kinds line the panel's end edge up with the anchor's;
/// the contextual kind lines its start edge up with the preview's. The panel is [gap] beyond the
/// anchor, below it unless [actionMenuOpensAbove], and kept [margin] from every edge of the
/// overlay. Where both sides cannot be kept, the start of the screen wins on the left and the top
/// wins on the bottom.
Rect placeActionMenu({
  required Rect anchor,
  required Size panel,
  required Size overlay,
  required TextDirection direction,
  required bool alignEnd,
  required double gap,
  required double margin,
}) {
  // End in left to right, and start in right to left, are the right edge.
  final bool onRight = alignEnd == (direction == TextDirection.ltr);
  double left = onRight ? anchor.right - panel.width : anchor.left;
  left = math.max(math.min(left, overlay.width - margin - panel.width), margin);
  double top = actionMenuOpensAbove(anchor, overlay) ? anchor.top - gap - panel.height : anchor.bottom + gap;
  top = math.max(math.min(top, overlay.height - margin - panel.height), margin);
  return Offset(left, top) & panel;
}

/// The contextual panel's width: `actionMenuWidth`, or the overlay less [margin] on each side
/// when that is narrower (action-menu.md, Sizes / Dimensions: Panel).
double contextualMenuWidth(double menuWidth, double overlayWidth, double margin) =>
    math.max(0, math.min(menuWidth, overlayWidth - 2 * margin));

/// One frame of the menu's motion (action-menu.md, Motion).
@immutable
class ActionMenuFrame {
  const ActionMenuFrame({required this.opacity, required this.scale, required this.dy});

  /// Panel, backdrop and preview opacity.
  final double opacity;

  /// The panel's scale about its transform origin.
  final double scale;

  /// The panel's and the preview's offset from rest; negative is up.
  final double dy;

  /// The frame at [value] (0 closed, 1 open). Entering runs `decelerate` from
  /// `actionMenuEnterScale` and `actionMenuEnterRise` away; exiting runs `accelerate` to
  /// `actionMenuExitScale` and `actionMenuExitRise` away. "Away" is toward the anchor: up for a
  /// panel below it, down for one above.
  factory ActionMenuFrame.at(
    double value, {
    required bool exiting,
    required bool above,
    required AuraMotion motion,
  }) {
    final double away = above ? 1 : -1;
    if (!exiting) {
      final double t = motion.decelerate.transform(value.clamp(0, 1));
      return ActionMenuFrame(
        opacity: t,
        scale: lerpDouble(motion.actionMenuEnterScale, 1, t)!,
        dy: away * motion.actionMenuEnterRise * (1 - t),
      );
    }
    final double e = motion.accelerate.transform((1 - value).clamp(0, 1));
    return ActionMenuFrame(
      opacity: 1 - e,
      scale: lerpDouble(1, motion.actionMenuExitScale, e)!,
      dy: away * motion.actionMenuExitRise * e,
    );
  }
}
