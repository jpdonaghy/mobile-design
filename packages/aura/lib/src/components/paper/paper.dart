// AuraPaper: marks drawn as sheets and strips of card, lifted over what is behind them, with
// hard-edged stepped shadows (specs/components/00-primitives/paper.md).
import 'dart:math' as math;
import 'dart:ui' show PathMetric, Tangent;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// A full turn less this counts as a full circle (paper.md, Helpers: `auraPaperArc`).
const double _fullTurnTolerance = 1e-6;

/// The cards a paper drawing is cut from (paper.md, Tokens: Paper cards).
///
/// They are the palette's light colours in both brightnesses, so a card keeps its colour at
/// night. `series3` to `series5` are for drawings of a chart only.
enum PaperCardRole {
  white,
  pale,
  ink,
  slate,
  accent,
  kraft,
  positive,
  positiveSoft,
  negative,
  series3,
  series4,
  series5;

  /// This card's colour in [cards], which is `aura.colors.paperCards`.
  Color resolve(AuraPaperCardsColors cards) => switch (this) {
    PaperCardRole.white => cards.white,
    PaperCardRole.pale => cards.pale,
    PaperCardRole.ink => cards.ink,
    PaperCardRole.slate => cards.slate,
    PaperCardRole.accent => cards.accent,
    PaperCardRole.kraft => cards.kraft,
    PaperCardRole.positive => cards.positive,
    PaperCardRole.positiveSoft => cards.positiveSoft,
    PaperCardRole.negative => cards.negative,
    PaperCardRole.series3 => cards.series3,
    PaperCardRole.series4 => cards.series4,
    PaperCardRole.series5 => cards.series5,
  };
}

/// Where a sheet's shadow copies land, and how far its paint reaches past its outline
/// (paper.md, Contract and Reach). Read from `aura.shadows.paper`.
extension AuraPaperReach on AuraPaperGeometry {
  /// The shift of shadow copy [i] (1 to [copies]) of a sheet at lift [k]: down and to the right,
  /// in screen space. One light throws every shadow, so it does not mirror in right to left.
  Offset offset(double k, int i) => Offset(copyX * k * i, copyY * k * i);

  /// The room a host that clips must keep round a sheet or strip at lift [k], past its outline,
  /// in screen space. Left and top are the night rim's; right and bottom are the farthest copy's
  /// shift plus its growth.
  EdgeInsets reach(double k) {
    final double lift = math.max(0, k);
    final double grow = spread * lift * copies / 2;
    return EdgeInsets.fromLTRB(
      math.max(0, -rim.dx),
      math.max(0, -rim.dy),
      copyX * lift * copies + grow,
      copyY * lift * copies + grow,
    );
  }
}

/// Draws marks on [canvas] as sheets and strips of card (paper.md, Contract).
///
/// Every shadow is [AuraPaperGeometry.copies] unblurred copies of the outline in
/// `charts.paper.shadow`, each drawn once with plain source-over, so they darken toward the
/// sheet. At night a rim copy in `charts.paper.rim` lights the top and left edges (the light does
/// not move with the reading direction); by day the rim is transparent and nothing is drawn for
/// it. [opacity] fades a mark and its shadow together.
class AuraPaperPainter {
  AuraPaperPainter(this.canvas, {required this.geometry, required this.colors});

  /// A painter with the theme's paper geometry and paper colours.
  AuraPaperPainter.of(Canvas canvas, AuraThemeData theme)
    : this(canvas, geometry: theme.shadows.paper, colors: theme.colors.charts.paper);

  final Canvas canvas;

  /// `aura.shadows.paper`.
  final AuraPaperGeometry geometry;

  /// `aura.colors.charts.paper`: the shadow and rim colours.
  final AuraChartsPaperColors colors;

  /// A sheet of card cut to [path], lifted by [k]: its shadow, its night rim, then its face in
  /// [color]. The path may have holes; it is filled even-odd.
  void sheet(Path path, Color color, double k, {double opacity = 1}) {
    final double o = _unit(opacity);
    if (o <= 0) return;
    final Path shape = _evenOdd(path);
    if (k > 0) {
      _shadow(shape, k, o);
      _rim(shape, o, null);
    }
    canvas.drawPath(shape, Paint()..color = _fade(color, o));
  }

  /// A sheet's shadow alone, with no rim and no face.
  void shadowOf(Path path, double k, {double opacity = 1}) {
    final double o = _unit(opacity);
    if (k <= 0 || o <= 0) return;
    _shadow(_evenOdd(path), k, o);
  }

  /// A sheet's shadow and night rim, without its face: for a face another widget or library
  /// draws.
  void liftOf(Path path, double k, {double opacity = 1}) {
    final double o = _unit(opacity);
    if (k <= 0 || o <= 0) return;
    final Path shape = _evenOdd(path);
    _shadow(shape, k, o);
    _rim(shape, o, null);
  }

