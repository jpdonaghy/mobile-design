import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Where a specimen sits in its view.
///
/// In a view of fixed size (the page's `stage` and `tile` modes) the specimen gets loose
/// constraints, at most the view less [margin] on every side, and is centred. One that cannot fit
/// (a row wider than the view, a screen taller than it) is laid out at the size it needs and
/// scaled down whole, so it is never squeezed and never clipped. In a view that sizes to its
/// content (`inline`) the specimen keeps its own size, scaled down only if it is wider than the
/// view.
///
/// With a [screen] (a phone's, in the component's own pixels) the specimen is laid out on that
/// screen less [margin], whatever the view's size, and the screen is scaled to the view whole.
/// So a component is as wide as it is on a phone, and a small one is scaled like a wide one. The
/// page says how large a phone may be: its cards stop at the screen's own size, and one lifted off
/// the page to be looked at closely is larger (site/lib/phone-zoom.ts).
///
/// The child's coordinates are the component's own: [RenderSpecimenFrame.child] is the ancestor
/// to measure against when a value must be in the component's pixels, not the screen's.
class SpecimenFrame extends SingleChildRenderObjectWidget {
  const SpecimenFrame({super.key, required this.margin, this.screen, required super.child});

  final double margin;
  final Size? screen;

  @override
  RenderSpecimenFrame createRenderObject(BuildContext context) => RenderSpecimenFrame(margin, screen);

  @override
  void updateRenderObject(BuildContext context, RenderSpecimenFrame renderObject) {
    renderObject
      ..margin = margin
      ..screen = screen;
  }
}

class RenderSpecimenFrame extends RenderProxyBox {
  RenderSpecimenFrame(this._margin, [this._screen]);

  Size? get screen => _screen;
  Size? _screen;
  set screen(Size? value) {
    if (value == _screen) return;
    _screen = value;
    markNeedsLayout();
  }

  double get margin => _margin;
  double _margin;
  set margin(double value) {
    if (value == _margin) return;
    _margin = value;
    markNeedsLayout();
  }

  /// The child's scale and its top-left in this box.
  double _scale = 1;
  Offset _offset = Offset.zero;

  @override
  void performLayout() {
    final RenderBox? child = this.child;
    if (child == null) {
      size = constraints.smallest;
      return;
    }
    if (!constraints.hasBoundedWidth) {
      child.layout(constraints, parentUsesSize: true);
      _scale = 1;
      _offset = Offset.zero;
      size = constraints.constrain(child.size);
      return;
    }
    final bool fixed = constraints.hasBoundedHeight;
    final Size? screen = _screen;
    if (fixed && screen != null) {
      // The screen's own scale in this view, the same for whatever is on it. It may be over 1:
      // the page decides how large a phone is.
      final double fit = math.min(constraints.maxWidth / screen.width, constraints.maxHeight / screen.height);
      final double roomW = math.max(1, screen.width - 2 * _margin);
      final double roomH = math.max(1, screen.height - 2 * _margin);
      final double layoutW = math.max(roomW, _intrinsic(() => child.getMinIntrinsicWidth(double.infinity)));
      final double layoutH = math.max(roomH, _intrinsic(() => child.getMinIntrinsicHeight(layoutW)));
      child.layout(BoxConstraints(maxWidth: layoutW, maxHeight: layoutH), parentUsesSize: true);
      final Size c = child.size;
      // One that is larger than the screen's room is brought down to it, as in any other view.
      _scale = fit * math.min(1, math.min(c.width > 0 ? roomW / c.width : 1, c.height > 0 ? roomH / c.height : 1));
      size = constraints.biggest;
      _offset = Offset((size.width - c.width * _scale) / 2, (size.height - c.height * _scale) / 2);
      return;
    }
    final double m = fixed ? _margin : 0;
    final double roomW = math.max(1, constraints.maxWidth - 2 * m);
    final double roomH = fixed ? math.max(1, constraints.maxHeight - 2 * m) : double.infinity;
    // What the specimen cannot go below: a rigid row's width, a screen's height. A box that has
    // no intrinsic size answers 0 here, which means it takes what it is given.
    final double layoutW = math.max(roomW, _intrinsic(() => child.getMinIntrinsicWidth(double.infinity)));
    final double layoutH = fixed ? math.max(roomH, _intrinsic(() => child.getMinIntrinsicHeight(layoutW))) : double.infinity;
    // Inline, a view that fills the page's width keeps doing so.
    final double minW = fixed ? 0 : math.min(constraints.minWidth, layoutW);
    child.layout(BoxConstraints(minWidth: minW, maxWidth: layoutW, maxHeight: layoutH), parentUsesSize: true);
    final Size c = child.size;
    _scale = math.min(1, math.min(c.width > 0 ? roomW / c.width : 1, c.height > 0 && fixed ? roomH / c.height : 1));
    if (fixed) {
      size = constraints.biggest;
      _offset = Offset((size.width - c.width * _scale) / 2, (size.height - c.height * _scale) / 2);
    } else {
      size = constraints.constrain(Size(c.width * _scale, c.height * _scale));
      _offset = Offset((size.width - c.width * _scale) / 2, 0);
    }
  }

  /// An intrinsic size, asked the way the framework's own checks ask: a box that cannot answer
  /// (a LayoutBuilder) answers 0 rather than failing.
  static double _intrinsic(double Function() measure) {
    var debug = false;
    assert(() {
      debug = true;
      return true;
    }());
    if (!debug) return measure();
    final bool was = RenderObject.debugCheckingIntrinsics;
    RenderObject.debugCheckingIntrinsics = true;
    try {
      return measure();
    } finally {
      RenderObject.debugCheckingIntrinsics = was;
    }
  }

  Matrix4 get _transform => Matrix4.identity()
    ..translateByDouble(_offset.dx, _offset.dy, 0, 1)
    ..scaleByDouble(_scale, _scale, 1, 1);

  @override
  void paint(PaintingContext context, Offset offset) {
    final RenderBox? child = this.child;
    if (child == null) return;
    if (_scale == 1) {
      layer = null;
      context.paintChild(child, offset + _offset);
      return;
    }
    layer = context.pushTransform(
      needsCompositing,
      offset,
      _transform,
      (PaintingContext context, Offset offset) => context.paintChild(child, offset),
      oldLayer: layer is TransformLayer ? layer! as TransformLayer : null,
    );
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final RenderBox? child = this.child;
    if (child == null) return false;
    return result.addWithPaintTransform(
      transform: _transform,
      position: position,
      hitTest: (BoxHitTestResult result, Offset position) => child.hitTest(result, position: position),
    );
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) => transform.multiply(_transform);

  @override
  double computeMinIntrinsicWidth(double height) => 0;
  @override
  double computeMaxIntrinsicWidth(double height) => 0;
  @override
  double computeMinIntrinsicHeight(double width) => 0;
  @override
  double computeMaxIntrinsicHeight(double width) => 0;

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      constraints.hasBoundedHeight ? constraints.biggest : constraints.smallest;
}
