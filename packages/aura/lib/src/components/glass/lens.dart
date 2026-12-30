import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/foundation.dart';

import '../../theme/aura_glass.dart';

/// The drawing half of glass: one frame of one body of glass is a [LensFrame], and
/// [LiquidGlass.paint] draws it with the fragment shader in `shaders/liquid_lens.frag`.
///
/// The model and its numbers are a port of the lens in Liquid Glass UI (MIT,
/// https://github.com/bilalgursen/liquid-glass): `GlassLens` and the uniforms its engine derives
/// from it. The look's own numbers are the theme's glass tokens (glass.md, Tokens); what is left
/// here is the model's inside: its design units and what the rim mirrors.

/// The shader is designed for glass 120 units tall; every optic it takes is in those units. A
/// pane is that tall (glass.md, Tokens).
const double kLensDesignHeight = 120;

/// A lens at rest, and a pressed pane, are designed 80 units tall: the reference's option, whose
/// optics were scaled to its 120-unit lens. The lens tokens are in these units (glass.md, Tokens).
const double kOptionUnits = 80;

/// The reference's lens lengths to this one's units: its 80-unit option is 1.35 x 80 of its own
/// 120-unit lens. Only the closed lens's own numbers ([ClosedLens]) are still scaled by it.
const double kOptics = (kOptionUnits * 1.35) / kLensDesignHeight;

/// The lens closed, at rest on its slot (the reference's `GlassLens` at rest). It opens from
/// these to the theme's lens tokens with the press. Lengths in [kOptionUnits] units.
abstract final class ClosedLens {
  /// The bevel at rest, as a share of the lens's own height in units.
  static const double bevelShare = 0.42;

  /// How far the rim moves the picture at rest, before the press scales it down further.
  static const double refract = 6 * kOptics;

  /// The blur of the closed lens, in the middle and at the rim: a frosted thumb.
  static const double blur = 4;

  /// The shadow, its softness and its drop at rest, as shares of the open lens's.
  static const double shadow = 0.55;
  static const double shadowSoftness = 0.6;
  static const double shadowOffset = 0.5;

  /// The rim's bend at rest, as a share of the open one's, which it grows from with the press.
  static const double refractFloor = 0.06;

  /// A rounded lens's band, as a share of its bevel.
  static const double band = 0.35;
}

/// A bevel stays within its corner: never wider than this x the corner radius, in units
/// (glass.md, Tokens > Pane: `paneBevel`). Deeper, the shading of two sides meets in a seam.
const double kBevelPerRadius = 1.2;

double lerpD(double a, double b, double t) => a + (b - a) * t;

double clampD(double v, [double a = 0, double b = 1]) => math.max(a, math.min(b, v));

