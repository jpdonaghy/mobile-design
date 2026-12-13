import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/aura_theme.dart';
import '../../theme/aura_theme_data.dart';
import 'focus_and_keyboard.dart';

/// The row's box has the corners of `radius.md` less this (focus-and-keyboard.md, Rows: The
/// row's box).
const double _boxCornerCut = 6;

/// The row's box is never rounder than this, whatever the radius scale: on the round scale,
/// where buttons and fields are fully round, a row is not (focus-and-keyboard.md, Rows: The
/// row's box, "never over 8"; decision `row-box-pill-corners`).
const double _mostBoxCorner = 8;

/// The focus look of a row (focus-and-keyboard.md, Rows): the canonical ring round the row's box.
///
/// The box is not the row. It runs the row's full height, and its sides sit `s2` past the row's
/// content: `padScreen - s2` in from each edge of a full-width row, or `s2` outside a row that
/// stands inside a container's own padding ([contained]). A row that has a box of its own (a
/// select row's chosen fill) says where it sits ([box]) and what corners it has ([borderRadius]).
///
/// Paint only, as the canonical ring is: the row keeps its size, place, hit testing and
/// semantics, and the ring paints past the row where it must, unclipped, taking no pointer.
/// A row hands it to its pressable:
///
/// ```dart
/// AuraPressable(
///   onTap: open,
///   focusBuilder: (context, focusVisible, row) => AuraRowFocus(visible: focusVisible, child: row),
///   child: row,
/// )
/// ```
class AuraRowFocus extends StatelessWidget {
  const AuraRowFocus({
    super.key,
    required this.visible,
    required this.child,
    this.contained = false,
    this.box,
    this.borderRadius,
  });

  /// Whether the ring is drawn: `focusVisible`, as [AuraFocusable] decides it.
  final bool visible;

  /// The row.
  final Widget child;

  /// The row stands inside a container's own padding (a card's): its box reaches `s2` past each
  /// side of the row. False: the row runs the full width and keeps `padScreen` inside it.
  final bool contained;

  /// Where the row's own box sits inside the row, when it has one. It replaces the sides
  /// [contained] gives; a negative side lies outside the row.
  final EdgeInsetsDirectional? box;

  /// The box's corners; the ring's are these plus its gap. Null: [boxCornerOf].
  final BorderRadiusGeometry? borderRadius;

  /// The corner of a row's box: `radius.md - 6`, never under 0 and never over 8 (soft 8, sharp
  /// 0, round 8). Whatever draws on the box itself (a chosen fill, a press wash) takes it from
  /// here, so the ring and the box agree.
  static double boxCornerOf(AuraThemeData aura) =>
      math.min(_mostBoxCorner, math.max(0, aura.radii.md - _boxCornerCut));

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double s2 = aura.spacing.s2;
    final EdgeInsets at =
        (box ?? EdgeInsetsDirectional.symmetric(horizontal: contained ? -s2 : aura.spacing.padScreen - s2))
            .resolve(Directionality.of(context));
    // The ring stands on the box, over the row: the row is laid out as if alone (passthrough),
    // and the box, a sibling with no size of its own to give, never clips and never answers.
    // Present whether drawn or not, so the tree keeps one shape as focus comes and goes.
    return Stack(
      clipBehavior: Clip.none,
      fit: StackFit.passthrough,
      children: <Widget>[
        child,
        Positioned(
          left: at.left,
          top: at.top,
          right: at.right,
          bottom: at.bottom,
          child: IgnorePointer(
            child: ExcludeSemantics(
              child: AuraFocusRing(
                visible: visible,
                borderRadius: borderRadius ?? BorderRadius.circular(boxCornerOf(aura)),
                child: const SizedBox.expand(),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
