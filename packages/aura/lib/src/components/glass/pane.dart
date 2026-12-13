import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/widgets.dart';

import '../../theme/aura_glass.dart';
import '../../theme/aura_theme.dart';
import '../../theme/aura_theme_data.dart';
import '../part/part.dart';
import 'backdrop.dart';
import 'follow.dart';
import 'lens.dart';
import 'press.dart';
import 'reduce_transparency.dart';

/// Glass that sits still (glass.md, What it is: a pane).
///
/// [glassPaneFrame] is one pane: a light blur of what is behind it, tinted, bending at its rim,
/// with a rim of light and a soft shadow. A lens track's glass rail is this pane, and
/// [AuraGlassPane] is the same pane as a widget, for a bar, a button or a sheet.

/// The outline drawn round an opaque pane when more contrast is asked for, logical pixels
/// (glass.md, What stands in).
const double _outlineWidth = 1;

/// The height a pane of [height] takes its optics from: its own, up to the theme's
/// `paneOpticsHeight`. A pane taller than a bar keeps a bar's optics (glass.md, Tokens > Pane).
double paneOpticsHeight(double height, AuraGlassTokens glass) => math.min(height, glass.paneOpticsHeight);

/// The optics height of a pane [restHeight] tall at rest that has grown to [height]: its optics
/// grow with it from those it has at rest.
double grownOpticsHeight(double restHeight, double height, AuraGlassTokens glass) =>
    restHeight <= 0 ? height : math.min(1, glass.paneOpticsHeight / restHeight) * height;

/// The pane over [pane], drawn on a quad of [quad]: the theme's pane tokens ([glass]), tinted
/// [tint] over [surface], with [frost] of the tint (the theme's `paneFrost` unless more). Its
/// optics are scaled from [opticsHeight], [paneOpticsHeight] of the pane's height unless given.
/// Its [cut] sides are where the quad stops ([paneQuad]).
LensFrame glassPaneFrame({
  required Size quad,
  required Rect pane,
  required double radius,
  required Color tint,
  required Color surface,
  required AuraGlassTokens glass,
  double? frost,
  double? opticsHeight,
  AuraGlassCut cut = AuraGlassCut.none,
}) {
  final double unit = (opticsHeight ?? paneOpticsHeight(pane.height, glass)) / kLensDesignHeight;
  final double r = math.min(radius, pane.shortestSide / 2);
  return LensFrame(
    size: quad,
    unit: unit,
    cx: pane.center.dx,
    cy: pane.center.dy,
    hx: pane.width / 2,
    hy: pane.height / 2,
    radius: r,
    bevel: math.min(glass.paneBevel, (r / unit) * kBevelPerRadius),
    band: glass.paneBand,
    shadow: glass.paneShadow,
    shadowSoftness: glass.paneShadowSoftness,
    shadowOffset: glass.paneShadowOffset,
    strength: glass.paneLight,
    color: tint,
    surface: surface,
    refract: glass.paneRefract,
    magnify: 0,
    dispersion: glass.paneDispersion,
    blurCenter: 0,
    blurEdge: 0,
    // Enough of the tint for what is drawn on the glass to read over strong colour; a component
    // may raise it and may not lower it (glass.md, Legibility).
    frost: math.max(frost ?? glass.paneFrost, glass.paneFrost),
    softFloor: 1,
    saturation: glass.paneSaturation,
    restHeight: pane.height,
    mirror: glass.paneMirror,
    cut: cut,
  );
}

/// The quad a pane of [size] is drawn on, from the pane's top left: room round it for its shadow,
/// which falls below it, but none past a [cut] side, where the pane has no shadow.
Rect paneQuad(Size size, AuraGlassTokens glass, [AuraGlassCut cut = AuraGlassCut.none]) {
  final double unit = paneOpticsHeight(size.height, glass) / kLensDesignHeight;
  final double pad = (glass.paneShadowSoftness * unit * 2 + _shadowRoom).ceilToDouble();
  return Rect.fromLTRB(
    cut.left ? 0 : -pad,
    cut.top ? 0 : -pad,
    cut.right ? size.width : size.width + pad,
    cut.bottom ? size.height : size.height + pad + (glass.paneShadowOffset * unit).ceilToDouble(),
  );
}

/// The outline of a pane over [box]: [radius] round, but square at a corner between two [cut]
/// sides.
RRect paneShape(Rect box, double radius, [AuraGlassCut cut = AuraGlassCut.none]) {
  final Radius r = Radius.circular(math.min(radius, box.shortestSide / 2));
  Radius corner(bool a, bool b) => a && b ? Radius.zero : r;
  return RRect.fromRectAndCorners(
    box,
    topLeft: corner(cut.top, cut.left),
    topRight: corner(cut.top, cut.right),
    bottomLeft: corner(cut.bottom, cut.left),
    bottomRight: corner(cut.bottom, cut.right),
  );
}

/// What a pane is drawn as when glass is turned down (glass.md, What stands in): null for glass;
/// otherwise opaque, and outlined when more contrast is asked for.
enum PaneStandIn { opaque, outlined }

