import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/aura_glass.dart';
import '../../theme/aura_theme.dart';
import '../../theme/aura_theme_data.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import 'backdrop.dart';
import 'follow.dart';
import 'lens.dart';
import 'lens_scene.dart';
import 'lens_track.dart' show AuraLensLayer;
import 'motion.dart';
import 'pane.dart';

/// Paints what is written on a lens field's rail, in the field's box: [AuraLensLayer.rest] as it
/// stands on screen, [AuraLensLayer.through] as an open lens reads it beneath itself.
typedef AuraLensFieldPainter = void Function(Canvas canvas, Size size, AuraLensLayer layer);

/// One lens of an [AuraLensField], as the component has it on this frame.
@immutable
class AuraFieldLens {
  const AuraFieldLens({
    required this.box,
    this.radius,
    this.openness,
    this.pressed = false,
    required this.grow,
    this.paintOnLens,
  });

  /// Where the lens is now, closed: the component's flat thumb, in the field's box. The
  /// component moves it; the field draws it where it is told.
  final Rect box;

  /// Its corner radius; null for a pill.
  final double? radius;

  /// How open it is, from 0, closed, to 1, open, when the component drives it. Null: [pressed]
  /// opens it, on the theme's press spring.
  final double? openness;

  /// With no [openness]: whether it is held open. The field springs it open and shut.
  final bool pressed;

  /// How far it grows open at each side: across ([Offset.dx]) and up and down ([Offset.dy]),
  /// logical pixels.
  final Offset grow;

  /// What lies on the lens in its closed look, in the field's box, given the lens's [box]. Cut to
  /// the lens and faded as it opens; drawn as shapes, so it stays sharp.
  final void Function(Canvas canvas, Rect box)? paintOnLens;
}

/// Lenses a component moves itself, on a rail of its own (the glass primitive, Anatomy:
/// `AuraLensField`): a range picker's two thumbs, a slide confirm's handle. It is the drawing half
/// of [AuraLensTrack], with the same pictures, swell, bend behind the lens and joining; where
/// the lenses are, how they move and snap, and what they mean (gestures and semantics) are the
/// component's. Put them in [child], over the field.
///
/// The component gives the [rail]'s box and [railRadius] in the field's box, or no rail; each
/// lens's box, corners, openness and growth ([lenses], the last drawn over the others); what is
/// written on the rail ([paintBeneath]) and on each lens ([AuraFieldLens.paintOnLens]); and the
/// flat look a closed lens is ([look]). The field takes the size its parent gives it.
///
/// Without a backdrop the rail is flat; where the shader cannot load, or glass is turned down,
/// everything is the flat control. Under reduced motion no lens opens and nothing swells or
/// joins.
class AuraLensField extends StatefulWidget {
  const AuraLensField({
    super.key,
    required this.lenses,
    required this.look,
    this.rail,
    this.railRadius = 0,
    this.paintBeneath,
    this.glassRail = false,
    this.swell = true,
    this.bendRail = true,
    this.restFrost = 1,
    this.restStrength = 0,
    this.motion,
    this.layer = 0,
    this.timeScale = 1,
    this.child,
  });

  final List<AuraFieldLens> lenses;

  /// The flat look the lenses close to, and the rail's colour.
  final AuraLensTrackLook look;

  /// The rail's box in the field's box; null for none, and then nothing swells or bends.
  final Rect? rail;
  final double railRadius;

  /// What is written on the rail. Change [look]'s `contentKey` when it changes, so the glass
  /// takes its pictures again.
  final AuraLensFieldPainter? paintBeneath;

  /// The rail as a pane of glass over the [AuraGlassBackdrop] rather than a flat fill.
  final bool glassRail;

  /// Whether the rail grows by the theme's `trackSwell` while a lens is open; its ends grow by
  /// what keeps the open lens concentric with them.
  final bool swell;

  /// Whether an open lens bends the rail behind it: the rail's edge turns in at the lens's wall.
  final bool bendRail;

