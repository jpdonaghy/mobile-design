// AuraPart: names one piece of a component (specs/components/00-primitives/part.md).
//
// In an app nothing is above a component, and a part is its child and nothing more. Under an
// AuraPartScope (the gallery) each part sits on a thin render box that reports where it is and,
// when the scope's filter leaves it out, neither paints nor answers hit tests.
import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

/// Draws an around part's own paint when [drawn] is true, and always returns [child] inside it
/// with the same layout.
typedef AuraPartBuilder = Widget Function(BuildContext context, bool drawn, Widget child);

/// Names one piece of a component.
///
/// Wrap a piece that has no other named piece inside it: a label, an icon, a spinner. For a piece
/// that draws round other pieces (a container), use [AuraPart.around].
class AuraPart extends StatelessWidget {
  const AuraPart({super.key, required this.id, required this.child});

  /// A piece that draws round other pieces. [builder] draws the piece's own paint only when
  /// `drawn` is true, and always returns the child it is given inside it, with the same layout
  /// either way (an empty decoration rather than no wrapper), so the pieces inside keep their
  /// place when the container is left out. A piece with no paint of its own, a region that only
  /// groups others, gives no [builder].
  const factory AuraPart.around({Key? key, required String id, AuraPartBuilder? builder, required Widget child}) =
      _AuraAroundPart;

  /// The Anatomy name in lower case with hyphens: `container`, `label`, `end-icon`.
  final String id;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final AuraPartScope? scope = AuraPartScope.maybeOf(context);
    if (scope == null) return child;
    // A leaf seals what is under it: a component used inside this piece (an icon in `end-icon`)
    // keeps its own part names to itself, so they are neither reported nor filtered here.
    return _PartBox(
      id: id,
      drawn: scope._draws(id),
      around: false,
      registry: scope.registry,
      child: _PartScopeData(scope: null, child: child),
    );
  }
}

class _AuraAroundPart extends AuraPart {
  const _AuraAroundPart({super.key, required super.id, this.builder, required super.child});

  final AuraPartBuilder? builder;

  @override
  Widget build(BuildContext context) {
    final AuraPartScope? scope = AuraPartScope.maybeOf(context);
    final AuraPartBuilder? builder = this.builder;
    if (scope == null) return builder == null ? child : builder(context, true, child);
    final bool drawn = scope._draws(id);
    final Widget inner = _PartInner(child: child);
    return _PartBox(
      id: id,
      drawn: drawn,
      around: true,
      registry: scope.registry,
      child: builder == null ? inner : builder(context, drawn, inner),
    );
  }
}

/// What the gallery puts above a component: which parts draw, and where they report.
///
/// Scopes do not nest in meaning: the nearest one wins.
class AuraPartScope extends StatelessWidget {
  const AuraPartScope({super.key, this.only, this.registry, required this.child});

  /// The ids that draw. Null draws everything; a set draws those pieces and no others.
  final Set<String>? only;

  /// Where the parts below report their render boxes.
  final AuraPartRegistry? registry;

  final Widget child;

  /// The nearest scope, or null in an app.
  static AuraPartScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<_PartScopeData>()?.scope;

  bool _draws(String id) => only?.contains(id) ?? true;

  @override
  Widget build(BuildContext context) => _PartScopeData(scope: this, child: _PartFrame(child: child));
}

class _PartScopeData extends InheritedWidget {
  const _PartScopeData({required this.scope, required super.child});

  /// Null under a leaf part: below it, it is as if no scope were above.
  final AuraPartScope? scope;

  @override
  bool updateShouldNotify(_PartScopeData oldWidget) {
    final AuraPartScope? now = scope, was = oldWidget.scope;
    if (now == null || was == null) return (now == null) != (was == null);
    return !setEquals(now.only, was.only) || now.registry != was.registry;
  }
}

