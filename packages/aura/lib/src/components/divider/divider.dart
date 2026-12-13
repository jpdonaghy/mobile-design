import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The rule's thickness (divider.md, Dimensions).
const double _thickness = 1;

/// Dash and gap lengths of the dashed form (divider.md, Variants).
const double _dash = 4;
const double _dashGap = 4;

/// A thin line that separates rows and sections (divider.md).
///
/// Solid by default, dashed with [dashed]. It spans the parent's full width and keeps [y] of
/// margin above and below. It is decorative and carries no semantics.
class AuraDivider extends StatelessWidget {
  const AuraDivider({super.key, this.y, this.dashed = false});

  /// Vertical margin above and below the line; null is `spacing.s2`.
  final double? y;

  /// Draws the dashed, stronger line.
  final bool dashed;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double margin = y ?? aura.spacing.s2;
    final Color color = dashed ? aura.colors.hairlines.lineStrong : aura.colors.hairlines.line;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    return ExcludeSemantics(
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: margin),
        child: AuraPart(
          id: 'line',
          child: SizedBox(
            height: _thickness,
            width: double.infinity,
            child: CustomPaint(painter: _LinePainter(color: color, dashed: dashed, rtl: rtl)),
          ),
        ),
      ),
    );
  }
}

class _LinePainter extends CustomPainter {
  const _LinePainter({required this.color, required this.dashed, required this.rtl});

  final Color color;
  final bool dashed;
  final bool rtl;

  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()..color = color;
    if (!dashed) {
      canvas.drawRect(Offset.zero & size, paint);
      return;
    }
    // Dashes start at the reading start and the last one is clipped at the far edge.
    canvas.clipRect(Offset.zero & size);
    for (double x = 0; x < size.width; x += _dash + _dashGap) {
      final double left = rtl ? size.width - x - _dash : x;
      canvas.drawRect(Rect.fromLTWH(left, 0, _dash, size.height), paint);
    }
  }

  @override
  bool shouldRepaint(_LinePainter old) => old.color != color || old.dashed != dashed || old.rtl != rtl;
}
