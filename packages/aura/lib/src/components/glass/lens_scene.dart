import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';
import 'package:flutter/painting.dart';

import '../../theme/aura_glass.dart';
import 'lens.dart';
import 'motion.dart';
import 'pane.dart';

/// The drawing half of a rail and its lenses, shared by [AuraLensTrack] (one lens on slots it
/// moves itself) and [AuraLensField] (lenses a component moves): the pictures a lens reads, the
/// rail as a pane that swells, the lens opening from the component's flat thumb, the rail's
/// edge bent behind the lens, and what rides on the lens. One implementation, so the two look
/// the same (the glass primitive, Layout & behaviour).

/// What lies beneath an open lens is taken again in this many steps of its press: each is a new
/// picture, so they are few (the glass primitive, Layout & behaviour: pictures in steps).
const int kThroughSteps = 8;

/// Room round a lens for its growth and its shadow, logical pixels: across, and above and below
/// as shares of the lens's height plus a margin.
const double kLensPadX = 28;
const double kLensPadTopShare = 0.3;
const double kLensPadTopRoom = 6;
const double kLensPadBottomShare = 1.1;
const double kLensPadBottomRoom = 8;

/// The colours a rail and its lenses are drawn with: the component's flat look, which the glass
/// opens from and closes to. What is written on the rail is the component's to paint.
@immutable
class AuraLensTrackLook {
  const AuraLensTrackLook({
    this.surface,
    required this.track,
    required this.thumb,
    required this.line,
    required this.lineWidth,
    this.focus,
    required this.contentKey,
    this.paneFrost,
  });

  /// The ground the control is on; null (or clear) where it is not known. With no backdrop
  /// declared, an open lens is then clear where nothing lies beneath it (outside the rail and what
  /// is written on it): what is really there shows through, unbent, under the lens's light and
  /// shadow. Its lights take `surfaces.paper` as the ground.
  final Color? surface;

  /// Whether [surface] is a ground: given and not clear.
  bool get knowsGround => (surface?.a ?? 0) > 0;

  /// This look with [paper] as its ground where it knows none.
  AuraLensTrackLook grounded(Color paper) => knowsGround
      ? this
      : AuraLensTrackLook(
          surface: paper,
          track: track,
          thumb: thumb,
          line: line,
          lineWidth: lineWidth,
          focus: focus,
          contentKey: contentKey,
          paneFrost: paneFrost,
        );

  /// The rail's fill, flat or as the tint of a glass rail.
  final Color track;

  /// The flat thumb's fill: a closed lens.
  final Color thumb;

  /// The flat thumb's hairline.
  final Color line;
  final double lineWidth;

  /// A lens track's focus ring; `wayfinding.focus` unless given. A lens field draws none: focus
  /// is the component's.
  final Color? focus;

  /// Changes when what is painted on the rail does, so the glass takes its pictures again.
  final Object contentKey;

  /// How much of [track]'s colour a glass rail has; null is the theme's `paneFrost`.
  final double? paneFrost;

  @override
  bool operator ==(Object other) =>
      other is AuraLensTrackLook &&
      other.surface == surface &&
      other.track == track &&
      other.thumb == thumb &&
      other.line == line &&
      other.lineWidth == lineWidth &&
      other.focus == focus &&
      other.contentKey == contentKey &&
      other.paneFrost == paneFrost;

  @override
  int get hashCode => Object.hash(surface, track, thumb, line, lineWidth, focus, contentKey, paneFrost);
}

/// The rail as a pane of glass, grown by [swell] at each end and at each side: a light blur of
/// what is behind, tinted, bending at its rim. [rail] is in the same box as [quad]. Its optics
/// are a pane's of its height at rest, grown with it.
LensFrame railPaneFrame({
  required Rect quad,
  required Rect rail,
  required double radius,
  required Offset swell,
  required AuraLensTrackLook look,
  required AuraGlassTokens glass,
}) {
  final Rect pane = Rect.fromLTRB(
    -quad.left + rail.left - swell.dx,
    -quad.top + rail.top - swell.dy,
    -quad.left + rail.right + swell.dx,
    -quad.top + rail.bottom + swell.dy,
  );
  return glassPaneFrame(
    quad: quad.size,
    pane: pane,
    radius: radius + swell.dy,
    tint: look.track,
    surface: look.surface!,
    glass: glass,
    frost: look.paneFrost,
    opticsHeight: grownOpticsHeight(rail.height, pane.height, glass),
  );
}