double smoothD(double a, double b, double v) {
  final double t = clampD((v - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/// What the rim mirrors of its surroundings (the reference's `MIRROR`). Inside the model: these
/// values are the reference's, and the look's `paneMirror` scales them.
abstract final class LensMirror {
  static const double line = 1;
  static const double band = 0.7;
  static const double depth = 0.58;
  static const double gain = 1.8;
  static const double dim = 0.65;
  static const double reach = 0.55;
  static const double reachMin = 24;
  static const double reachMax = 96;
  static const double bounce = 0.6;
  static const double tint = 1;
}

/// The pictures a lens reads: what lies beneath it, sharp and at two softnesses, and what rides
/// on it. All four cover the quad the lens is drawn on.
class LensPictures {
  LensPictures({required this.back, required this.front, required this.softSigma, this.ownsFront = true});

  /// What lies beneath, three times, one above the other: sharp, blurred a little, blurred far.
  final ui.Image back;

  /// What is laid over the glass, cut to its shape.
  final ui.Image front;

  /// The deviation of the soft panel's blur, in device pixels.
  final double softSigma;

  /// Whether [front] is this object's to dispose of, or another's that lent it.
  final bool ownsFront;

  void dispose() {
    back.dispose();
    if (ownsFront) front.dispose();
  }

  static ui.Image? _nothing;

  /// One clear pixel: the front of glass that has nothing laid over it.
  static ui.Image get nothing => _nothing ??= picture(const ui.Size(1, 1), 1, (ui.Canvas canvas) {});

  /// One picture of a quad of [size], painted by [draw].
  static ui.Image picture(ui.Size size, double devicePixelRatio, void Function(ui.Canvas canvas) draw) {
    final ui.PictureRecorder recorder = ui.PictureRecorder();
    final ui.Canvas canvas = ui.Canvas(recorder);
    canvas.scale(devicePixelRatio);
    draw(canvas);
    final ui.Picture picture = recorder.endRecording();
    final ui.Image image = picture.toImageSync(
      (size.width * devicePixelRatio).ceil(),
      (size.height * devicePixelRatio).ceil(),
    );
    picture.dispose();
    return image;
  }

  /// Takes the pictures of a quad of [size]: [back] paints what lies beneath the glass. What is
  /// laid over it is [front], an image the caller keeps, or nothing. The soft and far panels are
  /// blurred by [glass]'s `paneBlur` and `paneFarBlur`; [softBlur] is the soft panel's own
  /// deviation, for a pane that asks for more.
  ///
  /// Record the backdrop's drawing commands once and replay them into all three panels. Keep the
  /// panels in one image: on the web each image reads back from the graphics card, and with a
  /// backdrop that moves that is paid every frame.
  static LensPictures record(
    ui.Size size,
    double devicePixelRatio,
    AuraGlassTokens glass,
    void Function(ui.Canvas canvas) back, {
    ui.Image? front,
    double? softBlur,
  }) {
    final double dpr = devicePixelRatio;
    final double soft = softBlur ?? glass.paneBlur;
    final int w = (size.width * dpr).ceil();
    final int h = (size.height * dpr).ceil();
    final ui.PictureRecorder source = ui.PictureRecorder();
    final ui.Rect bounds = ui.Rect.fromLTWH(0, 0, w.toDouble(), h.toDouble());
    back(ui.Canvas(source, bounds)..scale(dpr));
    final ui.Picture backdrop = source.endRecording();
    final ui.PictureRecorder recorder = ui.PictureRecorder();
    final ui.Canvas canvas = ui.Canvas(recorder);
    final List<double> sigmas = <double>[0, soft, glass.paneFarBlur];
    for (int k = 0; k < 3; k++) {
      final ui.Rect panel = ui.Rect.fromLTWH(0, (k * h).toDouble(), w.toDouble(), h.toDouble());
      canvas.save();
      canvas.clipRect(panel);
      if (k > 0) {
        final double sigma = sigmas[k] * dpr;
        canvas.saveLayer(
          panel,
          ui.Paint()
            ..imageFilter = ui.ImageFilter.blur(sigmaX: sigma, sigmaY: sigma, tileMode: ui.TileMode.clamp),
        );
      }
      canvas.translate(0, (k * h).toDouble());
      canvas.drawPicture(backdrop);
      if (k > 0) canvas.restore();
      canvas.restore();
    }
    final ui.Picture picture = recorder.endRecording();
    final ui.Image image = picture.toImageSync(w, 3 * h);
    backdrop.dispose();
    picture.dispose();
    return LensPictures(back: image, front: front ?? nothing, softSigma: soft * dpr, ownsFront: false);
  }
}

/// The sides of a pane that are cut: where it meets an edge that is not its own, as a sheet meets
/// the screen's sides and foot (glass.md, Layout & behaviour: Cut sides). A cut side has no rim,
/// no bend and no shadow, and the picture is read straight there; a corner keeps the pane's radius
/// unless both its sides are cut, and is square then. Sides are the screen's, whatever the
/// reading direction.
@immutable
class AuraGlassCut {
  const AuraGlassCut({this.left = false, this.top = false, this.right = false, this.bottom = false});

  /// No side cut: the pane is whole.
  static const AuraGlassCut none = AuraGlassCut();

  final bool left;
  final bool top;
  final bool right;
  final bool bottom;

  /// Whether no side is cut.
  bool get isNone => !(left || top || right || bottom);

  @override
  bool operator ==(Object other) =>
      other is AuraGlassCut &&
      other.left == left &&
      other.top == top &&
      other.right == right &&
      other.bottom == bottom;

  @override
  int get hashCode => Object.hash(left, top, right, bottom);

  @override
  String toString() {
    final List<String> sides = <String>[
      if (left) 'left',
      if (top) 'top',
      if (right) 'right',
      if (bottom) 'bottom',
    ];
    return 'AuraGlassCut(${sides.join(', ')})';
  }
}

/// One frame of one glass shape. Lengths in logical pixels; the origin is the quad's top left.
@immutable
class LensFrame {
  const LensFrame({
    required this.size,
    required this.unit,
    required this.cx,
    required this.cy,
    required this.hx,
    required this.hy,
    required this.radius,
    required this.bevel,
    this.band = 0,
    required this.shadow,
    required this.shadowSoftness,
    required this.shadowOffset,
    required this.strength,
    required this.color,
    required this.surface,
    this.border,
    this.borderAlpha = 0,
    this.borderWidth = 1,
    required this.refract,
    required this.magnify,
    required this.dispersion,
    required this.blurCenter,
    required this.blurEdge,
    required this.frost,
    this.frontMix = 0,
    this.softFloor = 0,
    this.saturation = 1,
    this.bendCurve = 1.6,
    this.bendDepth = 1,
    this.restHeight = 0,
    this.mirror = 1,
    this.lightAngle = -math.pi / 2,
    this.lightMix = 0,
    this.glow,
    this.light,
    this.cut = AuraGlassCut.none,
    this.clear = false,
  });

  /// The quad the lens is drawn on.
  final ui.Size size;

  /// Logical pixels per design unit.
  final double unit;

  /// The body: centre, half size, corner radius.
  final double cx;
  final double cy;
  final double hx;
  final double hy;
  final double radius;

  /// Bevel width, and the width of the band that bends when it does not follow the bevel
  /// (design units; 0: it does).
  final double bevel;
  final double band;

  final double shadow;
  final double shadowSoftness;
  final double shadowOffset;

  /// 0 = flat liquid (no light or shadow), 1 = full glass lighting.
  final double strength;

  final ui.Color color;
  final ui.Color surface;
  final ui.Color? border;
  final double borderAlpha;
  final double borderWidth;

  final double refract;
  final double magnify;
  final double dispersion;
  final double blurCenter;
  final double blurEdge;

  /// 1 = frosted (flat [color]), 0 = perfectly clear.
  final double frost;

  /// How much of the front picture rides on the glass.
  final double frontMix;

  /// The least share of the soft picture any reading takes: a glass with a light blur all over.
  final double softFloor;
  final double saturation;
  final double bendCurve;
  final double bendDepth;

  /// The glass's own height at rest: the rim looks about that far. 0: it mirrors nothing.
  final double restHeight;

  /// x what the rim mirrors.
  final double mirror;

  /// Where the pointer's light comes from, and how far the rim leans to it (0 to 1).
  final double lightAngle;
  final double lightMix;

  /// Light let in at one point: centre from the lens centre and reach (logical pixels), amount.
  final ({double x, double y, double r, double amount})? glow;

  /// White laid over the glass where a press landed: centre, radius, how white.
  final ({double x, double y, double r, double white})? light;

  /// The sides of the body that are cut. The quad stops at a cut side's edge; the shadow is the
  /// caller's to leave out there.
  final AuraGlassCut cut;

  /// Whether the ground beneath is not known: where the pictures have nothing painted, the glass
  /// is clear and what is on screen beneath shows through it, unbent, under the glass's light,
  /// shading and tint. [surface] still lights the glass where the picture is whole.
  final bool clear;
}

/// Glass that a glass melts into on one frame, as its shader takes it. Lengths in logical
/// pixels; the origin is the top left of the quad the melting glass is drawn on.
@immutable
class LensNear {
  const LensNear({
    required this.cx,
    required this.cy,
    required this.hx,
    required this.hy,
    required this.radius,
    required this.soft,
    required this.join,
    required this.over,
    required this.color,
    required this.frost,
    required this.softFloor,
    required this.saturation,
    required this.bevel,
    required this.band,
    required this.refract,
    required this.magnify,
    required this.dispersion,
    required this.blurCenter,
    required this.blurEdge,
  });

  final double cx;
  final double cy;
  final double hx;
  final double hy;
  final double radius;

  /// How soft the bridge between the two is.
  final double soft;

  /// How far the two have joined, 0 to 1.
  final double join;

  /// Whether that glass is drawn over this one.
  final bool over;

  /// What the two share across the bridge: the tint and the blur, and how the picture is bent
  /// ([bevel], [band] and [refract] in logical pixels here).
  final ui.Color color;
  final double frost;
  final double softFloor;
  final double saturation;
  final double bevel;
  final double band;
  final double refract;
  final double magnify;
  final double dispersion;
  final double blurCenter;
  final double blurEdge;
}

/// A pane of glass behind a lens, seen through it: where it is in the lens's quad and its corner
/// radius; how far the lens moves it inward ([shift]), the depth from the lens's wall over which
/// that comes in ([reach]: about two thirds of it by then), and the colour split on its edge
/// ([split]). Lengths in logical pixels.
typedef LensBehind = ({ui.Rect box, double radius, double shift, double reach, double split});

/// Loads the lens shader once and draws glass with it.
class LiquidGlass {
  LiquidGlass._(this._program);

  final ui.FragmentProgram _program;
  static Future<LiquidGlass?>? _loading;
  static LiquidGlass? _loaded;
  static bool _settled = false;

  /// The shader's asset, as an app that depends on package:aura bundles it.
  static const String asset = 'packages/aura/shaders/liquid_lens.frag';

  /// The same asset as the package's own tests bundle it: there package:aura is the app.
  static const String ownAsset = 'shaders/liquid_lens.frag';

  /// The one instance, or null where the shader cannot be loaded: the caller then draws flat.
  static Future<LiquidGlass?> load() => _loading ??= _load();

  /// Whether loading has finished; then [loaded] is the instance, or null where it failed.
  static bool get settled => _settled;
  static LiquidGlass? get loaded => _loaded;

  static Future<LiquidGlass?> _load() async {
    LiquidGlass? glass;
    for (final String key in <String>[asset, ownAsset]) {
      try {
        glass = LiquidGlass._(await ui.FragmentProgram.fromAsset(key));
        break;
      } catch (error) {
        if (key == ownAsset) debugPrint('aura glass: the lens shader did not load ($error)');
      }
    }
    _loaded = glass;
    _settled = true;
    return glass;
  }

  ui.FragmentShader newShader() => _program.fragmentShader();

  /// Draws [frame] on the quad at the canvas's origin, reading [pictures]. Their picture of what
  /// lies beneath covers the quad, or [back], in logical pixels from the quad's top left: glass
  /// that moves reads a picture taken a little ahead of it, where it now stands.
  void paint(
    ui.Canvas canvas,
    ui.FragmentShader shader,
    LensFrame frame,
    LensPictures pictures,
    double devicePixelRatio, {
    LensNear? near,
    LensBehind? behind,
    ui.Rect? back,
  }) {
    final double unit = math.max(frame.unit, 1e-3);
    final double dpr = devicePixelRatio;
    var i = 0;
    void f(double v) => shader.setFloat(i++, v);
    void rgb(ui.Color c) {
      f(c.r);
      f(c.g);
      f(c.b);
    }

    final double radius = math.max(
      0,
      math.min(frame.radius, math.min(frame.hx - 0.5, frame.hy - 0.5)) / unit,
    );
    final double band = frame.band;
    final double fieldRadius = math.min(
      math.max(radius, band),
      math.max(0, (math.min(frame.hx, frame.hy) - 0.5) / unit),
    );
    final double clear = clampD((1 - frame.frost) / 0.4);
    final double reached = frame.restHeight > 0
        ? clampD(frame.restHeight * LensMirror.reach, LensMirror.reachMin, LensMirror.reachMax)
        : 0;
    final double mirror = reached > 0 ? frame.strength * frame.mirror * clear : 0;
    final double deep =
        (LensMirror.depth *
            math.max(1, math.min(math.min(frame.hx, frame.hy), reached > 0 ? reached : double.infinity))) /
        unit;

    f(frame.size.width); // uSize
    f(frame.size.height);
    f(frame.cx / unit); // uCenter
    f(frame.cy / unit);
    f(math.max(frame.hx / unit, 0.5)); // uHalf
    f(math.max(frame.hy / unit, 0.5));
    f(radius); // uRadius
    f(fieldRadius); // uFieldRadius
    f(unit); // uUnit
    f(1 / (unit * dpr)); // uDevicePx
    f(math.max(frame.bevel, 2)); // uBevel
    f(band); // uBand
    f(0.55 * frame.strength); // uRim
    f(0.08 * frame.strength); // uCaustic
    f(0.1 * frame.strength); // uInner
    f(0.3 * frame.strength); // uTopRefl
    f(0.02 * frame.strength); // uTopBase
    f(1); // uRimWidth
    f(0.02); // uFresnel
    f(math.cos(frame.lightAngle)); // uLightDir
    f(math.sin(frame.lightAngle));
    f(frame.lightMix); // uLightMix
    f(frame.shadow * frame.strength); // uShadow
    f(frame.shadowSoftness); // uShadowSoft
    f(frame.shadowOffset); // uShadowOffset
    rgb(frame.surface); // uSurface
    rgb(frame.color); // uColor
    rgb(frame.border ?? frame.color); // uBorder
    f(frame.border == null ? 0 : frame.borderWidth / unit); // uBorderWidth
    f(clampD(frame.borderAlpha)); // uBorderAlpha
    f(frame.refract); // uRefract
    f(frame.magnify); // uMag
    f(frame.dispersion); // uDisp
    f(frame.blurCenter); // uBlurCenter
    f(frame.blurEdge); // uBlurEdge
    // Blur level follows screen density (reference: 2.27 device px per design unit).
    f(math.log(math.max((unit * dpr) / 2.27, 1e-3)) / math.ln2); // uBlurShift
    f(clampD(frame.frost)); // uFrost
    f(math.max(0.05, frame.bendCurve)); // uBendCurve
    f(0.35 * math.max(0.05, frame.bendDepth)); // uEdgeBand
    f(math.max(0, frame.saturation)); // uSaturation
    // A blur level L gathers a patch about 2^L device px wide: its deviation is near half of that.
    f(0.5 / math.max(pictures.softSigma, 1e-3)); // uSoftScale
    f(clampD(frame.softFloor)); // uSoftFloor
    final glow = frame.glow;
    f((glow?.x ?? 0) / unit); // uGlow
    f((glow?.y ?? 0) / unit);
    f((glow?.r ?? 0) / unit);
    f(math.max(0, glow?.amount ?? 0));
    final light = frame.light;
    f((light?.x ?? 0) / unit); // uLight
    f((light?.y ?? 0) / unit);
    f(light == null ? 1 : light.r / unit);
    f(light?.white ?? 0);
    f(LensMirror.line * mirror); // uMirror
    f(LensMirror.band * mirror);
    f(deep);
    f(LensMirror.dim);
    f(reached / unit); // uSeen
    f(LensMirror.gain);
    f(LensMirror.bounce);
    f(LensMirror.tint * clear);
    f(clampD(frame.frontMix)); // uFrontMix
    if (near == null || near.soft <= 0) {
      for (int k = 0; k < 21; k++) {
        f(0);
      }
    } else {
      f((near.cx - frame.cx) / unit); // uNear
      f((near.cy - frame.cy) / unit);
      f(near.hx / unit);
      f(near.hy / unit);
      f(math.max(0, math.min(near.radius, math.min(near.hx, near.hy) - 0.5)) / unit); // uNearShape
      f(near.soft / unit);
      f(near.over ? 1 : 0);
      f(clampD(near.join));
      rgb(near.color); // uNearTint
      f(clampD(near.frost));
      f(clampD(near.softFloor)); // uNearLook
      f(math.max(0, near.saturation));
      f(math.max(near.bevel / unit, 2)); // uNearBend
      f(near.refract / unit);
      f(near.magnify);
      f(near.dispersion);
      f(near.blurCenter); // uNearBlur
      f(near.blurEdge);
      f(near.band / unit);
    }
    if (behind == null || behind.shift <= 0) {
      for (int k = 0; k < 8; k++) {
        f(0);
      }
    } else {
      f((behind.box.center.dx - frame.cx) / unit); // uBehind
      f((behind.box.center.dy - frame.cy) / unit);
      f(behind.box.width / 2 / unit);
      f(behind.box.height / 2 / unit);
      f(math.min(behind.radius, behind.box.shortestSide / 2) / unit); // uBehindLook
      f(behind.shift / unit);
      f(math.max(behind.reach, 0.1) / unit);
      f(behind.split);
    }
    // uBackRect: a size of 0 is the quad itself.
    f(back?.left ?? 0);
    f(back?.top ?? 0);
    f(back?.width ?? 0);
    f(back?.height ?? 0);
    final AuraGlassCut cut = frame.cut;
    f(cut.left ? 1 : 0); // uCut
    f(cut.top ? 1 : 0);
    f(cut.right ? 1 : 0);
    f(cut.bottom ? 1 : 0);
    f(frame.clear ? 1 : 0); // uClear

    shader
      ..setImageSampler(0, pictures.back)
      ..setImageSampler(1, pictures.front);
    canvas.drawRect(ui.Offset.zero & frame.size, ui.Paint()..shader = shader);
  }
}
