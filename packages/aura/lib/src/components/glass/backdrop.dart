import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/aura_glass.dart';
import '../../theme/aura_theme.dart';
import 'lens.dart';
import 'picture.dart';

/// What lies behind glass (glass.md, What is behind).
///
/// A shader cannot read the screen on every platform, so glass is told what is behind it: a
/// host wraps that in an [AuraGlassBackdrop], and glass inside paints the same picture into what
/// it bends. A picture that moves (content that scrolls) changes [AuraGlassBackdrop.token] as it
/// does, and the glass takes it again.

/// Paints what lies behind glass into a box of [size].
typedef AuraBackdropPainter = void Function(Canvas canvas, Size size);

/// A body of glass in a backdrop, which glass that comes near it may melt into.
@immutable
class GlassBody {
  const GlassBody({required this.box, required this.radius, required this.look, this.layer = 0});

  /// Where it is, in the backdrop's box.
  final Rect box;
  final double radius;

  /// The glass on this frame: what of it is shared with glass it has melted into, across the
  /// bridge between them (its tint and blur, and how it bends the picture).
  final LensFrame look;

  /// It is drawn over bodies of a lower layer.
  final int layer;

  @override
  bool operator ==(Object other) =>
      other is GlassBody &&
      other.box == box &&
      other.radius == radius &&
      other.layer == layer &&
      other.look.unit == look.unit &&
      other.look.color == look.color &&
      other.look.frost == look.frost &&
      other.look.softFloor == look.softFloor &&
      other.look.saturation == look.saturation &&
      other.look.bevel == look.bevel &&
      other.look.band == look.band &&
      other.look.refract == look.refract &&
      other.look.magnify == look.magnify &&
      other.look.dispersion == look.dispersion &&
      other.look.blurCenter == look.blurCenter &&
      other.look.blurEdge == look.blurEdge;

  @override
  int get hashCode => Object.hash(box, radius, layer, look.frost, look.bevel, look.refract);
}

/// Where glass stands in its backdrop's box: where a point of its own box is there, and the scale
/// its box is drawn at (a dialog that grows as it opens draws its glass at less than 1).
@immutable
class GlassPlace {
  const GlassPlace(this.at, this.scale);

  final Offset at;
  final double scale;

  @override
  bool operator ==(Object other) => other is GlassPlace && other.at == at && other.scale == scale;

  @override
  int get hashCode => Object.hash(at, scale);
}

/// Glass melts into glass that comes near it, as a drop of water does into a pool: the sides
/// that face each other lean out, nearer still a bridge forms between them, and it thins and
/// lets go as they part (the reference's `COHESION`, a smooth union of the two shapes). How near
/// and how soft are the theme's `joinReach` and `joinSoftness` (glass.md, Tokens > Joining).
abstract final class Cohesion {
  static double gap(Rect a, Rect b) => math.max(
    (b.center.dx - a.center.dx).abs() - (a.width + b.width) / 2,
    (b.center.dy - a.center.dy).abs() - (a.height + b.height) / 2,
  );

  /// How far two bodies [gap] apart have joined: 0 apart, 1 as one, at half of [reach].
  static double join(double gap, double reach) => 1 - smoothD(0.5, 1, gap / reach);
}

enum _Kind { painted, pictured, over }

/// Declares what lies behind the glass inside it.
///
/// - [AuraGlassBackdrop.new] is painted: [painter] paints it, and glass reads that. On screen it
///   paints [onScreen] instead when given: less, over a page that is drawn already.
/// - [AuraGlassBackdrop.picture] reads an [AuraGlassPicture] of a page, taken only while glass
///   inside reads it.
/// - [AuraGlassBackdrop.over] lays [painter] over the backdrop already in scope: glass reads both,
///   and only [painter] is painted on screen (a fade over a pictured page).
///
/// A page that is pictured does not declare itself to what is inside it: only what floats over
/// it stands in a backdrop (glass.md, What is behind).
class AuraGlassBackdrop extends StatefulWidget {
  const AuraGlassBackdrop({
    super.key,
    required AuraBackdropPainter this.painter,
    this.onScreen,
    this.token,
    required this.child,
  }) : picture = null,
       ground = null,
       _kind = _Kind.painted;