  /// How much of its own colour a closed lens has: 1 is the flat thumb, less lets what is behind
  /// show through it.
  final double restFrost;

  /// How much of the glass's light and shadow a closed lens keeps: 0 is the flat thumb.
  final double restStrength;

  /// How the lenses open; the theme's glass springs unless given.
  final AuraLensMotion? motion;

  /// Where a glass rail is drawn among other glass it may join: the higher is over.
  final int layer;

  /// 1 is real time; 0.25 plays every motion four times slower, to look at it.
  final double timeScale;

  /// The component's gestures and semantics, laid over the field.
  final Widget? child;

  @override
  State<AuraLensField> createState() => _AuraLensFieldState();
}

class _AuraLensFieldState extends State<AuraLensField> with SingleTickerProviderStateMixin {
  LiquidGlass? _glass;
  bool _loading = true;
  ui.FragmentShader? _railShader;
  final List<ui.FragmentShader> _lensShaders = <ui.FragmentShader>[];
  late final Ticker _ticker = createTicker(_tick);
  Duration? _last;
  final ValueNotifier<int> _frame = ValueNotifier<int>(0);
  final LensSceneCache _scene = LensSceneCache();
  final List<Spring> _presses = <Spring>[];
  AuraGlassTokens _tokens = AuraGlassTokens.light;
  AuraGlassBackdropState? _backdrop;
  bool _reduced = false;
  bool _shown = false;
  bool _lensDrawn = true;

  AuraLensMotion get _motion => widget.motion ?? AuraLensMotion.of(_tokens);

  @override
  void initState() {
    super.initState();
    // Loaded already, the field is glass on its first frame.
    if (LiquidGlass.settled) return _use(LiquidGlass.loaded);
    LiquidGlass.load().then((LiquidGlass? glass) {
      if (!mounted) return;
      setState(() => _use(glass));
    });
  }

  void _use(LiquidGlass? glass) {
    _loading = false;
    if (glass == null) return;
    _glass = glass;
    _railShader = glass.newShader();
  }

  @override
  void dispose() {
    _backdrop?.leave(this);
    _ticker.dispose();
    _scene.dispose();
    _following.dispose();
    _railShader?.dispose();
    for (final ui.FragmentShader shader in _lensShaders) {
      shader.dispose();
    }
    _frame.dispose();
    super.dispose();
  }

  /// A shader for each lens: each is drawn with its own uniforms.
  ui.FragmentShader? _lensShader(int i) {
    final LiquidGlass? glass = _glass;
    if (glass == null) return null;
    while (_lensShaders.length <= i) {
      _lensShaders.add(glass.newShader());
    }
    return _lensShaders[i];
  }

  /// How open lens [i] is now: the component's, or its spring's; shut under reduced motion.
  double _open(int i) {
    if (_reduced) return 0;
    final double? given = widget.lenses[i].openness;
    if (given != null) return given;
    return i < _presses.length ? _presses[i].x : 0;
  }

  bool _target(int i) => (widget.lenses[i].pressed || _shown) && !_reduced;

  /// Keeps a spring for each lens and starts the clock when one has somewhere to go.
  void _follow() {
    final int n = widget.lenses.length;
    while (_presses.length < n) {
      _presses.add(Spring());
    }
    if (_presses.length > n) _presses.removeRange(n, _presses.length);
    for (int i = 0; i < n; i++) {
      if (widget.lenses[i].openness != null) continue;
      final Spring s = _presses[i];
      if (s.x != (_target(i) ? 1 : 0) || s.v != 0) {
        _wake();
        return;
      }
    }
  }

  void _wake() {
    if (!_ticker.isActive) {
      _last = null;
      _ticker.start();
    }
  }

