import 'dart:math' as math;

import 'package:flutter/widgets.dart';

/// Degrees, for the constants below.
double _deg(double degrees) => degrees * math.pi / 180;

/// The Layers view's camera: its resting angle and how far a drag may turn it.
///
/// The stack is tilted back about the horizontal axis (pitch), then turned in its own plane
/// (spin), so the pieces read as sheets stacked upward with their start edges toward the labels.
/// Every plane faces the eye for any pitch below 90 degrees and any spin, so painting the copies
/// back to front is always right; the limits keep the stack legible, not merely correct.
abstract final class Camera {
  /// Tilt back from face-on at rest.
  static final double pitch = _deg(58);

  /// Turn in the plane at rest, for a left-to-right page; mirrored for right-to-left.
  static final double spin = _deg(-22);

  /// A drag tilts between these.
  static final double pitchMin = _deg(26), pitchMax = _deg(66);

  /// A drag turns this far either side of the resting spin.
  static final double spinRange = _deg(32);

  /// Turn per logical pixel of drag.
  static final double perPixel = _deg(0.28);

  /// The eye's distance from the stack, in multiples of the component's longest side: a long
  /// lens, so the perspective is felt and nothing distorts.
  static const double eye = 3.2;

  /// Idle drift: after this long untouched, the camera sways this far, this slowly.
  static const Duration idle = Duration(seconds: 3);
  static final double driftSpin = _deg(4), driftPitch = _deg(1.6);
  static const double driftPeriod = 14; // seconds
  static const double driftRamp = 2.5; // seconds to reach full sway
}

/// How far apart the pieces stand.
abstract final class Spread {
  /// One gap, at most, in multiples of the component's longest side.
  static const double gap = 0.17;

  /// All the gaps together, at most.
  static const double total = 0.64;

  /// A selected piece steps out: the gaps either side of it grow by this share of a gap...
  static const double step = 0.45;

  /// ...and it slides toward its label by this share of the component's width.
  static const double slide = 0.06;
}

/// Where one frame of the schematic puts things.
@immutable
class StageGeometry {
  StageGeometry({
    required this.view,
    required this.bounds,
    required this.count,
    required this.column,
    required this.gutter,
    required this.pad,
    required this.direction,
  }) : longest = bounds.longestSide,
       gap = count > 1 ? math.min(Spread.gap, Spread.total / (count - 1)) * bounds.longestSide : 0 {
    perspective = Matrix4.identity()..setEntry(3, 2, 1 / (Camera.eye * longest));
    _fit();
  }

  /// The view's size.
  final Size view;

  /// The component's bounds in the view: every part's rectangle together.
  final Rect bounds;

  /// How many pieces.
  final int count;

  /// The label column's width, the space between it and the stack, and the margin all round.
  final double column, gutter, pad;

  final TextDirection direction;

  final double longest;

  /// One gap between neighbours, fully open.
  final double gap;

  late final Matrix4 perspective;

  /// The exploded stack's scale and where its pivot lands: fixed for the whole drag range, so
  /// turning the camera never makes the stack breathe.
  late final double scale;
  late final Offset anchor;

  /// Where the label column starts: the column and the stack are centred in the view together.
  late final double columnX;

  /// The resting spin for this reading direction.
  double get restingSpin => direction == TextDirection.rtl ? -Camera.spin : Camera.spin;

  /// The pivot is the middle of the fully open stack.
  double get pivotHeight => gap * (count - 1) / 2;

  /// The start side's sign in the plane: -1 for left to right.
  double get startward => direction == TextDirection.rtl ? 1 : -1;