  /// Glass inside reads [picture], with [painter] laid over it. Before the first picture it reads
  /// [ground], `surfaces.paper` unless given. On screen only [painter] is painted.
  const AuraGlassBackdrop.picture({
    super.key,
    required AuraGlassPicture this.picture,
    this.ground,
    this.painter,
    this.token,
    required this.child,
  }) : onScreen = null,
       _kind = _Kind.pictured;

  /// Glass inside reads the backdrop above this one, with [painter] laid over it. On screen only
  /// [painter] is painted.
  const AuraGlassBackdrop.over({
    super.key,
    required AuraBackdropPainter this.painter,
    this.token,
    required this.child,
  }) : picture = null,
       ground = null,
       onScreen = null,
       _kind = _Kind.over;

  /// Paints the backdrop into a box of the given size; with a picture or a backdrop above, what
  /// is laid over that.
  final AuraBackdropPainter? painter;

  /// What is painted on screen behind [child] when that is less than [painter]: over a page that
  /// is drawn already, only what this adds to it. Glass still reads [painter].
  final AuraBackdropPainter? onScreen;

  /// The page glass reads, for [AuraGlassBackdrop.picture].
  final AuraGlassPicture? picture;

  /// What glass reads before the first picture is taken.
  final Color? ground;

  /// Changes when what [painter] paints does, so glass takes it again.
  final Object? token;
  final Widget child;
  final _Kind _kind;

  /// Whether anything is declared behind [context], without depending on what it paints. What
  /// stands on glass has nothing behind it (glass.md, Where it goes, rule 5).
  static bool isDeclared(BuildContext context) =>
      (context.getElementForInheritedWidgetOfExactType<_BackdropScope>()?.widget as _BackdropScope?)?.state !=
      null;

  @override
  State<AuraGlassBackdrop> createState() => AuraGlassBackdropState();
}

class AuraGlassBackdropState extends State<AuraGlassBackdrop> {
  RenderBox? get box => context.findRenderObject() as RenderBox?;

  final Map<Object, GlassBody> _bodies = <Object, GlassBody>{};

  /// What glass in this backdrop reads it now. A pictured page is taken only while some does.
  final Set<Object> _readers = <Object>{};

  /// Ticks when a body of glass in this backdrop moves or changes: glass near it draws again.
  final ValueNotifier<int> bodies = ValueNotifier<int>(0);

  AuraGlassPicture? _listening;
  AuraGlassBackdropState? _outer;
  bool _readingOuter = false;

  /// What a pictured backdrop paints until its first picture is taken; set on every build.
  late Color _ground;

  /// Changes whenever what glass reads here does: the widget's token, the picture's version, or
  /// the token of the backdrop this lies over.
  Object? get token => switch (widget._kind) {
    _Kind.painted => widget.token,
    _Kind.pictured => Object.hash(widget.token, widget.picture?.version),
    _Kind.over => Object.hash(widget.token, _outer?.token),
  };

  /// [owner] is glass that reads this backdrop. Safe to call on every build.
  void enter(Object owner) {
    // A stand-in cannot sample the page. Each reader enters again when
    // its shader loads, before the first real pane or lens is painted.
    if (LiquidGlass.loaded == null || !_readers.add(owner)) return;
    _follow();
  }

  /// [owner] no longer reads this backdrop, and its body, if it had one, is gone. Silent: glass
  /// near it is not told, as it leaves the tree.
  void leave(Object owner) {
    _bodies.remove(owner);
    if (_readers.remove(owner)) _follow();
  }