/// The flat rail, grown by [swell] at each end and at each side.
RRect grownRail(Rect rail, double radius, Offset swell) => RRect.fromRectAndRadius(
  Rect.fromLTRB(rail.left - swell.dx, rail.top - swell.dy, rail.right + swell.dx, rail.bottom + swell.dy),
  Radius.circular(math.min(radius + swell.dy, rail.height / 2 + swell.dy)),
);

/// One lens on one frame (the reference's `view.lens`), on a quad of [quad] in the rail's box.
///
/// [cx], [cy], [w], [h] and [r] are the lens's box and corner as they stand now, closed; [pill]
/// keeps it a pill. [press] is how open it is, and may overshoot; [stretch] lengthens it along
/// its travel. It grows open by [swellWidth] and [swellHeight] of its own width and height.
/// [restHeight] is its height at rest. The lights are a lens track's: where a pointer leans the
/// rim ([lightAngle], [lightMix]), a landing's glow ([flash], [flashSpread], x [landLight]) and a
/// press's white ([shine] at [lightX], [lightY] from the centre). [look] has its ground
/// ([AuraLensTrackLook.grounded]); with [clear] the ground beneath is not known
/// ([LensFrame.clear]).
LensFrame openLensFrame({
  required Rect quad,
  required double cx,
  required double cy,
  required double w,
  required double h,
  required double r,
  required bool pill,
  required double press,
  double stretch = 0,
  required double restHeight,
  required double swellWidth,
  required double swellHeight,
  required AuraLensTrackLook look,
  required double restFrost,
  required double restStrength,
  required AuraGlassTokens glass,
  double lightAngle = -math.pi / 2,
  double lightMix = 0,
  double flash = 0,
  double flashSpread = 0,
  double landLight = 1,
  double shine = 0,
  double lightX = 0,
  double lightY = 0,
  bool clear = false,
}) {
  final Color surface = look.surface!;
  final double p = clampD(press, -0.12, 1.15);
  final double pc = clampD(press);
  final double frost = 1 - pc;
  // At rest the thumb may keep some of the glass's light (restStrength) and let some of what is
  // behind through (restFrost): the flat thumb keeps none and lets nothing.
  final double strength = math.max(pc, restStrength);
  // The optics follow the lens's own height, so they scale as it changes size.
  final double unit = h / kOptionUnits;
  final double swell = 1 + swellHeight * p;
  final double k = math.max(0, stretch);
  final double hx = (w / 2) * (1 + swellWidth * p) * (1 + k);
  final double hy = (h / 2) * swell / math.sqrt(1 + k);
  final double bevel = lerpD(kOptionUnits * ClosedLens.bevelShare, glass.lensBevel, pc);
  // The thumb's corners, growing with the glass; a pill stays a pill.
  final double radius = pill ? 999 : math.min(r * swell, math.min(hx, hy));
  final double glow = math.max(0, flash);
  final double white = clampD(shine);
  final double pageL = 0.2126 * surface.r + 0.7152 * surface.g + 0.0722 * surface.b;
  return LensFrame(
    size: quad.size,
    unit: unit,
    cx: -quad.left + cx,
    cy: -quad.top + cy,
    hx: hx,
    hy: hy,
    radius: radius,
    // Shading deeper than a square corner would meet in diagonal seams: the bevel stays within
    // the corner, and the bend keeps the depth it has on a pill.
    bevel: pill ? bevel : math.min(bevel, (radius / unit) * kBevelPerRadius),
    band: pill ? 0 : bevel * ClosedLens.band,
    shadow: glass.lensShadow * lerpD(ClosedLens.shadow, 1, pc),
    shadowSoftness: glass.lensShadowSoftness * lerpD(ClosedLens.shadowSoftness, 1, pc),
    shadowOffset: glass.lensShadowOffset * lerpD(ClosedLens.shadowOffset, 1, pc),
    strength: strength,
    color: look.thumb,
    surface: surface,
    // The flat thumb's hairline, gone as the glass clears.
    border: look.line,
    borderAlpha: frost * restFrost,
    borderWidth: look.lineWidth,
    refract: lerpD(ClosedLens.refract, glass.lensRefract, pc) * lerpD(ClosedLens.refractFloor, 1, pc),
    magnify: glass.lensMagnify * pc,
    dispersion: glass.lensDispersion * pc,
    blurCenter: lerpD(glass.lensBlurCenter, ClosedLens.blur, frost),
    blurEdge: lerpD(glass.lensBlurEdge, ClosedLens.blur, frost),
    frost: frost * restFrost,
    frontMix: frost,
    restHeight: math.max(restHeight, h),
    lightAngle: lightAngle,
    lightMix: lightMix,
    glow: glow <= 0.004
        ? null
        : (
            x: 0,
            y: 0,
            r: restHeight * (LandLight.reach + LandLight.spread * clampD(flashSpread)),
            amount: glow * LandLight.amount * landLight,
          ),
    light: white <= 0
        ? null
        : (
            x: lightX,
            y: lightY,
            r: clampD(PressLight.size * 2 * math.max(hx, hy), PressLight.sizeMin, PressLight.sizeMax),
            white: white * lerpD(PressLight.strengthDark, PressLight.strength, smoothD(0.25, 0.6, pageL)),
          ),
    clear: clear,
  );
}