/// The parts under one or more scopes: their ids in paint order and their rectangles.
///
/// Fires after a frame in which a part appeared, left, moved or changed size within its scope.
/// A component that repeats a piece reports it once: the registry keeps the first in paint order.
class AuraPartRegistry extends ChangeNotifier {
  final List<_RenderPart> _parts = <_RenderPart>[];
  List<(String, Rect)> _seen = const <(String, Rect)>[];
  bool _ordered = true;
  bool _checkPending = false;
  bool _disposed = false;

  /// Every id reported, once each, in paint order (first drawn first).
  List<String> get ids {
    _order();
    final List<String> out = <String>[];
    for (final _RenderPart part in _parts) {
      if (!out.contains(part.id)) out.add(part.id);
    }
    return out;
  }

  /// The rectangle of [id]'s render box in [ancestor]'s coordinates (null: the view's), or null
  /// if no part by that id is laid out.
  Rect? rectOf(String id, {RenderObject? ancestor}) {
    _order();
    for (final _RenderPart part in _parts) {
      if (part.id == id && part.attached && part.hasSize) {
        return MatrixUtils.transformRect(part.getTransformTo(ancestor), Offset.zero & part.size);
      }
    }
    return null;
  }

  void _add(_RenderPart part) {
    _parts.add(part);
    _ordered = false;
    _schedule();
  }

  void _remove(_RenderPart part) {
    _parts.remove(part);
    _schedule();
  }

  /// Checks once, after the frame being built, whether anything a listener sees has changed.
  void _schedule() {
    if (_checkPending || _disposed) return;
    _checkPending = true;
    SchedulerBinding.instance.addPostFrameCallback((_) => _check(), debugLabel: 'AuraPartRegistry.check');
  }

  void _check() {
    _checkPending = false;
    if (_disposed) return;
    // A keyed reorder moves render boxes without detaching them, so order again on every check.
    _ordered = false;
    _order();
    final List<(String, Rect)> now = <(String, Rect)>[
      for (final _RenderPart part in _parts)
        if (part.attached && part.hasSize)
          (part.id, MatrixUtils.transformRect(part.getTransformTo(part._frame), Offset.zero & part.size)),
    ];
    if (!listEquals(now, _seen)) {
      _seen = now;
      notifyListeners();
    }
    // A part can move without being laid out or painted again (its parent moved it). While
    // someone listens, look again after each frame; an idle view has no frames and costs nothing.
    if (hasListeners && _parts.isNotEmpty) _schedule();
  }

  void _order() {
    if (_ordered) return;
    mergeSort(_parts, compare: _paintOrder);
    _ordered = true;
  }

  @override
  void dispose() {
    _disposed = true;
    _parts.clear();
    super.dispose();
  }
}

/// Tree order, which is paint order for every layout widget: a parent paints before its
/// children, and children paint in child order.
int _paintOrder(RenderObject a, RenderObject b) {
  if (identical(a, b)) return 0;
  List<RenderObject> path(RenderObject node) {
    final List<RenderObject> out = <RenderObject>[];
    for (RenderObject? n = node; n != null; n = n.parent) {
      out.add(n);
    }
    return out.reversed.toList();
  }

  final List<RenderObject> pa = path(a), pb = path(b);
  var i = 0;
  while (i < pa.length && i < pb.length && identical(pa[i], pb[i])) {
    i++;
  }
  if (i == 0) return 0; // Different trees: keep the order they were added in.
  if (i == pa.length) return -1; // a is an ancestor of b.
  if (i == pb.length) return 1;
  var order = 0;
  pa[i - 1].visitChildren((RenderObject child) {
    if (order != 0) return;
    if (identical(child, pa[i])) order = -1;
    if (identical(child, pb[i])) order = 1;
  });
  return order;
}

class _PartBox extends SingleChildRenderObjectWidget {
  const _PartBox({
    required this.id,
    required this.drawn,
    required this.around,
    required this.registry,
    required super.child,
  });

