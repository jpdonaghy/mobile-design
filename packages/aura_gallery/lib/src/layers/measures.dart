import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../registry.dart';

/// One measurement as the page lists it: `aura:measures` sends these.
typedef MeasureData = ({String id, String label, double value, String? token, String part});

/// Every measurement of the pieces a variant draws, piece by piece in stack order (back to
/// front): each piece's width and height from its live box (ids `<part>.width` and
/// `<part>.height`), then the specimen's own measures that belong to it.
///
/// A declared width or height of a piece takes the place of the automatic one. A declared
/// measure is left out when [variant] is not among its variants, or when a piece it names is not
/// in [rects]. [rects] are in the component's own pixels; values are rounded to 0.01.
///
/// The piece a declared measure belongs to: its own piece for a size, an inset or a corner; for
/// a gap, whichever of its two pieces is later in the stack.
List<MeasureData> readMeasures({
  required Specimen specimen,
  required String variant,
  required Map<String, Rect> rects,
  required AuraThemeData theme,
  required TextDirection direction,
}) {
  final List<String> order = <String>[
    for (final SpecimenPart p in specimen.parts)
      if (rects.containsKey(p.id)) p.id,
  ];
  final List<SpecimenMeasure> declared = <SpecimenMeasure>[
    for (final SpecimenMeasure m in specimen.measures)
      if ((m.variants?.contains(variant) ?? true) && m.partIds.every(rects.containsKey)) m,
  ];
  String home(SpecimenMeasure m) => switch (m) {
    MeasureGap(:final String from, :final String to) => order.indexOf(from) > order.indexOf(to) ? from : to,
    MeasureSize(:final String part) || MeasureInset(:final String part) || MeasureCornerRadius(:final String part) =>
      part,
  };
  MeasureData data(SpecimenMeasure m, double value) =>
      (id: m.id, label: m.label, value: _round(value), token: m.token, part: home(m));

  final List<MeasureData> out = <MeasureData>[];
  for (final String part in order) {
    final Rect r = rects[part]!;
    for (final Axis axis in Axis.values) {
      final SpecimenMeasure? own = declared
          .whereType<MeasureSize>()
          .where((MeasureSize m) => m.part == part && m.axis == axis)
          .firstOrNull;
      final double size = axis == Axis.horizontal ? r.width : r.height;
      out.add(
        own != null
            ? data(own, size)
            : axis == Axis.horizontal
            ? (id: '$part.width', label: 'Width', value: _round(size), token: null, part: part)
            : (id: '$part.height', label: 'Height', value: _round(size), token: null, part: part),
      );
    }
    for (final SpecimenMeasure m in declared) {
      if (m is MeasureSize || home(m) != part) continue;
      out.add(data(m, _value(m, rects, theme, direction)));
    }
  }
  return out;
}

/// A declared measure's value, read from the boxes (or, for a corner, from the theme).
double _value(SpecimenMeasure m, Map<String, Rect> rects, AuraThemeData theme, TextDirection direction) {
  final bool rtl = direction == TextDirection.rtl;
  switch (m) {
    case MeasureSize(:final String part, :final Axis axis):
      return axis == Axis.horizontal ? rects[part]!.width : rects[part]!.height;
    case MeasureGap(:final String from, :final String to, :final Axis axis):
      final Rect p = rects[from]!, q = rects[to]!;
      if (axis == Axis.horizontal) {
        final (Rect first, Rect second) = p.center.dx <= q.center.dx ? (p, q) : (q, p);
        return second.left - first.right;
      }
      final (Rect first, Rect second) = p.center.dy <= q.center.dy ? (p, q) : (q, p);
      return second.top - first.bottom;
    case MeasureInset(:final String part, :final String within, :final MeasureEdge edge):
      final Rect r = rects[part]!, w = rects[within]!;
      return switch (edge) {
        MeasureEdge.top => r.top - w.top,
        MeasureEdge.bottom => w.bottom - r.bottom,
        // Start is the left in left-to-right reading and the right in right-to-left.
        MeasureEdge.start => rtl ? w.right - r.right : r.left - w.left,
        MeasureEdge.end => rtl ? r.left - w.left : w.right - r.right,
      };
    case MeasureCornerRadius(:final String part, :final double Function(AuraThemeData) value):
      // A radius larger than half the short side is drawn as half the short side.
      final Rect r = rects[part]!;
      return math.min(value(theme), r.shortestSide / 2);
  }
}

double _round(double v) => (v * 100).roundToDouble() / 100;
