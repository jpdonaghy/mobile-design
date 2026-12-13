// The rail of AuraRangePicker in `material: glass` (range-picker.md, Glass). The track, its marks
// and the selection are painted with their paper lift beneath an AuraLensField whose lenses are
// the thumbs: each rests as the flat dot, opens under a press, follows the finger and glides to
// its stop. The picker keeps its gestures, values, callbacks and semantics; this only moves and
// draws.
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../glass/lens_scene.dart' show kThroughSteps;
import '../glass/motion.dart' show Spring, glassStep, stepSpring;
import '../paper/paper.dart';
import '../pressable/shown_state.dart';
import 'range_picker_logic.dart';
import 'range_picker_rail.dart';

/// Open, a thumb is this many times as wide as it is tall (range-picker.md, Glass: Press and
/// drag). It is as tall as the swollen track plus `s1` above and below.
const double _openAspect = 1.3;

/// A thumb gliding to its stop stays open until it is this share of its dot from it, as the lens
/// track's lens does (range-picker.md, Glass: Let go; estimated, not in the spec).
const double _arrivedShare = 0.06;

/// A press away from a thumb calls it over on the slide spring; once the finger drags, the thumb
/// comes onto the finger's spring over this long, in seconds, as the lens track's lens does
/// (estimated, not in the spec).
const double _catchTime = 0.25;

/// A thumb this open or less is shut: another thumb's open lens sees it beneath as its dot.
const double _shut = 0.01;

/// The field lets the track's swell, and a lens, follow the press spring past open by this much at
/// most; the track is painted here and the focus ring follows the lens, so they repeat the field's
/// arithmetic.
const double _swellOvershoot = 1.15;

/// The field draws a lens shut past closed by this much at most, as its spring settles.
const double _lensUndershoot = -0.12;

/// The finger holding a thumb: which one, where it is along the rail (logical, from the start
/// edge), and whether it has moved since it pressed.
typedef RangeGlassHand = ({RangeRailPiece piece, double x, bool moved});

/// One frame of the glass rail: where the thumbs stand (logical, from the start edge; null with
/// one thumb), each thumb's lens as drawn (for the focus ring to go round), and the field to lay
/// out in the track's place.
typedef RangeGlassFrame = ({double? lowX, double highX, Size? lowLens, Size highLens, Widget field});

/// Moves the thumbs and builds the lens field; [builder] lays the frame out as the picker's rail.
class RangeGlassRail extends StatefulWidget {
  const RangeGlassRail({
    super.key,
    required this.metrics,
    required this.width,
    required this.dot,
    required this.anchor,
    required this.rtl,
    required this.hand,
    required this.builder,
  });

  /// The flat rail's numbers and the thumbs' stops.
  final RangeRailMetrics metrics;

  /// The rail's width.
  final double width;

  /// The thumb's dot at rest.
  final double dot;

  /// The anchor's kept stop, if there is one.
  final int? anchor;
  final bool rtl;

  /// The picker's finger, while it holds a thumb.
  final ValueListenable<RangeGlassHand?> hand;
  final Widget Function(BuildContext context, RangeGlassFrame frame) builder;

  @override
  State<RangeGlassRail> createState() => _RangeGlassRailState();
}

/// One thumb's motion: where it stands along the rail and how open it is.
class _Thumb {
  final Spring x = Spring();
  final Spring open = Spring();

  /// 1 while a press away from the thumb calls it over; falls to 0 once the finger drags it.
  double calling = 0;
}

class _RangeGlassRailState extends State<RangeGlassRail> with SingleTickerProviderStateMixin {
  late final Ticker _ticker = createTicker(_tick);
  Duration? _last;
  final _Thumb _low = _Thumb();
  final _Thumb _high = _Thumb();
  RangeGlassHand? _hand;

  /// The thumb last pressed: drawn over the other.
  RangeRailPiece _top = RangeRailPiece.highThumb;

  /// Held open by the gallery's shown state.
  bool _shown = false;
  AuraLensMotion? _motion;

  RangeRailMetrics get _m => widget.metrics;
  bool get _single => _m.low == null;

  List<RangeRailPiece> get _pieces => _single
      ? const <RangeRailPiece>[RangeRailPiece.highThumb]
      : const <RangeRailPiece>[RangeRailPiece.lowThumb, RangeRailPiece.highThumb];

  _Thumb _thumb(RangeRailPiece piece) => piece == RangeRailPiece.lowThumb ? _low : _high;

  double _stopX(int i) => rangeStopX(i, _m.stops, _m.track / 2, math.max(0, widget.width - _m.track));

  /// Where [piece]'s stop is.
  double _home(RangeRailPiece piece) => _stopX(piece == RangeRailPiece.lowThumb ? _m.low! : _m.high);