  void _tick(Duration now) {
    final Duration? last = _last;
    _last = now;
    final double dt = glassStep(last, now, widget.timeScale);
    bool moving = false;
    for (int i = 0; i < _presses.length && i < widget.lenses.length; i++) {
      if (widget.lenses[i].openness != null) continue;
      if (stepSpring(_presses[i], _target(i) ? 1 : 0, _motion.press, dt)) moving = true;
    }
    if (widget.swell) _placeBody();
    _frame.value++;
    if (!moving) _ticker.stop();
  }

  /// How far the rail grows with every lens fully open, at each end and at each side.
  Offset get _fullSwell {
    final Rect? rail = widget.rail;
    if (rail == null || !widget.swell || _reduced) return Offset.zero;
    final double y = rail.height * _tokens.trackSwell / 2;
    double ends = 0;
    for (final AuraFieldLens lens in widget.lenses) {
      ends = math.max(ends, lens.grow.dx - lens.grow.dy);
    }
    return Offset(ends + y, y);
  }

  /// The most open any lens is now.
  double get _mostOpen {
    double most = 0;
    for (int i = 0; i < widget.lenses.length; i++) {
      most = math.max(most, _open(i));
    }
    return most;
  }

  /// How far the rail has grown on this frame.
  Offset get _swell => _fullSwell * clampD(_mostOpen, 0, 1.15);

  late final GlassFollow _following = GlassFollow(where: _where, moved: _standsElsewhere);

  /// Where the field's top left stands in its backdrop, once laid out.
  GlassPlace? _where() => mounted ? _backdrop?.place(context.findRenderObject() as RenderBox?) : null;

  /// The field has moved without being painted again: it is painted where it stands, and glass
  /// near its rail is told where it now is.
  void _standsElsewhere() {
    _placeBody();
    _frame.value++;
  }

  /// Tells the backdrop where a glass rail is and how it looks, so glass near it joins it.
  void _placeBody() {
    if (!mounted) return;
    final AuraGlassBackdropState? backdrop = _backdrop;
    final Rect? rail = widget.rail;
    if (backdrop == null) return;
    if (rail == null || !widget.glassRail || _glass == null || _reduced) {
      backdrop.setBody(this, null);
      return;
    }
    final Offset? at = backdrop.locate(context.findRenderObject() as RenderBox?, rail.topLeft);
    if (at == null) return;
    final Offset swell = _swell;
    final Size size = Size(rail.width + 2 * swell.dx, rail.height + 2 * swell.dy);
    final AuraLensTrackLook look = widget.look.grounded(context.aura.colors.surfaces.paper);
    backdrop.setBody(
      this,
      GlassBody(
        box: (at - swell) & size,
        radius: math.min(widget.railRadius + swell.dy, size.height / 2),
        look: glassPaneFrame(
          quad: size,
          pane: Offset.zero & size,
          radius: widget.railRadius + swell.dy,
          tint: look.track,
          surface: look.surface!,
          glass: _tokens,
          frost: look.paneFrost,
          opticsHeight: grownOpticsHeight(rail.height, size.height, _tokens),
        ),
        layer: widget.layer,
      ),
    );
  }