/// The pane's stand-in at [context]: the host's [AuraReduceTransparency] and the platform's ask
/// for more contrast. Material and backdrop are the component's to ask ([AuraGlass.of]).
PaneStandIn? paneStandInOf(BuildContext context) {
  if (MediaQuery.maybeHighContrastOf(context) ?? false) return PaneStandIn.outlined;
  if (AuraReduceTransparency.enabledOf(context)) return PaneStandIn.opaque;
  return null;
}

/// Paints the opaque stand-in of a pane [shape]: [tint] laid over [paper], and with [outline],
/// a hairline round it, but not along a [cut] side.
void paintOpaquePane(
  Canvas canvas,
  RRect shape,
  Color tint,
  Color paper,
  Color? outline, [
  AuraGlassCut cut = AuraGlassCut.none,
]) {
  canvas.drawRRect(shape, Paint()..color = Color.alphaBlend(tint, paper).withValues(alpha: 1));
  if (outline == null) return;
  final Paint line = Paint()
    ..style = PaintingStyle.stroke
    ..strokeWidth = _outlineWidth
    ..color = outline;
  if (cut.isNone) {
    canvas.drawRRect(shape.deflate(_outlineWidth / 2), line);
    return;
  }
  // The hairline is left off a cut side: it is drawn inside the pane with that side's strip cut away.
  final Rect box = shape.outerRect;
  canvas.save();
  canvas.clipRect(
    Rect.fromLTRB(
      box.left + (cut.left ? _outlineWidth : 0),
      box.top + (cut.top ? _outlineWidth : 0),
      box.right - (cut.right ? _outlineWidth : 0),
      box.bottom - (cut.bottom ? _outlineWidth : 0),
    ),
  );
  canvas.drawRRect(shape.deflate(_outlineWidth / 2), line);
  canvas.restore();
}

/// A pane of glass the size of its box, over the [AuraGlassBackdrop] it is in, with [child] on
/// it. With [press] it is pressed as glass is: it opens into a lens under the finger, grows,
/// follows a pull, and joins glass it comes near; then what it shows is painted, by
/// [AuraGlassPress.paintContent], so the open lens can bend it.
///
/// Without a backdrop, or where the shader cannot load, it is a flat fill of [tint]. With
/// transparency turned off it is [tint] laid over `surfaces.paper`, outlined in
/// `hairlines.lineStrong` when more contrast is asked for. Whether a component draws a pane at
/// all is [AuraGlass.of]'s to say; the pane draws glass wherever it is put.
///
/// A pane whose box meets an edge that is not its own, as a sheet meets the screen's sides and
/// foot, says so with [cut]: there it has no rim, no bend and no shadow, and is whole to the
/// edge.
class AuraGlassPane extends StatelessWidget {
  const AuraGlassPane({
    super.key,
    required this.radius,
    required this.tint,
    required this.surface,
    this.frost,
    this.blur,
    this.press,
    this.cut = AuraGlassCut.none,
    this.child,
  });

  /// The pane's corner radius: the component's.
  final double radius;
  final Color tint;

  /// The ground the glass is over, for its lights: `surfaces.paper`, usually.
  final Color surface;

  /// The share of [tint] over the picture: the theme's `paneFrost` unless more.
  final double? frost;

  /// The deviation of the blur over the pane, logical pixels: the theme's `paneBlur` unless more.
  /// A still pane's only: a pressed one opens into a lens, which reads the theme's.
  final double? blur;

  /// What the pane does under a press; null for a still pane.
  final AuraGlassPress? press;

  /// The sides of the box that are an edge not its own: none unless given. A pressed pane is
  /// whole, as the lens it opens into is.
  final AuraGlassCut cut;
  final Widget? child;

  @override
  Widget build(BuildContext context) {
    final AuraGlassPress? press = this.press;
    assert(press == null || cut.isNone, 'A pressed pane is whole: it opens into a lens.');
    assert(press == null || blur == null, 'A pressed pane reads the theme\'s blur: it opens into a lens.');
    return AuraPart.around(
      id: 'glass-pane',
      builder: (BuildContext context, bool drawn, Widget child) => press == null
          ? _StillPane(pane: this, drawn: drawn, child: child)
          : GlassPressPane(pane: this, press: press, drawn: drawn, child: child),
      // What is on the pane stands on glass: nothing is declared behind it.
      child: onGlass(child ?? const SizedBox.expand()),
    );
  }
}

class _StillPane extends StatefulWidget {
  const _StillPane({required this.pane, required this.drawn, required this.child});

  final AuraGlassPane pane;
  final bool drawn;
  final Widget child;

  @override
  State<_StillPane> createState() => _StillPaneState();
}

class _StillPaneState extends State<_StillPane> {
  LiquidGlass? _glass;
  ui.FragmentShader? _shader;
  final GlassBehindCache _behind = GlassBehindCache();
  AuraGlassBackdropState? _backdrop;

  /// Ticks when the pane has moved without being painted again.
  final ValueNotifier<int> _moved = ValueNotifier<int>(0);
  late final GlassFollow _follow = GlassFollow(where: _where, moved: () => _moved.value++);