  /// Listens to what this backdrop reads while something reads it, and only then.
  void _follow() {
    if (!mounted) return;
    final bool reading = _readers.isNotEmpty;
    final AuraGlassPicture? picture = reading && widget._kind == _Kind.pictured ? widget.picture : null;
    if (!identical(picture, _listening)) {
      _listening?.removeListener(_changed);
      _listening = picture?..addListener(_changed);
    }
    final bool outer = reading && widget._kind == _Kind.over;
    if (outer != _readingOuter) {
      _readingOuter = outer;
      if (outer) {
        _outer?.enter(this);
      } else {
        _outer?.leave(this);
      }
    }
  }

  void _changed() {
    if (mounted) setState(() {});
  }

  /// Says where [owner]'s glass is and how it looks, or with null that it is gone. Not to be
  /// called while painting: glass near it is asked to paint again.
  void setBody(Object owner, GlassBody? body) {
    if (_bodies[owner] == body) return;
    if (body == null) {
      _bodies.remove(owner);
    } else {
      _bodies[owner] = body;
    }
    bodies.value++;
  }

  /// The glass [owner]'s melts into on this frame: the nearest other body within reach, seen
  /// from a quad whose top left is [origin] in this backdrop's box. Null when none is near.
  LensNear? near(Object owner, Offset origin, AuraGlassTokens glass) {
    final GlassBody? mine = _bodies[owner];
    if (mine == null) return null;
    GlassBody? nearest;
    double gap = glass.joinReach;
    for (final MapEntry<Object, GlassBody> other in _bodies.entries) {
      if (identical(other.key, owner)) continue;
      final double g = Cohesion.gap(mine.box, other.value.box);
      if (g < gap) {
        gap = g;
        nearest = other.value;
      }
    }
    if (nearest == null) return null;
    final double join = Cohesion.join(gap, glass.joinReach);
    if (join <= 0.004) return null;
    final Rect box = nearest.box.shift(-origin);
    return LensNear(
      cx: box.center.dx,
      cy: box.center.dy,
      hx: box.width / 2,
      hy: box.height / 2,
      radius: nearest.radius,
      soft: glass.joinSoftness * join,
      join: join,
      over: nearest.layer > mine.layer,
      color: nearest.look.color,
      frost: nearest.look.frost,
      softFloor: nearest.look.softFloor,
      saturation: nearest.look.saturation,
      bevel: nearest.look.bevel * nearest.look.unit,
      band: nearest.look.band * nearest.look.unit,
      refract: nearest.look.refract * nearest.look.unit,
      magnify: nearest.look.magnify,
      dispersion: nearest.look.dispersion,
      blurCenter: nearest.look.blurCenter,
      blurEdge: nearest.look.blurEdge,
    );
  }

