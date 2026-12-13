// The sheet in glass (sheet.md, Glass): where it is glass, and its surface as a pane.
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import 'sheet_pane.dart';

/// The share of `surfaces.surface` laid over what the pane bends (sheet.md, Glass: `surface`,
/// tinted at 0.8).
const double sheetGlassFrost = 0.8;

/// Whether the sheet at [context] is a pane of glass: only where the material is glass, the page
/// is declared behind it and transparency is on. Otherwise it is drawn flat, on its full scrim
/// (sheet.md, Glass: Stands in).
bool sheetDrawsGlass(BuildContext context) => AuraGlass.of(context) == AuraGlassForm.full;

/// The sheet's surface in glass: a pane behind [child] with round top corners, cut where the
/// surface meets the screen's sides and foot (or the keyboard's top), so the sheet's foot is the
/// screen's (sheet.md, Glass).
///
/// [inset] is how far the screen's sides and foot lie beyond the surface (the frame's inset). A
/// sheet that has receded ([inset] above 0) meets no edge, so its pane is whole. While a fitted
/// sheet grows, the pane starts at the rising edge rather than at the top of the taller frame
/// beneath it, so its rim travels with the edge.
class SheetGlassSurface extends StatelessWidget {
  const SheetGlassSurface({super.key, required this.drawn, required this.inset, required this.child});

  /// Whether the pane is drawn; the gallery may leave the surface's own paint out.
  final bool drawn;
  final double inset;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double radius = aura.radii.lg;
    return _GlassSurface(
      radius: radius,
      pane: drawn
          ? AuraGlassPane(
              radius: radius,
              tint: aura.colors.surfaces.surface,
              surface: aura.colors.surfaces.paper,
              frost: sheetGlassFrost,
              cut: inset > 0 ? AuraGlassCut.none : const AuraGlassCut(left: true, right: true, bottom: true),
            )
          : const SizedBox.shrink(),
      child: child,
    );
  }
}

class _GlassSurface extends MultiChildRenderObjectWidget {
  _GlassSurface({required this.radius, required Widget pane, required Widget child})
    : super(children: <Widget>[pane, child]);

  final double radius;

  @override
  RenderSheetGlassSurface createRenderObject(BuildContext context) => RenderSheetGlassSurface(radius: radius);

  @override
  void updateRenderObject(BuildContext context, RenderSheetGlassSurface renderObject) {
    renderObject.radius = radius;
  }
}

class _SurfaceParentData extends ContainerBoxParentData<RenderBox> {}

/// Lays the content out as the surface's box and the pane behind it, from the visible top (the
/// rising edge of a fitted sheet that grows, read from its [RenderSheetFitBox]) to the surface's
/// foot.
class RenderSheetGlassSurface extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _SurfaceParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _SurfaceParentData> {
  RenderSheetGlassSurface({required this._radius});

  double get radius => _radius;
  double _radius;
  set radius(double value) {
    if (value == _radius) return;
    _radius = value;
    markNeedsPaint();
  }

  /// The fitted sheet's box this surface is in, which says how much of it is above the rising
  /// edge while it grows.
  RenderSheetFitBox? _fit;

  RenderBox get _pane => firstChild!;
  RenderBox get _content => lastChild!;

  /// How far down the surface the visible part starts.
  double _top = 0;

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _SurfaceParentData) child.parentData = _SurfaceParentData();
  }

  @override
  void attach(PipelineOwner owner) {
    super.attach(owner);
    for (RenderObject? above = parent; above != null; above = above.parent) {
      if (above is RenderSheetFitBox) {
        _fit = above..follow(this);
        break;
      }
    }
  }

  @override
  void detach() {
    _fit?.unfollow(this);
    _fit = null;
    super.detach();
  }

  @override
  double computeMinIntrinsicWidth(double height) => _content.getMinIntrinsicWidth(height);

  @override
  double computeMaxIntrinsicWidth(double height) => _content.getMaxIntrinsicWidth(height);

  @override
  double computeMinIntrinsicHeight(double width) => _content.getMinIntrinsicHeight(width);

  @override
  double computeMaxIntrinsicHeight(double width) => _content.getMaxIntrinsicHeight(width);

  @override
  double? computeDistanceToActualBaseline(TextBaseline baseline) =>
      _content.getDistanceToActualBaseline(baseline);

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      constraints.constrain(_content.getDryLayout(constraints));

  @override
  void performLayout() {
    final RenderBox content = _content;
    content.layout(constraints, parentUsesSize: true);
    size = constraints.constrain(content.size);
    (content.parentData! as _SurfaceParentData).offset = Offset.zero;
    _top = math.min(_fit?.reveal ?? 0, size.height);
    _pane.layout(BoxConstraints.tightFor(width: size.width, height: size.height - _top));
    (_pane.parentData! as _SurfaceParentData).offset = Offset(0, _top);
  }

  @override
  bool hitTestSelf(Offset position) {
    // The surface takes what lands on it, as a decorated box does, within its round top corners.
    final Radius corner = Radius.circular(_radius);
    return RRect.fromRectAndCorners(
      Rect.fromLTRB(0, _top, size.width, size.height),
      topLeft: corner,
      topRight: corner,
    ).contains(position);
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final RenderBox content = _content;
    return result.addWithPaintOffset(
      offset: (content.parentData! as _SurfaceParentData).offset,
      position: position,
      hitTest: (BoxHitTestResult result, Offset position) => content.hitTest(result, position: position),
    );
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    // Nothing clips it: above, its shadow falls on the page; its cut sides draw nothing past them.
    final RenderBox pane = _pane;
    context.paintChild(pane, offset + (pane.parentData! as _SurfaceParentData).offset);
    final RenderBox content = _content;
    context.paintChild(content, offset + (content.parentData! as _SurfaceParentData).offset);
  }
}
