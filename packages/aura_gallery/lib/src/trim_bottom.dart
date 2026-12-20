import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// [child], laid out as it is and counted [by] shorter at its foot.
class TrimBottom extends SingleChildRenderObjectWidget {
  const TrimBottom({super.key, required this.by, required super.child});

  final double by;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderFoot(by);

  @override
  void updateRenderObject(BuildContext context, covariant RenderProxyBox renderObject) =>
      (renderObject as _RenderFoot).by = by;
}

class _RenderFoot extends RenderProxyBox {
  _RenderFoot(this._by);

  double _by;
  set by(double value) {
    if (value == _by) return;
    _by = value;
    markNeedsLayout();
  }

  Size _less(BoxConstraints constraints, Size child) =>
      constraints.constrain(Size(child.width, math.max(0, child.height - _by)));

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      _less(constraints, child?.getDryLayout(constraints) ?? Size.zero);

  @override
  double computeMinIntrinsicHeight(double width) => math.max(0, super.computeMinIntrinsicHeight(width) - _by);

  @override
  double computeMaxIntrinsicHeight(double width) => math.max(0, super.computeMaxIntrinsicHeight(width) - _by);

  @override
  void performLayout() {
    final RenderBox? child = this.child;
    child?.layout(constraints, parentUsesSize: true);
    size = _less(constraints, child?.size ?? Size.zero);
  }
}