  /// The span a held thumb follows the finger in: the stops it may take (range-picker.md,
  /// Constraints).
  (double, double) _limits(RangeRailPiece piece) {
    final int n = _m.stops;
    if (piece == RangeRailPiece.lowThumb) return (_stopX(0), _stopX(rangeMoveLow(n - 1, _m.high)));
    final int? low = _m.low;
    return (_stopX(low == null ? 0 : rangeMoveHigh(0, low, n)), _stopX(n - 1));
  }

  @override
  void initState() {
    super.initState();
    _hand = widget.hand.value;
    widget.hand.addListener(_handMoved);
    _place();
  }

  @override
  void didUpdateWidget(RangeGlassRail old) {
    super.didUpdateWidget(old);
    if (old.hand != widget.hand) {
      old.hand.removeListener(_handMoved);
      widget.hand.addListener(_handMoved);
      _hand = widget.hand.value;
    }
    final RangeRailMetrics was = old.metrics;
    if (old.width != widget.width ||
        was.stops != _m.stops ||
        was.track != _m.track ||
        (was.low == null) != (_m.low == null)) {
      // A new layout, or a thumb more or fewer, is taken at once: nothing glides because the
      // window changed.
      _place();
    } else if (was.low != _m.low || was.high != _m.high) {
      // A value set by a key, an assistive action or the caller: the thumb glides to it.
      _wake();
    }
  }

  @override
  void dispose() {
    widget.hand.removeListener(_handMoved);
    _ticker.dispose();
    super.dispose();
  }

  /// Puts each thumb on its stop, shut.
  void _place() {
    for (final RangeRailPiece piece in _pieces) {
      _thumb(piece)
        ..x.rest(_home(piece))
        ..open.rest(0);
    }
    _wake();
  }

  void _handMoved() {
    final RangeGlassHand? hand = widget.hand.value;
    if (hand != null && _hand?.piece != hand.piece) {
      // A new press opens the thumb where it stands. Pressed away from its hit box, the thumb is
      // called over on the slide spring until the finger drags it.
      _top = hand.piece;
      final _Thumb t = _thumb(hand.piece);
      t.calling = (hand.x - t.x.x).abs() <= _m.hitBox / 2 ? 0 : 1;
    }
    _hand = hand;
    _wake();
  }

  void _wake() {
    if (_ticker.isActive) return;
    _last = null;
    _ticker.start();
  }

  void _tick(Duration now) {
    final double dt = glassStep(_last, now, 1);
    _last = now;
    final bool moving = _step(dt);
    setState(() {});
    if (!moving) _ticker.stop();
  }