  /// A band of card [width] wide along [path], round-capped and round-joined, lifted by [k].
  void strip(Path path, Color color, double width, double k, {double opacity = 1}) {
    final double o = _unit(opacity);
    // A band with no width is nothing; a zero stroke width would draw a hairline.
    if (o <= 0 || width <= 0) return;
    if (k > 0) {
      final Color ink = _fade(colors.shadow, o);
      for (int i = 1; i <= geometry.copies; i++) {
        // A single stroke covers each pixel once, so a copy needs no clip.
        canvas.drawPath(path.shift(geometry.offset(k, i)), _band(ink, width + geometry.spread * k * i));
      }
      _rim(path, o, width);
    }
    canvas.drawPath(path, _band(_fade(color, o), width));
  }

  void _shadow(Path shape, double k, double o) {
    final Color ink = _fade(colors.shadow, o);
    for (int i = 1; i <= geometry.copies; i++) {
      final Path copy = shape.shift(geometry.offset(k, i))..fillType = PathFillType.evenOdd;
      canvas.drawPath(copy, Paint()..color = ink);
      // The growth is a stroke centred on the copy's outline, kept outside the copy, so the ring
      // and the copy never lay ink on the same pixel twice. Even-odd over the rectangle and the
      // copy is the rectangle less the copy, holes included.
      final double width = geometry.spread * k * i;
      final Path outside = Path()
        ..fillType = PathFillType.evenOdd
        ..addRect(copy.getBounds().inflate(width + 1))
        ..addPath(copy, Offset.zero);
      canvas
        ..save()
        ..clipPath(outside)
        ..drawPath(
          copy,
          Paint()
            ..color = ink
            ..style = PaintingStyle.stroke
            ..strokeWidth = width
            ..strokeJoin = StrokeJoin.round,
        )
        ..restore();
    }
  }

  /// The rim copy, under the face: filled for a sheet, a band of [stripWidth] for a strip.
  void _rim(Path path, double o, double? stripWidth) {
    if (colors.rim.a == 0) return;
    final Color light = _fade(colors.rim, o);
    final Path moved = path.shift(geometry.rim);
    if (stripWidth == null) {
      canvas.drawPath(moved..fillType = PathFillType.evenOdd, Paint()..color = light);
    } else {
      canvas.drawPath(moved, _band(light, stripWidth));
    }
  }

  static Paint _band(Color color, double width) => Paint()
    ..color = color
    ..style = PaintingStyle.stroke
    ..strokeWidth = width
    ..strokeCap = StrokeCap.round
    ..strokeJoin = StrokeJoin.round;

  static double _unit(double opacity) => opacity.clamp(0.0, 1.0);

  static Color _fade(Color color, double o) => o >= 1 ? color : color.withValues(alpha: color.a * o);

  // The caller's path is left as it was: a copy takes the even-odd rule when it needs to.
  static Path _evenOdd(Path path) =>
      path.fillType == PathFillType.evenOdd ? path : (Path.from(path)..fillType = PathFillType.evenOdd);
}

/// A rounded rectangle, its corner radius capped at half the shorter side.
Path auraPaperRRect(Rect rect, double radius) {
  final double r = math.max(0, math.min(radius, rect.shortestSide / 2));
  return Path()
    ..fillType = PathFillType.evenOdd
    ..addRRect(RRect.fromRectAndRadius(rect, Radius.circular(r)));
}

/// A rounded rectangle with its own radius at each corner. Radii too large for the sides are
/// scaled down together, so a pill radius gives a pill.
Path auraPaperRRectFrom(RRect rrect) => Path()
  ..fillType = PathFillType.evenOdd
  ..addRRect(rrect.scaleRadii());

/// A slice of a ring between radii [inner] and [outer] about [center], running clockwise from
/// [start] (radians, 0 at three o'clock) through [sweep], its four corners rounded by up to
/// [fillet]. A sweep of a full turn is a ring; [inner] 0 is a slice of a pie, with sharp corners.
Path auraPaperArc(Offset center, double inner, double outer, double start, double sweep, double fillet) {
  final Path path = Path()..fillType = PathFillType.evenOdd;
  final double rIn = math.max(0, inner);
  if (sweep <= 0 || outer <= rIn) return path;
  if (sweep >= 2 * math.pi - _fullTurnTolerance) {
    path.addOval(Rect.fromCircle(center: center, radius: outer));
    if (rIn > 0) path.addOval(Rect.fromCircle(center: center, radius: rIn));
    return path;
  }
  final double end = start + sweep;
  final double r = math.max(0, math.min(fillet, math.min((outer - rIn) / 2, sweep * rIn / 2)));
  final double aOut = r / outer;
  final double aIn = rIn > 0 ? r / rIn : 0;
  Offset at(double radius, double angle) => center + Offset.fromDirection(angle, radius);
  void corner(Offset control, Offset to) => path.quadraticBezierTo(control.dx, control.dy, to.dx, to.dy);

  final Offset first = at(outer - r, start);
  path.moveTo(first.dx, first.dy);
  if (r > 0) corner(at(outer, start), at(outer, start + aOut));
  path.arcTo(Rect.fromCircle(center: center, radius: outer), start + aOut, sweep - 2 * aOut, false);
  if (r > 0) corner(at(outer, end), at(outer - r, end));
  final Offset down = at(rIn + r, end);
  path.lineTo(down.dx, down.dy);
  if (rIn > 0) {
    if (r > 0) corner(at(rIn, end), at(rIn, end - aIn));
    path.arcTo(Rect.fromCircle(center: center, radius: rIn), end - aIn, -(sweep - 2 * aIn), false);
    if (r > 0) corner(at(rIn, start), at(rIn + r, start));
  }
  return path..close();
}