/// How far a rail that swells by [fullSwell] with its lens fully open has grown at one of the
/// [kThroughSteps] steps its pictures are taken in.
Offset stepSwell(Offset fullSwell, int through) => fullSwell * (through / kThroughSteps);

/// The rail seen through an open [frame], its edge turned in at the lens's wall: the rail as the
/// lens's picture has it, at the step of the press [pc] (glass.md, Tokens > Press).
LensBehind railBehind({
  required Rect quad,
  required Rect rail,
  required double radius,
  required Offset fullSwell,
  required double pc,
  required LensFrame frame,
  required AuraLensTrackLook look,
  required AuraGlassTokens glass,
}) {
  final LensFrame pane = railPaneFrame(
    quad: quad,
    rail: rail,
    radius: radius,
    swell: stepSwell(fullSwell, (pc * kThroughSteps).round()),
    look: look,
    glass: glass,
  );
  return (
    box: Rect.fromCenter(center: Offset(pane.cx, pane.cy), width: 2 * pane.hx, height: 2 * pane.hy),
    radius: pane.radius,
    shift: glass.behindShift * 2 * frame.hy * pc,
    reach: glass.behindReach * 2 * frame.hy,
    split: glass.behindSplit,
  );
}

/// What a lens reads, kept while what it was painted from holds: what lies beneath it, and, for
/// a rail of glass, what lies behind the rail.
class LensSceneCache {
  LensPictures? pictures;
  LensPictures? railPictures;
  Object? _key;
  Object? _railKey;

  /// [behind] paints the backdrop, [beneath] what is written on the rail, both in the rail's box.
  /// Their keys change with what they paint. With [rail] drawn ([railDrawn]) it is in the picture
  /// at [swell], as glass ([glassRail], with the shader) or flat in [look]'s track colour.
  void ensure({
    required Object behindKey,
    required Object beneathKey,
    required Rect quad,
    required double devicePixelRatio,
    required AuraGlassTokens glass,
    required LiquidGlass? lens,
    required ui.FragmentShader? railShader,
    required Rect? rail,
    required double railRadius,
    required bool glassRail,
    required bool railDrawn,
    bool samplesBackdrop = true,
    required Offset swell,
    required AuraLensTrackLook look,
    required void Function(Canvas canvas) behind,
    required void Function(Canvas canvas) beneath,
  }) {
    // A fully frosted, unlit lens mixes to its own colour. Keep its exact
    // shader, mask and edge, but don't record and blur three invisible panels.
    // The sampler still needs a valid image. Leave the previous cache key
    // alone so opening again checks the current geometry and content.
    if (!glassRail && !samplesBackdrop) {
      if (railPictures != null) dispose();
      pictures ??= LensPictures(back: LensPictures.picture(const Size(1, 3), 1, (_) {}), softSigma: 0);
      return;
    }
    // Pressing or choosing an option changes what the lens sees of the rail. What the rail sees
    // of the page stays the same until its source, position or sampling geometry changes.
    final Object source = (behindKey, quad, devicePixelRatio, glass);
    final Object? railKey = glassRail && rail != null && lens != null ? source : null;
    final Object key = (source, beneathKey, rail, railRadius, railKey != null, railDrawn, swell, look);
    if (_key == key && pictures != null) return;
    _key = key;
    pictures?.dispose();

    void toRail(Canvas c) => c.translate(-quad.left, -quad.top);

    if (_railKey != railKey) {
      _railKey = railKey;
      railPictures?.dispose();
      railPictures = railKey == null
          ? null
          : LensPictures.record(quad.size, devicePixelRatio, glass, (Canvas c) {
              toRail(c);
              behind(c);
            });
    }
    pictures = LensPictures.record(quad.size, devicePixelRatio, glass, (Canvas c) {
      c.save();
      toRail(c);
      behind(c);
      c.restore();
      final LensPictures? railPicture = railPictures;
      if (railDrawn && rail != null) {
        if (railPicture != null && lens != null) {
          // What the lens sees of the rail grows with the rail, in the same steps.
          lens.paint(
            c,
            railShader!,
            railPaneFrame(quad: quad, rail: rail, radius: railRadius, swell: swell, look: look, glass: glass),
            railPicture,
            devicePixelRatio,
          );
        }
        toRail(c);
        if (railPicture == null) c.drawRRect(grownRail(rail, railRadius, swell), Paint()..color = look.track);
      } else {
        toRail(c);
      }
      beneath(c);
    });
  }