  void _lensPart(bool drawn) {
    if (drawn == _lensDrawn) return;
    _lensDrawn = drawn;
    _frame.value++;
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    _tokens = aura.glass;
    _reduced =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;
    _shown = AuraShownState.maybeOf(context)?.pressed ?? false;
    final PaneStandIn? standIn = paneStandInOf(context);
    final AuraGlassBackdropState? backdrop = glassBackdropOf(context);
    if (!identical(backdrop, _backdrop)) {
      _backdrop?.leave(this);
      _backdrop = backdrop;
    }
    backdrop?.enter(this);
    SchedulerBinding.instance.addPostFrameCallback((Duration _) => _placeBody());
    _follow();
    final AuraLensTrackLook look = widget.look.grounded(aura.colors.surfaces.paper);
    // With no ground given and nothing declared behind, an open lens is clear where nothing lies
    // beneath it.
    final bool clear = !widget.look.knowsGround && backdrop == null;

    Widget paint(bool railDrawn, Widget child) => CustomPaint(
      painter: _FieldPainter(
        state: this,
        lenses: widget.lenses,
        rail: widget.rail,
        railRadius: widget.railRadius,
        look: look,
        clear: clear,
        paintBeneath: widget.paintBeneath,
        backdrop: backdrop,
        backdropToken: backdrop?.token,
        glassRail: widget.glassRail && backdrop != null,
        bendRail: widget.bendRail,
        restFrost: widget.restFrost,
        restStrength: widget.restStrength,
        devicePixelRatio: MediaQuery.devicePixelRatioOf(context),
        glass: aura.glass,
        ready: _glass != null,
        loading: _loading,
        reduced: _reduced,
        standIn: standIn,
        paper: aura.colors.surfaces.paper,
        outline: aura.colors.hairlines.lineStrong,
        railDrawn: railDrawn,
      ),
      child: child,
    );

    // What is laid on the field stands on glass: nothing is declared behind it.
    final Widget layers = onGlass(
      Stack(
        fit: StackFit.expand,
        children: <Widget>[
          // Each lens's own part: its box as the component has it now.
          for (final AuraFieldLens lens in widget.lenses)
            Positioned.fromRect(
              rect: lens.box,
              child: AuraPart.around(
                id: 'glass-lens',
                builder: (BuildContext context, bool drawn, Widget child) {
                  _lensPart(drawn);
                  return child;
                },
                child: const SizedBox.expand(),
              ),
            ),
          if (widget.child != null) widget.child!,
        ],
      ),
    );
    if (widget.rail == null) return paint(false, layers);
    return AuraPart.around(
      id: 'glass-rail',
      builder: (BuildContext context, bool drawn, Widget child) => paint(drawn, child),
      child: layers,
    );
  }
}

class _FieldPainter extends CustomPainter {
  _FieldPainter({
    required this.state,
    required this.lenses,
    required this.rail,
    required this.railRadius,
    required this.look,
    required this.clear,
    required this.paintBeneath,
    required this.backdrop,
    required this.backdropToken,
    required this.glassRail,
    required this.bendRail,
    required this.restFrost,
    required this.restStrength,
    required this.devicePixelRatio,
    required this.glass,
    required this.ready,
    required this.loading,
    required this.reduced,
    required this.standIn,
    required this.paper,
    required this.outline,
    required this.railDrawn,
  }) : super(
         repaint: backdrop == null
             ? state._frame
             : Listenable.merge(<Listenable>[state._frame, backdrop.bodies]),
       );

  final _AuraLensFieldState state;
  final List<AuraFieldLens> lenses;
  final Rect? rail;
  final double railRadius;
  final AuraLensTrackLook look;
  final bool clear;
  final AuraLensFieldPainter? paintBeneath;
  final AuraGlassBackdropState? backdrop;
  final Object? backdropToken;
  final bool glassRail;
  final bool bendRail;
  final double restFrost;
  final double restStrength;
  final double devicePixelRatio;
  final AuraGlassTokens glass;
  final bool ready;
  final bool loading;
  final bool reduced;
  final PaneStandIn? standIn;
  final Color paper;
  final Color outline;
  final bool railDrawn;