/// A dashed line as a row of separate strips, one per dash, each lifted by [k] (paper.md,
/// Helpers). Every contour of [path] starts with a dash; a dash is [dash] long caps included,
/// and [gap] apart from the next.
void auraPaperDashes(
  AuraPaperPainter paper,
  Path path,
  Color color,
  double width,
  double dash,
  double gap,
  double k, {
  double opacity = 1,
}) {
  if (dash <= 0 || width <= 0) return;
  final double step = dash + math.max(0, gap);
  for (final PathMetric contour in path.computeMetrics()) {
    final double length = contour.length;
    for (double d = 0; d < length; d += step) {
      // Round caps add half the width at each end, so the band is inset by that much.
      final double from = d + width / 2;
      final double to = math.min(length, d + dash - width / 2);
      if (to > from) {
        paper.strip(contour.extractPath(from, to), color, width, k, opacity: opacity);
        continue;
      }
      // A dash no longer than its own caps is a round dot of card, at the dash's middle.
      final Tangent? middle = contour.getTangentForOffset((d + math.min(length, d + dash)) / 2);
      if (middle == null) continue;
      paper.sheet(
        Path()..addOval(Rect.fromCircle(center: middle.position, radius: width / 2)),
        color,
        k,
        opacity: opacity,
      );
    }
  }
}

/// A rectangle of card in [color], lifted by [k], with [child] on it (paper.md, AuraPaperSheet).
///
/// The sheet is the box this widget is given; its shadow falls outside the box, down and to the
/// right, by up to `aura.shadows.paper.reach(k)`, so a host that clips must leave that room.
/// Without a child it is as small as its constraints allow. Decorative: no semantics.
class AuraPaperSheet extends StatelessWidget {
  const AuraPaperSheet({
    super.key,
    required this.color,
    required this.k,
    this.borderRadius = BorderRadius.zero,
    this.opacity = 1,
    this.child,
  });

  /// The card's colour, usually a [PaperCardRole] or a chart colour.
  final Color color;

  /// The lift: one of `aura.shadows.paper.lift`, or a value between them while it animates.
  final double k;

  /// Corners, resolved for the reading direction.
  final BorderRadiusGeometry borderRadius;

  /// Fades the sheet and its shadow together: `aura.shadows.paper.inactive` for the peers of a
  /// selected datum.
  final double opacity;

  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final BorderRadius corners = borderRadius.resolve(Directionality.maybeOf(context));
    // Three pieces, back to front, so the gallery can pull the shadow and the night rim away
    // from the card. Together they paint exactly what `sheet` paints.
    Widget piece(_Piece piece, Widget child) => AuraPart.around(
      id: piece.name,
      builder: (BuildContext context, bool drawn, Widget child) => CustomPaint(
        painter: drawn
            ? _SheetPainter(
                piece: piece,
                color: color,
                k: k,
                corners: corners,
                opacity: opacity,
                geometry: aura.shadows.paper,
                colors: aura.colors.charts.paper,
              )
            : null,
        child: child,
      ),
      child: child,
    );
    return piece(_Piece.shadow, piece(_Piece.rim, piece(_Piece.face, child ?? const SizedBox.shrink())));
  }
}

/// The pieces of a sheet, by their part ids.
enum _Piece { shadow, rim, face }

class _SheetPainter extends CustomPainter {
  const _SheetPainter({
    required this.piece,
    required this.color,
    required this.k,
    required this.corners,
    required this.opacity,
    required this.geometry,
    required this.colors,
  });

  final _Piece piece;
  final Color color;
  final double k;
  final BorderRadius corners;
  final double opacity;
  final AuraPaperGeometry geometry;
  final AuraChartsPaperColors colors;

  @override
  void paint(Canvas canvas, Size size) {
    if (size.isEmpty) return;
    final AuraPaperPainter paper = AuraPaperPainter(canvas, geometry: geometry, colors: colors);
    final Path shape = auraPaperRRectFrom(corners.toRRect(Offset.zero & size));
    final double o = AuraPaperPainter._unit(opacity);
    switch (piece) {
      case _Piece.shadow:
        paper.shadowOf(shape, k, opacity: o);
      case _Piece.rim:
        if (k > 0 && o > 0) paper._rim(shape, o, null);
      case _Piece.face:
        paper.sheet(shape, color, 0, opacity: o);
    }
  }

  @override
  bool shouldRepaint(_SheetPainter old) =>
      old.piece != piece ||
      old.color != color ||
      old.k != k ||
      old.corners != corners ||
      old.opacity != opacity ||
      !identical(old.geometry, geometry) ||
      old.colors.shadow != colors.shadow ||
      old.colors.rim != colors.rim;
}
