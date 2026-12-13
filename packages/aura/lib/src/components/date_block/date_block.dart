import 'dart:ui' show PathMetric;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// Line height of both text lines, as a multiple of the size (date-block.md, Sizes / Dimensions).
/// There is no token for it.
const double _lineHeight = 1.05;

/// The dashed outline's dash and gap length is `s1`; its stroke is `s1 / 2` (date-block.md,
/// Sizes / Dimensions). The widths and heights are `s8` plus the steps below.
const double _mdExtraWidth = 8; // s2
const double _mdExtraHeight = 10; // s2 + s1 / 2
const double _smExtraWidth = 2; // s1 / 2
const double _smExtraHeight = 4; // s1

/// Calendar tense (date-block.md, Variants).
enum AuraDateBlockTime {
  /// Quiet fill: a day that has gone.
  past,

  /// Brand fill: today.
  today,

  /// Paper fill with a dashed outline: a day to come.
  future,
}

/// The two sizes (date-block.md, Sizes / Dimensions).
enum AuraDateBlockSize {
  /// 48 x 50, for timeline rails.
  md,

  /// 42 x 44, for day-card headers.
  sm,
}

/// A small fixed block with a weekday over a day number, for agenda rows (date-block.md).
///
/// Its fill shows past, today or future. [attention] adds a warning dot. It does not respond to
/// touch or focus, and reads aloud as one line, "[dow] [date]".
class AuraDateBlock extends StatelessWidget {
  const AuraDateBlock({
    super.key,
    required this.dow,
    required this.date,
    this.time = AuraDateBlockTime.past,
    this.attention = false,
    this.size = AuraDateBlockSize.md,
  }) : assert(date >= 1 && date <= 31, 'date must be 1 to 31');

  /// The short localized weekday, such as "Mon". Drawn as given, clipped at one line.
  final String dow;

  /// The day of the month, 1 to 31.
  final int date;

  /// Past, today or future.
  final AuraDateBlockTime time;

  /// Adds the warning dot. It does not change the fill.
  final bool attention;

  final AuraDateBlockSize size;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool md = size == AuraDateBlockSize.md;
    final double width = aura.spacing.s8 + (md ? _mdExtraWidth : _smExtraWidth);
    final double height = aura.spacing.s8 + (md ? _mdExtraHeight : _smExtraHeight);
    final double stroke = aura.spacing.s1 / 2;
    final double radius = aura.radii.md;

    final Color fill = switch (time) {
      AuraDateBlockTime.past => aura.colors.surfaces.surface2,
      AuraDateBlockTime.today => aura.colors.brand.primary,
      AuraDateBlockTime.future => aura.colors.surfaces.paper,
    };
    final Color ink = time == AuraDateBlockTime.today ? aura.colors.brand.ink : aura.colors.ink.secondary;

    final TextStyle dowStyle = aura.typography.metadataStrong.copyWith(color: ink, height: _lineHeight);
    final TextStyle dateStyle = aura.typography
        .tabular(md ? aura.typography.title : aura.typography.label)
        .copyWith(color: ink, height: _lineHeight);

    return Semantics(
      container: true,
      label: '$dow $date',
      excludeSemantics: true,
      child: SizedBox(
        width: width,
        height: height,
        child: Stack(
          children: <Widget>[
            Positioned.fill(
              child: AuraPart.around(
                id: 'well',
                builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                  decoration: BoxDecoration(
                    color: drawn ? fill : null,
                    borderRadius: BorderRadius.circular(radius),
                  ),
                  child: child,
                ),
                child: Center(
                  // A larger text size shrinks the pair to fit the fixed block rather than clip.
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: <Widget>[
                        AuraPart(
                          id: 'dow',
                          child: Text(
                            dow,
                            style: dowStyle,
                            maxLines: 1,
                            softWrap: false,
                            overflow: TextOverflow.clip,
                          ),
                        ),
                        AuraPart(
                          id: 'date',
                          child: Text('$date', style: dateStyle, maxLines: 1, softWrap: false),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
            if (time == AuraDateBlockTime.future)
              Positioned.fill(
                child: AuraPart(
                  id: 'outline',
                  child: IgnorePointer(
                    child: CustomPaint(
                      painter: _DashedOutline(
                        color: aura.colors.hairlines.lineStrong,
                        stroke: stroke,
                        dash: aura.spacing.s1,
                        gap: aura.spacing.s1,
                        radius: radius,
                      ),
                    ),
                  ),
                ),
              ),
            if (attention)
              PositionedDirectional(
                top: 0,
                end: 0,
                child: AuraPart(
                  id: 'attention-dot',
                  child: DecoratedBox(
                    decoration: BoxDecoration(
                      color: aura.colors.warning.color,
                      shape: BoxShape.circle,
                      // The ring that parts the dot from the well.
                      boxShadow: <BoxShadow>[BoxShadow(color: aura.colors.surfaces.paper, spreadRadius: stroke)],
                    ),
                    child: SizedBox.square(dimension: aura.spacing.badgeDot),
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Dashes along a rounded rectangle, the path inset by half the stroke so the line stays inside.
class _DashedOutline extends CustomPainter {
  const _DashedOutline({
    required this.color,
    required this.stroke,
    required this.dash,
    required this.gap,
    required this.radius,
  });

  final Color color;
  final double stroke, dash, gap, radius;

  @override
  void paint(Canvas canvas, Size size) {
    final Rect rect = (Offset.zero & size).deflate(stroke / 2);
    final Path path = Path()
      ..addRRect(RRect.fromRectAndRadius(rect, Radius.circular((radius - stroke / 2).clamp(0, double.infinity))));
    final Paint paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke;
    for (final PathMetric metric in path.computeMetrics()) {
      for (double at = 0; at < metric.length; at += dash + gap) {
        canvas.drawPath(metric.extractPath(at, (at + dash).clamp(0, metric.length)), paint);
      }
    }
  }

  @override
  bool shouldRepaint(_DashedOutline old) =>
      old.color != color ||
      old.stroke != stroke ||
      old.dash != dash ||
      old.gap != gap ||
      old.radius != radius;
}