  /// Advances every thumb by [dt] seconds; true while any still moves.
  bool _step(double dt) {
    final AuraLensMotion? motion = _motion;
    if (motion == null) return false;
    final double arrived = widget.dot * _arrivedShare;
    bool moving = false;
    for (final RangeRailPiece piece in _pieces) {
      final _Thumb t = _thumb(piece);
      final RangeGlassHand? hand = _hand?.piece == piece ? _hand : null;
      final double goal;
      AuraGlassSpring spring = motion.slide;
      if (hand == null) {
        goal = _home(piece);
      } else {
        // Held: on the finger, between the stops the thumb may take.
        final (double from, double to) = _limits(piece);
        goal = hand.x.clamp(from, to);
        if (t.calling > 0 && hand.moved) {
          t.calling = (t.x.x - goal).abs() <= arrived ? 0 : math.max(0, t.calling - dt / _catchTime);
        }
        spring = (
          omega: _lerp(motion.drag.omega, motion.slide.omega, t.calling),
          zeta: _lerp(motion.drag.zeta, motion.slide.zeta, t.calling),
        );
      }
      if (stepSpring(t.x, goal, spring, dt)) moving = true;
      final bool travelling = hand == null && (t.x.x - goal).abs() > arrived;
      final bool open = hand != null || travelling || (_shown && piece == _top);
      if (stepSpring(t.open, open ? 1 : 0, motion.press, dt)) moving = true;
    }
    return moving;
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors colors = aura.colors;
    final AuraGlassTokens glass = aura.glass;
    final AuraPaperGeometry paper = aura.shadows.paper;
    _motion = AuraLensMotion.of(glass);
    final bool shown = AuraShownState.maybeOf(context)?.pressed ?? false;
    if (shown != _shown) {
      _shown = shown;
      _wake();
    }

    final RangeRailMetrics m = _m;
    final double width = widget.width;
    final double t = m.track;
    final double dot = widget.dot;
    double seen(double x) => widget.rtl ? width - x : x;

    // Open, a thumb is as tall as the swollen track plus s1 above and below, and 1.3 x as wide.
    final double swellY = t * glass.trackSwell / 2;
    final double openHeight = t + 2 * swellY + 2 * m.gap;
    final Offset grow = Offset((openHeight * _openAspect - dot) / 2, (openHeight - dot) / 2);
    // How far the track grows with a thumb fully open: the field's own rule, which keeps the open
    // thumb concentric with the track's round ends (glass.md, Tokens > Press).
    final Offset fullSwell = Offset(math.max(0, grow.dx - grow.dy) + swellY, swellY);

    // The thumb in hand, or the one last pressed, is drawn over the other.
    final List<RangeRailPiece> order = _single
        ? const <RangeRailPiece>[RangeRailPiece.highThumb]
        : _top == RangeRailPiece.lowThumb
        ? const <RangeRailPiece>[RangeRailPiece.highThumb, RangeRailPiece.lowThumb]
        : const <RangeRailPiece>[RangeRailPiece.lowThumb, RangeRailPiece.highThumb];
    Rect dotAt(RangeRailPiece piece) =>
        Rect.fromCenter(center: Offset(seen(_thumb(piece).x.x), t / 2), width: dot, height: dot);
    double most = 0;
    for (final RangeRailPiece piece in order) {
      most = math.max(most, _thumb(piece).open.x);
    }

    final double lowX = _single ? 0 : _low.x.x - t / 2;
    final double highX = _high.x.x + t / 2;
    final int? anchor = widget.anchor;
    final _Beneath beneath = _Beneath(
      width: width,
      track: t,
      pill: aura.radii.pill,
      rtl: widget.rtl,
      stops: <double>[for (int i = 0; i < m.stops; i++) seen(_stopX(i))],
      anchor: anchor,
      markTop: m.gap + m.dividerDrop,
      markWidth: m.dividerWidth,
      markHeight: m.dividerHeight,
      anchorWidth: m.anchorWidth,
      selection: Rect.fromLTRB(math.min(seen(lowX), seen(highX)), 0, math.max(seen(lowX), seen(highX)), t),
      dots: <(Rect, double)>[for (final RangeRailPiece piece in order) (dotAt(piece), _thumb(piece).open.x)],
      // On screen the track grows with the most open thumb; in the picture an open lens reads, in
      // the field's steps.
      restSwell: fullSwell * most.clamp(0, _swellOvershoot),
      throughSwell: fullSwell * ((most.clamp(0, 1) * kThroughSteps).round() / kThroughSteps),
      trackColor: colors.surfaces.surface2,
      markColor: colors.hairlines.lineStrong,
      selectionColor: colors.brand.primary,
      anchorColor: anchor != null && (m.low ?? 0) <= anchor && anchor <= m.high
          ? colors.brand.ink
          : colors.hairlines.lineControl,
      dotColor: colors.brand.ink,
      trackLift: paper.lift.printed,
      selectionLift: paper.lift.strip,
      dotLift: paper.lift.card,
      geometry: paper,
      paperColors: colors.charts.paper,
    );

    final Widget field = AuraLensField(
      lenses: <AuraFieldLens>[
        for (final RangeRailPiece piece in order)
          AuraFieldLens(box: dotAt(piece), openness: _thumb(piece).open.x, grow: grow),
      ],
      look: AuraLensTrackLook(
        // The field's own fill of the rail is clear: the track is a sheet of card whose lift lies
        // beneath its face, so it is painted with the marks, at the field's swell.
        track: colors.surfaces.surface2.withValues(alpha: 0),
        thumb: colors.brand.ink,
        line: colors.brand.ink,
        lineWidth: 0,
        contentKey: beneath.key,
      ),
      rail: Offset.zero & Size(width, t),
      railRadius: math.min(aura.radii.pill, t / 2),
      paintBeneath: (Canvas canvas, Size size, AuraLensLayer layer) => beneath.paint(canvas, layer),
      restFrost: 1,
      restStrength: 0,
    );
    // A lens as the field draws it: the dot grown by how open it is, a little past either end
    // while its spring settles.
    Size lens(RangeRailPiece piece) {
      final double p = _thumb(piece).open.x.clamp(_lensUndershoot, _swellOvershoot);
      return Size(dot + 2 * grow.dx * p, dot + 2 * grow.dy * p);
    }

    return widget.builder(context, (
      lowX: _single ? null : _low.x.x,
      highX: _high.x.x,
      lowLens: _single ? null : lens(RangeRailPiece.lowThumb),
      highLens: lens(RangeRailPiece.highThumb),
      field: field,
    ));
  }
}

double _lerp(double a, double b, double t) => a + (b - a) * t;