  /// The quad the glass is drawn on: every lens with its growth and shadow, and the rail.
  Rect _quad(Size size) {
    double tallest = 0;
    for (final AuraFieldLens lens in lenses) {
      tallest = math.max(tallest, lens.box.height);
    }
    final Rect? r = rail;
    if (tallest == 0) tallest = r?.height ?? size.height;
    final double top = (tallest * kLensPadTopShare + kLensPadTopRoom).roundToDouble();
    final double bottom = (tallest * kLensPadBottomShare + kLensPadBottomRoom).roundToDouble();
    Rect quad = Rect.fromLTRB(-kLensPadX, -top, size.width + kLensPadX, size.height + bottom);
    final Offset full = state._fullSwell * 1.15;
    if (r != null) {
      quad = quad.expandToInclude(
        Rect.fromLTRB(
          r.left - full.dx - kLensPadX,
          r.top - full.dy - top,
          r.right + full.dx + kLensPadX,
          r.bottom + full.dy + bottom,
        ),
      );
    }
    for (final AuraFieldLens lens in lenses) {
      final Rect b = lens.box;
      final Offset g = lens.grow * 1.15;
      quad = quad.expandToInclude(
        Rect.fromLTRB(
          b.left - g.dx - kLensPadX,
          b.top - g.dy - top,
          b.right + g.dx + kLensPadX,
          b.bottom + g.dy + bottom,
        ),
      );
    }
    return Rect.fromLTRB(
      quad.left.floorToDouble(),
      quad.top.floorToDouble(),
      quad.right.ceilToDouble(),
      quad.bottom.ceilToDouble(),
    );
  }

  GlassPlace? _inBackdrop() => backdrop?.place(state.context.findRenderObject() as RenderBox?);

  RRect _thumb(AuraFieldLens lens) => RRect.fromRectAndRadius(
    lens.box,
    Radius.circular(math.min(lens.radius ?? double.infinity, lens.box.shortestSide / 2)),
  );

  LensFrame _frameOf(Rect quad, int i) {
    final AuraFieldLens lens = lenses[i];
    final Rect b = lens.box;
    final double round = math.min(b.width, b.height) / 2;
    final double corner = math.min(lens.radius ?? double.infinity, round);
    return openLensFrame(
      quad: quad,
      cx: b.center.dx,
      cy: b.center.dy,
      w: b.width,
      h: b.height,
      r: corner,
      pill: corner >= round - 0.5,
      press: state._open(i),
      restHeight: b.height,
      swellWidth: b.width <= 0 ? 0 : 2 * lens.grow.dx / b.width,
      swellHeight: b.height <= 0 ? 0 : 2 * lens.grow.dy / b.height,
      look: look,
      restFrost: restFrost,
      restStrength: restStrength,
      glass: glass,
      clear: clear,
    );
  }