  @override
  void didUpdateWidget(AuraGlassBackdrop oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.picture, widget.picture) || oldWidget._kind != widget._kind) _follow();
  }

  @override
  void dispose() {
    _listening?.removeListener(_changed);
    _listening = null;
    if (_readingOuter) _outer?.leave(this);
    bodies.dispose();
    super.dispose();
  }

  /// Where [origin], a point in [of]'s box, is in this backdrop's box; null before layout.
  Offset? locate(RenderBox? of, [Offset origin = Offset.zero]) {
    final RenderBox? scope = box;
    if (scope == null || of == null || !scope.attached || !of.attached) return null;
    return of.localToGlobal(origin, ancestor: scope);
  }

  /// Where [origin], a point in [of]'s box, is in this backdrop's box, and the scale [of] is drawn
  /// at there; null before layout. Glass compares it after each frame with where it was painted:
  /// a route's transition can move glass without painting it again (glass primitive, Moving).
  GlassPlace? place(RenderBox? of, [Offset origin = Offset.zero]) {
    final RenderBox? scope = box;
    if (scope == null || of == null || !scope.attached || !of.attached) return null;
    final Matrix4 m = of.getTransformTo(scope);
    final double scale = math.sqrt(m.entry(0, 0) * m.entry(0, 0) + m.entry(1, 0) * m.entry(1, 0));
    return GlassPlace(MatrixUtils.transformPoint(m, origin), scale);
  }

  /// Paints the backdrop as it is seen from a box whose top left is [at] in this backdrop's box,
  /// drawn at [scale] there.
  void paintBehind(Canvas canvas, Offset at, [double scale = 1]) {
    final RenderBox? scope = box;
    if (scope == null || !scope.hasSize) return;
    canvas.save();
    if (scale != 1 && scale > 0) canvas.scale(1 / scale);
    canvas.translate(-at.dx, -at.dy);
    canvas.clipRect(Offset.zero & scope.size);
    switch (widget._kind) {
      case _Kind.painted:
        break;
      case _Kind.pictured:
        if (!widget.picture!.paint(canvas, scope)) {
          canvas.drawRect(Offset.zero & scope.size, Paint()..color = _ground);
        }
      case _Kind.over:
        final AuraGlassBackdropState? outer = _outer;
        final Offset? here = outer?.locate(scope);
        if (outer != null && here != null) outer.paintBehind(canvas, here);
    }
    widget.painter?.call(canvas, scope.size);
    canvas.restore();
  }

  @override
  Widget build(BuildContext context) {
    if (widget._kind == _Kind.pictured) _ground = widget.ground ?? context.aura.colors.surfaces.paper;
    if (widget._kind == _Kind.over) {
      final AuraGlassBackdropState? outer = glassBackdropOf(context);
      if (!identical(outer, _outer)) {
        if (_readingOuter) _outer?.leave(this);
        _outer = outer;
        if (_readingOuter) _outer?.enter(this);
      }
    }
    final AuraBackdropPainter? screen = widget._kind == _Kind.painted
        ? widget.onScreen ?? widget.painter
        : widget.painter;
    return _BackdropScope(
      state: this,
      token: token,
      child: CustomPaint(
        painter: screen == null ? null : _BackdropPainter(screen, widget.token),
        child: widget.child,
      ),
    );
  }
}

/// The backdrop the glass at [context] is over, or null: none is declared, or [context] stands on
/// glass. Glass that reads it depends on it, and builds again when the backdrop's picture changes.
/// Inside the primitive only: components ask [AuraGlass.of] and [AuraGlassBackdrop.isDeclared].
AuraGlassBackdropState? glassBackdropOf(BuildContext context) =>
    context.dependOnInheritedWidgetOfExactType<_BackdropScope>()?.state;

/// [child] stands on glass: it sees nothing declared behind it, so glass is not laid on glass
/// (glass.md, Where it goes, rule 5). A segmented control on a glass bar keeps its flat track,
/// and its thumb is still a lens.
Widget onGlass(Widget child) => _BackdropScope(state: null, token: null, child: child);

/// A solid surface that covers what is declared behind, as a sheet does: [child] stands on it
/// and sees nothing declared behind it, so a surface there is drawn as in `flat` and a selection
/// that moves is still a lens (glass.md, Where it goes, rule 2).
class AuraGlassCovered extends StatelessWidget {
  const AuraGlassCovered({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => _BackdropScope(state: null, token: null, child: child);
}

class _BackdropScope extends InheritedWidget {
  const _BackdropScope({required this.state, required this.token, required super.child});

  /// Null where what is inside stands on glass.
  final AuraGlassBackdropState? state;
  final Object? token;

  @override
  bool updateShouldNotify(_BackdropScope old) => old.token != token || old.state != state;
}

class _BackdropPainter extends CustomPainter {
  _BackdropPainter(this.painter, this.token);

  final AuraBackdropPainter painter;
  final Object? token;

  @override
  void paint(Canvas canvas, Size size) => painter(canvas, size);

  /// What the backdrop paints takes no hits: a tap or a scroll where no child stands goes on to
  /// what is behind it, as through a fade laid round a dock (glass.md, Layout & behaviour).
  @override
  bool? hitTest(Offset position) => false;

  @override
  bool shouldRepaint(_BackdropPainter old) => old.token != token || old.painter != painter;
}