/// What lies on the rail beneath the thumbs, in the field's box (the track's), as the flat rail
/// draws it: the track, the step marks, the selection and the anchor mark with their lift.
/// [key] changes with everything an open lens reads, so the glass takes its pictures again.
class _Beneath {
  _Beneath({
    required this.width,
    required this.track,
    required this.pill,
    required this.rtl,
    required this.stops,
    required this.anchor,
    required this.markTop,
    required this.markWidth,
    required this.markHeight,
    required this.anchorWidth,
    required this.selection,
    required this.dots,
    required this.restSwell,
    required this.throughSwell,
    required this.trackColor,
    required this.markColor,
    required this.selectionColor,
    required this.anchorColor,
    required this.dotColor,
    required this.trackLift,
    required this.selectionLift,
    required this.dotLift,
    required this.geometry,
    required this.paperColors,
  });

  final double width;
  final double track;
  final double pill;
  final bool rtl;

  /// Each kept stop's x as drawn.
  final List<double> stops;
  final int? anchor;
  final double markTop;
  final double markWidth;
  final double markHeight;
  final double anchorWidth;
  final Rect selection;

  /// Each thumb's dot and how open its lens is, back to front.
  final List<(Rect, double)> dots;

  /// How far the track has grown on screen, and in the picture the open lens reads.
  final Offset restSwell;
  final Offset throughSwell;
  final Color trackColor;
  final Color markColor;
  final Color selectionColor;
  final Color anchorColor;
  final Color dotColor;
  final double trackLift;
  final double selectionLift;
  final double dotLift;
  final AuraPaperGeometry geometry;
  final AuraChartsPaperColors paperColors;

  late final int key = Object.hash(
    width,
    track,
    pill,
    rtl,
    Object.hashAll(stops),
    anchor,
    selection,
    Object.hashAll(<Rect>[
      for (final (Rect box, double open) in dots)
        if (open <= _shut) box,
    ]),
    throughSwell,
    Object.hash(trackColor, markColor, selectionColor, anchorColor, dotColor),
    Object.hash(
      trackLift,
      selectionLift,
      dotLift,
      identityHashCode(geometry),
      paperColors.shadow,
      paperColors.rim,
    ),
    Object.hash(markTop, markWidth, markHeight, anchorWidth),
  );

  void paint(Canvas canvas, AuraLensLayer layer) {
    final bool rest = layer == AuraLensLayer.rest;
    final AuraPaperPainter paper = AuraPaperPainter(canvas, geometry: geometry, colors: paperColors);
    final Offset swell = rest ? restSwell : throughSwell;
    _sheet(
      canvas,
      paper,
      Rect.fromLTRB(-swell.dx, -swell.dy, width + swell.dx, track + swell.dy),
      trackColor,
      trackLift,
    );
    // The step marks lie under the selection, which covers those inside it; none at the anchor.
    final Paint mark = Paint()..color = markColor;
    for (int j = 0; j < stops.length; j++) {
      if (j == anchor) continue;
      canvas.drawRect(Rect.fromLTWH(stops[j] - markWidth / 2, markTop, markWidth, markHeight), mark);
    }
    _sheet(canvas, paper, selection, selectionColor, selectionLift);
    final int? a = anchor;
    if (a != null) {
      canvas.drawRect(
        Rect.fromLTWH(stops[a] - anchorWidth / 2, markTop, anchorWidth, markHeight),
        Paint()..color = anchorColor,
      );
    }
    for (final (Rect box, double open) in dots) {
      if (rest) {
        // The dot's lift: its face is the shut lens, drawn over it. The lift goes as it opens.
        final double fade = 1 - open.clamp(0, 1);
        _mirrored(canvas, box, () => paper.liftOf(_shape(box), dotLift, opacity: fade));
      } else if (open <= _shut) {
        // A shut thumb lies beneath another's open lens as its dot.
        _sheet(canvas, paper, box, dotColor, dotLift);
      }
    }
  }

  Path _shape(Rect box) => auraPaperRRectFrom(RRect.fromRectAndRadius(box, Radius.circular(pill)));

  void _sheet(Canvas canvas, AuraPaperPainter paper, Rect box, Color color, double k) =>
      _mirrored(canvas, box, () => paper.sheet(_shape(box), color, k));

  /// Its shadow falls toward the end, so it mirrors in right to left about the shape's own
  /// middle, as the flat sheet is flipped (range-picker.md, Elevation).
  void _mirrored(Canvas canvas, Rect box, VoidCallback draw) {
    if (!rtl) {
      draw();
      return;
    }
    canvas
      ..save()
      ..translate(2 * box.center.dx, 0)
      ..scale(-1, 1);
    draw();
    canvas.restore();
  }
}