  void dispose() {
    pictures?.dispose();
    railPictures?.dispose();
    pictures = null;
    railPictures = null;
    _key = null;
    _railKey = null;
  }
}

/// Draws the rail on screen as glass, from [cache]'s picture of what is behind it, grown by
/// [swell], melting into [near]; or flat where there is no such picture.
void paintRail(
  Canvas canvas, {
  required LensSceneCache cache,
  required Rect quad,
  required LiquidGlass lens,
  required ui.FragmentShader? shader,
  required Rect rail,
  required double radius,
  required Offset swell,
  required AuraLensTrackLook look,
  required AuraGlassTokens glass,
  required double devicePixelRatio,
  LensNear? near,
}) {
  final LensPictures? railPicture = cache.railPictures;
  if (railPicture == null) {
    canvas.drawRRect(grownRail(rail, radius, swell), Paint()..color = look.track);
    return;
  }
  canvas.save();
  canvas.translate(quad.left, quad.top);
  lens.paint(
    canvas,
    shader!,
    railPaneFrame(quad: quad, rail: rail, radius: radius, swell: swell, look: look, glass: glass),
    railPicture,
    devicePixelRatio,
    near: near,
  );
  canvas.restore();
}

/// Draws on screen, by [paint], what lies beneath [lenses] (each a frame and its centre on the
/// canvas): the rail and what is written on it, within [area]. Under a clear lens ([LensFrame.clear]) only the
/// ground may show, not the rail, which the lens's picture holds already, bent; so the lens's body
/// is left out, all but a device pixel at its edge, where a closed lens lies on the rail as on any
/// ground.
void paintUnderLenses(
  Canvas canvas,
  List<(LensFrame, Offset)> lenses,
  Rect area,
  double devicePixelRatio,
  void Function() paint,
) {
  final Path bodies = Path();
  for (final (LensFrame frame, Offset centre) in lenses) {
    if (!frame.clear) continue;
    final double r = math.min(frame.radius, math.min(frame.hx, frame.hy));
    bodies.addRRect(
      RRect.fromRectAndRadius(
        Rect.fromCenter(center: centre, width: 2 * frame.hx, height: 2 * frame.hy),
        Radius.circular(r),
      ).deflate(1 / devicePixelRatio),
    );
  }
  if (bodies.getBounds().isEmpty) {
    paint();
    return;
  }
  canvas.save();
  canvas.clipPath(
    Path.combine(PathOperation.difference, Path()..addRect(area.expandToInclude(bodies.getBounds())), bodies),
  );
  paint();
  canvas.restore();
}

/// Draws one lens [frame] on screen, reading [pictures], with the rail bent [behind] it.
void paintLens(
  Canvas canvas, {
  required Rect quad,
  required LiquidGlass lens,
  required ui.FragmentShader shader,
  required LensFrame frame,
  required LensPictures pictures,
  required double devicePixelRatio,
  LensBehind? behind,
}) {
  canvas.save();
  canvas.translate(quad.left, quad.top);
  lens.paint(canvas, shader, frame, pictures, devicePixelRatio, behind: behind);
  canvas.restore();
}

/// Lays what rides on a lens over it, cut to its shape and faded as it opens ([LensFrame.frontMix]).
/// It is drawn as shapes, not read from a picture: a picture is laid on the screen's pixels
/// wherever the lens happens to be, and between two pixels it comes out soft. [centre] is the
/// lens's centre in the rail's box.
void paintOnLens(Canvas canvas, LensFrame frame, Offset centre, void Function(Canvas canvas) draw) {
  final double mix = clampD(frame.frontMix);
  if (mix <= 0.004) return;
  final Rect box = Rect.fromCenter(center: centre, width: 2 * frame.hx, height: 2 * frame.hy);
  canvas.save();
  canvas.clipRRect(
    RRect.fromRectAndRadius(box, Radius.circular(math.min(frame.radius, box.shortestSide / 2))),
  );
  if (mix < 0.996) canvas.saveLayer(box, Paint()..color = Color.fromRGBO(0, 0, 0, mix));
  draw(canvas);
  if (mix < 0.996) canvas.restore();
  canvas.restore();
}