  /// The matrix that puts one copy in place.
  ///
  /// [camera] blends from the plain render (0) to the schematic (1); [height] is the copy's
  /// height above the base; [slide] moves it in its own plane, along x.
  Matrix4 matrix({
    required double camera,
    required double pitch,
    required double spin,
    required double height,
    double slide = 0,
    double? scaleOverride,
    Offset? anchorOverride,
  }) {
    final double s = scaleOverride ?? (1 + (scale - 1) * camera);
    final Offset a = anchorOverride ?? Offset.lerp(bounds.center, anchor, camera)!;
    final double z = height - pivotHeight * camera;
    return Matrix4.identity()
      ..translateByDouble(a.dx, a.dy, 0, 1)
      ..scaleByDouble(s, s, 1, 1)
      ..multiply(perspective)
      ..rotateX(-pitch * camera)
      ..rotateZ(spin * camera)
      ..translateByDouble(slide, 0, -z, 1)
      ..translateByDouble(-bounds.center.dx, -bounds.center.dy, 0, 1);
  }

  void _fit() {
    // The stack fully open, with room for a selected piece stepping out at the top, seen from
    // the corners and middle of the drag range.
    final List<double> heights = <double>[
      for (var i = 0; i < count; i++) i * gap + (i > 0 ? 2 * Spread.step * gap : 0),
    ];
    double minX = 0, maxX = 0, minY = 0, maxY = 0;
    for (final double pitch in <double>[Camera.pitchMin, Camera.pitch, Camera.pitchMax]) {
      for (final double turn in <double>[-Camera.spinRange, 0, Camera.spinRange]) {
        for (final double h in heights) {
          final Matrix4 m = matrix(
            camera: 1,
            pitch: pitch,
            spin: restingSpin + turn,
            height: h,
            slide: Spread.slide * bounds.width * startward,
            scaleOverride: 1,
            anchorOverride: Offset.zero,
          );
          for (final Offset corner in <Offset>[
            bounds.topLeft,
            bounds.topRight,
            bounds.bottomLeft,
            bounds.bottomRight,
          ]) {
            final Offset p = MatrixUtils.transformPoint(m, corner);
            minX = math.min(minX, p.dx);
            maxX = math.max(maxX, p.dx);
            minY = math.min(minY, p.dy);
            maxY = math.max(maxY, p.dy);
          }
        }
      }
    }
    final double width = math.max(1, maxX - minX), height = math.max(1, maxY - minY);
    final double roomX = math.max(1, view.width - 2 * pad - column - gutter);
    final double roomY = math.max(1, view.height - 2 * pad);
    scale = math.min(1, math.min(roomX / width, roomY / height));
    final double left = (view.width - (column + gutter + scale * width)) / 2;
    final bool rtl = direction == TextDirection.rtl;
    final double stackLeft = rtl ? left : left + column + gutter;
    columnX = rtl ? left + scale * width + gutter : left;
    anchor = Offset(stackLeft - scale * minX, view.height / 2 - scale * (minY + maxY) / 2);
  }
}

/// Lays labels in a column on the start side: each as near its anchor's height as it can be,
/// none overlapping, none outside [top]..[bottom]. Returns each label's top-left, in input order.
List<Offset> columnLabels({
  required List<Size> sizes,
  required List<double> anchorsY,
  required double x0,
  required double columnWidth,
  required double top,
  required double bottom,
  required double spacing,
  required TextDirection direction,
}) {
  final int n = sizes.length;
  final List<int> order = List<int>.generate(n, (int i) => i)..sort((int a, int b) => anchorsY[a].compareTo(anchorsY[b]));
  final List<double> y = List<double>.filled(n, 0);
  // Downward: each label at its anchor, or just below the one above it.
  double floor = top;
  for (final int i in order) {
    y[i] = math.max(anchorsY[i] - sizes[i].height / 2, floor);
    floor = y[i] + sizes[i].height + spacing;
  }
  // Upward: nothing past the bottom, keeping the gaps.
  double ceiling = bottom;
  for (final int i in order.reversed) {
    y[i] = math.min(y[i], ceiling - sizes[i].height);
    ceiling = y[i] - spacing;
  }
  // A column taller than the view keeps its top in view.
  floor = top;
  for (final int i in order) {
    y[i] = math.max(y[i], floor);
    floor = y[i] + sizes[i].height + spacing;
  }
  return <Offset>[
    for (var i = 0; i < n; i++)
      Offset(direction == TextDirection.rtl ? x0 + columnWidth - sizes[i].width : x0, y[i]),
  ];
}