  final String id;
  final bool drawn;
  final bool around;
  final AuraPartRegistry? registry;

  @override
  _RenderPart createRenderObject(BuildContext context) =>
      _RenderPart(id, drawn, around, registry);

  @override
  void updateRenderObject(BuildContext context, _RenderPart renderObject) {
    renderObject
      ..id = id
      ..drawn = drawn
      ..around = around
      ..registry = registry;
  }
}

/// A part's box under a scope: the same layout as its child; paint and hits only when drawn.
class _RenderPart extends RenderProxyBox {
  _RenderPart(this._id, this._drawn, this._around, this._registry);

  String get id => _id;
  String _id;
  set id(String value) {
    if (value == _id) return;
    _id = value;
    _registry?._schedule();
  }

  bool get drawn => _drawn;
  bool _drawn;
  set drawn(bool value) {
    if (value == _drawn) return;
    _drawn = value;
    markNeedsPaint();
  }

  bool get around => _around;
  bool _around;
  set around(bool value) {
    if (value == _around) return;
    _around = value;
    markNeedsPaint();
  }

  AuraPartRegistry? get registry => _registry;
  AuraPartRegistry? _registry;
  set registry(AuraPartRegistry? value) {
    if (value == _registry) return;
    if (attached) _registry?._remove(this);
    _registry = value;
    if (attached) _registry?._add(this);
  }

  /// The box an around part wraps its child in, for hit testing the child alone.
  _RenderPartInner? _inner;

  /// The scope's box: rectangles are compared in its coordinates, so moving the whole component
  /// is not news.
  RenderObject? _frame;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    _frame = null;
    for (RenderObject? n = parent; n != null; n = n.parent) {
      if (n is _RenderPartFrame) {
        _frame = n;
        break;
      }
    }
    _registry?._add(this);
  }

  @override
  void detach() {
    _registry?._remove(this);
    _frame = null;
    super.detach();
  }

  @override
  void performLayout() {
    super.performLayout();
    _registry?._schedule();
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    _registry?._schedule();
    // An around part's builder leaves out its own paint; the child it wraps still draws.
    if (_drawn || _around) super.paint(context, offset);
  }

  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (_drawn) return super.hitTest(result, position: position);
    final _RenderPartInner? inner = _inner;
    if (!_around || inner == null || !inner.attached) return false;
    // Left out: only the pieces inside answer, never the container's own area.
    final bool hit = result.addWithPaintTransform(
      transform: inner.getTransformTo(this),
      position: position,
      hitTest: (BoxHitTestResult result, Offset position) => inner.hitTest(result, position: position),
    );
    if (hit) result.add(BoxHitTestEntry(this, position));
    return hit;
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties
      ..add(StringProperty('id', _id))
      ..add(FlagProperty('drawn', value: _drawn, ifFalse: 'left out'))
      ..add(FlagProperty('around', value: _around, ifTrue: 'around'));
  }
}

class _PartInner extends SingleChildRenderObjectWidget {
  const _PartInner({required super.child});

  @override
  _RenderPartInner createRenderObject(BuildContext context) => _RenderPartInner();
}

/// Marks where an around part's child starts, so the part can hit test the child alone.
class _RenderPartInner extends RenderProxyBox {
  _RenderPart? _owner;

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    for (RenderObject? n = parent; n != null; n = n.parent) {
      if (n is _RenderPart && n.around) {
        _owner = n.._inner = this;
        break;
      }
    }
  }

  @override
  void detach() {
    if (_owner?._inner == this) _owner!._inner = null;
    _owner = null;
    super.detach();
  }
}

class _PartFrame extends SingleChildRenderObjectWidget {
  const _PartFrame({required super.child});

  @override
  RenderProxyBox createRenderObject(BuildContext context) => _RenderPartFrame();
}

class _RenderPartFrame extends RenderProxyBox {}