  @override
  void paint(Canvas canvas, Size size) {
    final _AuraLensFieldState s = state;
    final LiquidGlass? lens = s._glass;
    final Rect? r = rail;
    final bool drawRail = railDrawn && r != null;

    if (lens == null || standIn != null) {
      s._following.paintedAt(null);
      // No shader (yet, or at all), or glass turned down: the flat control. While the shader
      // loads, a rail that will be glass is not drawn flat first. Turned down, a glass rail is
      // its opaque stand-in (glass.md, What stands in).
      if (drawRail) {
        final RRect shape = grownRail(r, railRadius, Offset.zero);
        if (standIn != null && glassRail) {
          paintOpaquePane(canvas, shape, look.track, paper, standIn == PaneStandIn.outlined ? outline : null);
        } else {
          canvas.drawRRect(
            shape,
            Paint()..color = look.track.withValues(alpha: loading && glassRail ? 0.5 : 1),
          );
        }
      }
      paintBeneath?.call(canvas, size, AuraLensLayer.rest);
      if (!s._lensDrawn) return;
      for (final AuraFieldLens l in lenses) {
        final RRect thumb = _thumb(l);
        canvas.drawRRect(thumb, Paint()..color = look.thumb);
        if (look.lineWidth > 0) {
          canvas.drawRRect(
            thumb.deflate(look.lineWidth / 2),
            Paint()
              ..style = PaintingStyle.stroke
              ..strokeWidth = look.lineWidth
              ..color = look.line,
          );
        }
        final void Function(Canvas, Rect)? onLens = l.paintOnLens;
        if (onLens != null) {
          canvas.save();
          canvas.clipRRect(thumb);
          onLens(canvas, l.box);
          canvas.restore();
        }
      }
      return;
    }

    final Rect quad = _quad(size);
    // Where the field stands: a transition or a drag can move it without painting it, and it is
    // then painted again where it stands (the glass primitive, Moving).
    final GlassPlace? place = _inBackdrop();
    final Offset? at = place?.at;
    final Offset full = s._fullSwell;
    final int through = (clampD(s._mostOpen) * kThroughSteps).round();
    final List<LensFrame> frames = <LensFrame>[for (int i = 0; i < lenses.length; i++) _frameOf(quad, i)];
    s._scene.ensure(
      // Even a slight opening can reveal the background before the first
      // quantized rail step. Test the real shader inputs for every thumb.
      samplesBackdrop: frames.any((frame) => frame.frost != 1 || frame.strength != 0),
      behindKey: (backdrop, backdropToken, place, backdrop?.box?.size),
      beneathKey: (size, through),
      quad: quad,
      devicePixelRatio: devicePixelRatio,
      glass: glass,
      lens: lens,
      railShader: s._railShader,
      rail: r,
      railRadius: railRadius,
      glassRail: glassRail,
      railDrawn: railDrawn,
      swell: stepSwell(full, through),
      look: look,
      behind: (Canvas c) {
        if (place != null) backdrop?.paintBehind(c, place.at, place.scale);
      },
      beneath: (Canvas c) => paintBeneath?.call(c, size, AuraLensLayer.through),
    );
    s._following.paintedAt(place);
    final LensPictures pictures = s._scene.pictures!;

    paintUnderLenses(
      canvas,
      <(LensFrame, Offset)>[
        if (s._lensDrawn)
          for (int i = 0; i < lenses.length; i++) (frames[i], lenses[i].box.center),
      ],
      quad.expandToInclude(Offset.zero & size),
      devicePixelRatio,
      () {
        if (drawRail) {
          final Offset? there = s._scene.railPictures == null ? null : at;
          paintRail(
            canvas,
            cache: s._scene,
            quad: quad,
            lens: lens,
            shader: s._railShader,
            rail: r,
            radius: railRadius,
            swell: s._swell,
            look: look,
            glass: glass,
            devicePixelRatio: devicePixelRatio,
            near: there == null || reduced ? null : backdrop?.near(s, there + quad.topLeft, glass),
          );
        }
        paintBeneath?.call(canvas, size, AuraLensLayer.rest);
      },
    );
    if (!s._lensDrawn) return;

    for (int i = 0; i < lenses.length; i++) {
      final LensFrame frame = frames[i];
      paintLens(
        canvas,
        quad: quad,
        lens: lens,
        shader: s._lensShader(i)!,
        frame: frame,
        pictures: pictures,
        devicePixelRatio: devicePixelRatio,
        behind: bendRail && drawRail
            ? railBehind(
                quad: quad,
                rail: r,
                radius: railRadius,
                fullSwell: full,
                pc: clampD(s._open(i)),
                frame: frame,
                look: look,
                glass: glass,
              )
            : null,
      );
      final AuraFieldLens l = lenses[i];
      final void Function(Canvas, Rect)? onLens = l.paintOnLens;
      if (onLens != null) paintOnLens(canvas, frame, l.box.center, (Canvas c) => onLens(c, l.box));
    }
  }

  @override
  bool shouldRepaint(_FieldPainter old) =>
      !identical(old.lenses, lenses) ||
      old.rail != rail ||
      old.railRadius != railRadius ||
      old.look != look ||
      old.clear != clear ||
      old.paintBeneath != paintBeneath ||
      old.backdrop != backdrop ||
      old.backdropToken != backdropToken ||
      old.glassRail != glassRail ||
      old.bendRail != bendRail ||
      old.restFrost != restFrost ||
      old.restStrength != restStrength ||
      old.devicePixelRatio != devicePixelRatio ||
      old.glass != glass ||
      old.ready != ready ||
      old.loading != loading ||
      old.reduced != reduced ||
      old.standIn != standIn ||
      old.paper != paper ||
      old.outline != outline ||
      old.railDrawn != railDrawn;
}