  GlassPlace? _where() => mounted ? _backdrop?.place(context.findRenderObject() as RenderBox?) : null;

  @override
  void initState() {
    super.initState();
    // Loaded already, the pane is glass on its first frame: one that appears in place does not
    // flash its stand-in.
    if (LiquidGlass.settled) return _use(LiquidGlass.loaded);
    LiquidGlass.load().then((LiquidGlass? glass) {
      if (!mounted || glass == null) return;
      setState(() => _use(glass));
    });
  }

  void _use(LiquidGlass? glass) {
    if (glass == null) return;
    _glass = glass;
    _shader = glass.newShader();
  }

  @override
  void dispose() {
    _backdrop?.leave(this);
    _follow.dispose();
    _moved.dispose();
    _behind.dispose();
    _shader?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final PaneStandIn? standIn = paneStandInOf(context);
    final AuraGlassBackdropState? backdrop = standIn == null ? glassBackdropOf(context) : null;
    if (!identical(backdrop, _backdrop)) {
      _backdrop?.leave(this);
      _backdrop = backdrop;
    }
    backdrop?.enter(this);
    final AuraGlassPane pane = widget.pane;
    return CustomPaint(
      painter: widget.drawn
          ? _StillPainter(
              state: this,
              backdrop: backdrop,
              backdropToken: backdrop?.token,
              devicePixelRatio: MediaQuery.devicePixelRatioOf(context),
              radius: pane.radius,
              tint: pane.tint,
              surface: pane.surface,
              frost: pane.frost,
              // More than the theme's, or the theme's: a pane may raise its blur and may not
              // lower it.
              blur: pane.blur == null ? null : math.max(pane.blur!, aura.glass.paneBlur),
              cut: pane.cut,
              glass: aura.glass,
              ready: _glass != null,
              standIn: standIn,
              paper: aura.colors.surfaces.paper,
              outline: aura.colors.hairlines.lineStrong,
            )
          : null,
      child: widget.child,
    );
  }
}

class _StillPainter extends CustomPainter {
  _StillPainter({
    required this.state,
    required this.backdrop,
    required this.backdropToken,
    required this.devicePixelRatio,
    required this.radius,
    required this.tint,
    required this.surface,
    required this.frost,
    required this.blur,
    required this.cut,
    required this.glass,
    required this.ready,
    required this.standIn,
    required this.paper,
    required this.outline,
  }) : super(repaint: state._moved);

  final _StillPaneState state;
  final AuraGlassBackdropState? backdrop;
  final Object? backdropToken;
  final double devicePixelRatio;
  final double radius;
  final Color tint;
  final Color surface;
  final double? frost;
  final double? blur;
  final AuraGlassCut cut;
  final AuraGlassTokens glass;
  final bool ready;
  final PaneStandIn? standIn;
  final Color paper;
  final Color outline;

  @override
  void paint(Canvas canvas, Size size) {
    final RRect shape = paneShape(Offset.zero & size, radius, cut);
    final GlassFollow follow = state._follow;
    if (standIn != null) {
      follow.paintedAt(null);
      paintOpaquePane(canvas, shape, tint, paper, standIn == PaneStandIn.outlined ? outline : null, cut);
      return;
    }
    final LiquidGlass? lens = state._glass;
    final GlassPlace? place = state._where();
    if (lens == null || place == null) {
      follow.paintedAt(null);
      canvas.drawRRect(shape, Paint()..color = tint);
      return;
    }
    final Rect quad = paneQuad(size, glass, cut);
    final GlassBehindCache behind = state._behind;
    behind.ensure(
      key: Object.hash(size, devicePixelRatio, backdropToken, glass, cut, blur),
      place: place,
      last: follow.painted,
      quad: quad,
      devicePixelRatio: devicePixelRatio,
      glass: glass,
      softBlur: blur,
      shiftable: true,
      paint: (Canvas c, Rect covers) {
        c.translate(-covers.left, -covers.top);
        backdrop!.paintBehind(c, place.at, place.scale);
      },
    );
    follow.paintedAt(place);
    canvas.save();
    canvas.translate(quad.left, quad.top);
    lens.paint(
      canvas,
      state._shader!,
      glassPaneFrame(
        quad: quad.size,
        pane: Rect.fromLTWH(-quad.left, -quad.top, size.width, size.height),
        radius: radius,
        tint: tint,
        surface: surface,
        glass: glass,
        frost: frost,
        cut: cut,
      ),
      behind.pictures!,
      devicePixelRatio,
      back: behind.back,
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(_StillPainter old) =>
      old.backdrop != backdrop ||
      old.backdropToken != backdropToken ||
      old.devicePixelRatio != devicePixelRatio ||
      old.radius != radius ||
      old.tint != tint ||
      old.surface != surface ||
      old.frost != frost ||
      old.blur != blur ||
      old.cut != cut ||
      old.glass != glass ||
      old.ready != ready ||
      old.standIn != standIn ||
      old.paper != paper ||
      old.outline != outline;
}

/// Room past twice the shadow's softness, so its blur is not cut at the quad's edge.
const double _shadowRoom = 8;
