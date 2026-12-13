// Where the open menu stands: hung from the Field's enclosure, as wide as it, under it or over
// it, and how it grows from the edge it hangs by (select-menu.md, Sizes / Dimensions: Panel
// width, Panel place; Motion).
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

/// Whether a panel [tall] high goes over the enclosure: when the room under it is less than the
/// panel is tall (select-menu.md, Panel place). When neither side has the room it takes the side
/// with more, and its rows scroll there.
bool selectMenuOpensAbove({required double tall, required double below, required double above}) =>
    tall > below && (tall <= above || above > below);

/// The first leader met in [root]'s subtree. In a Field it is the enclosure's: the enclosure
/// holds the control, so nothing inside the control comes first.
RenderLeaderLayer? firstLeaderIn(RenderObject root) {
  RenderLeaderLayer? found;
  void visit(RenderObject node) {
    if (found != null) return;
    if (node is RenderLeaderLayer) {
      found = node;
      return;
    }
    node.visitChildren(visit);
  }

  root.visitChildren(visit);
  return found;
}

/// The enclosure's size, as its link reports it, copied, so no box's own size is read from
/// outside it during layout.
Size? _sizeOf(RenderLeaderLayer leader) {
  final Size? size = leader.link.leaderSize;
  return size == null ? null : Size.copy(size);
}

/// Where [node] stands in [ancestor], from the offsets its parents gave it alone: it reads no
/// size and asks no box for its transform, so it may run in the middle of a layout. Between a
/// Field's box and its enclosure nothing moves or scales.
Offset _offsetWithin(RenderObject node, RenderObject ancestor) {
  Offset at = Offset.zero;
  RenderObject? box = node;
  while (box != null && !identical(box, ancestor)) {
    final ParentData? data = box.parentData;
    if (data is BoxParentData) at += data.offset;
    box = box.parent;
  }
  return at;
}

/// The room round the enclosure, in plain numbers in the enclosure's own space, its top left at
/// zero: what the panel needs to hang, read where reading it is safe (outside layout) and handed
/// to layout as numbers.
@immutable
class SelectMenuRoom {
  const SelectMenuRoom({required this.enclosure, required this.rise, required this.top, required this.bottom});

  /// The enclosure's size.
  final Size enclosure;

  /// How far the Field's top, its label row's, stands over the enclosure's: a panel over the
  /// field hangs from there.
  final double rise;

  /// The safe area's top edge, and its bottom edge (above a keyboard if one is up).
  final double top;
  final double bottom;

  @override
  bool operator ==(Object other) =>
      other is SelectMenuRoom &&
      other.enclosure == enclosure &&
      other.rise == rise &&
      other.top == top &&
      other.bottom == bottom;

  @override
  int get hashCode => Object.hash(enclosure, rise, top, bottom);
}

/// The screen's safe insets as the menu reads them: its padding, and at the bottom the keyboard
/// when it stands higher.
EdgeInsets selectMenuSafe(MediaQueryData screen) =>
    screen.padding.copyWith(bottom: math.max(screen.padding.bottom, screen.viewInsets.bottom));

/// Measures the room round [leader], the enclosure's box, against [stage], the box the menu
/// opens over, inside [safe]; [field] is the Field's whole box. Null while any of them is not
/// laid out. Call it outside layout only: it asks the boxes for their sizes and their places on
/// the screen, which a sheet sliding in, among others, allows only then.
SelectMenuRoom? measureSelectMenuRoom({
  required RenderLeaderLayer? leader,
  required RenderBox? field,
  required RenderBox? stage,
  required EdgeInsets safe,
}) {
  bool ready(RenderBox? box) => box != null && box.attached && box.hasSize;
  if (!ready(leader) || !ready(stage)) return null;
  final RenderBox enclosure = leader!, screen = stage!;
  double down(Offset global) => enclosure.globalToLocal(global).dy;
  return SelectMenuRoom(
    enclosure: Size.copy(enclosure.size),
    rise: ready(field) ? math.max(0, -down(field!.localToGlobal(Offset.zero))) : 0,
    top: down(screen.localToGlobal(Offset(0, safe.top))),
    bottom: down(screen.localToGlobal(Offset(0, screen.size.height - safe.bottom))),
  );
}

/// Grows a panel of [size] by [scale] about the middle of the edge it hangs by: its top when it
/// is under the enclosure, its bottom when it is over it.
Matrix4 _growFrom(Size size, {required bool above, required double scale}) {
  final double x = size.width / 2;
  final double y = above ? size.height : 0;
  return Matrix4.translationValues(x, y, 0)
    ..scaleByDouble(scale, scale, 1, 1)
    ..translateByDouble(-x, -y, 0, 1);
}

/// The route's page: as big as the overlay, laying the follower out loose. It takes no touch of
/// its own, so a tap beside the panel reaches the catcher under it.
class SelectMenuStage extends SingleChildRenderObjectWidget {
  const SelectMenuStage({super.key, super.child});

  @override
  RenderSelectMenuStage createRenderObject(BuildContext context) => RenderSelectMenuStage();
}

class RenderSelectMenuStage extends RenderProxyBox {
  @override
  void performLayout() {
    size = constraints.biggest;
    child?.layout(constraints.loosen());
  }
}

/// Inside a follower of the enclosure's link, which places it on the enclosure and moves it with
/// it: a box the enclosure's size, with the panel hung [gap] under it, or [gap] over the Field's
/// top, its label row's, when the room under the enclosure is short. The panel is laid out as wide
/// as the enclosure and, if it would pass the safe area, stops there. It paints at [scale] about
/// the edge it hangs by. Everything it knows of the world round it is in [room], plain numbers;
/// until there are some it draws nothing.
class SelectMenuHang extends SingleChildRenderObjectWidget {
  const SelectMenuHang({super.key, required this.room, required this.gap, required this.scale, super.child});

  final SelectMenuRoom? room;
  final double gap;
  final double scale;

  @override
  RenderSelectMenuHang createRenderObject(BuildContext context) =>
      RenderSelectMenuHang(room: room, gap: gap, scale: scale);

  @override
  void updateRenderObject(BuildContext context, RenderSelectMenuHang renderObject) {
    renderObject
      ..room = room
      ..gap = gap
      ..scale = scale;
  }
}

class RenderSelectMenuHang extends RenderProxyBox {
  RenderSelectMenuHang({required this._room, required this._gap, required this._scale});

  SelectMenuRoom? _room;
  set room(SelectMenuRoom? value) {
    if (value == _room) return;
    _room = value;
    markNeedsLayout();
  }

  double _gap;
  set gap(double value) {
    if (value == _gap) return;
    _gap = value;
    markNeedsLayout();
  }

  double _scale;
  set scale(double value) {
    if (value == _scale) return;
    _scale = value;
    markNeedsPaint();
  }

  /// Laid out against a measured room; until then nothing is drawn.
  bool _placed = false;
  bool _above = false;
  Offset _shift = Offset.zero;
  final LayerHandle<TransformLayer> _grown = LayerHandle<TransformLayer>();

  // Reads nothing but its own child and the numbers it was given.
  @override
  void performLayout() {
    final RenderBox? panel = child;
    final SelectMenuRoom? room = _room;
    _placed = false;
    if (panel == null || room == null) {
      size = constraints.smallest;
      panel?.layout(constraints.loosen());
      return;
    }
    final Size enclosure = room.enclosure;
    final double below = room.bottom - enclosure.height - _gap;
    final double above = -room.rise - _gap - room.top;

    final double width = enclosure.width;
    panel.layout(BoxConstraints.tightFor(width: width), parentUsesSize: true);
    _above = selectMenuOpensAbove(tall: panel.size.height, below: below, above: above);
    final double most = math.max(0, _above ? above : below);
    if (panel.size.height > most) {
      panel.layout(BoxConstraints(minWidth: width, maxWidth: width, maxHeight: most), parentUsesSize: true);
    }
    _shift = _above ? Offset(0, -room.rise - _gap - panel.size.height) : Offset(0, enclosure.height + _gap);
    _placed = true;
    size = constraints.constrain(enclosure);
  }

  Matrix4 get _toPanel =>
      Matrix4.translationValues(_shift.dx, _shift.dy, 0)
        ..multiply(_growFrom(child!.size, above: _above, scale: _scale));

  // The panel lies outside this box, under or over the enclosure: test it wherever it is.
  @override
  bool hitTest(BoxHitTestResult result, {required Offset position}) {
    if (!hitTestChildren(result, position: position)) return false;
    result.add(BoxHitTestEntry(this, position));
    return true;
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final RenderBox? panel = child;
    if (panel == null || !_placed || _scale == 0) return false;
    return result.addWithPaintTransform(
      transform: _toPanel,
      position: position,
      hitTest: (BoxHitTestResult result, Offset position) => panel.hitTest(result, position: position),
    );
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    if (_placed) transform.multiply(_toPanel);
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    final RenderBox? panel = child;
    if (panel == null || !_placed) {
      _grown.layer = null;
      return;
    }
    if (_scale == 1) {
      _grown.layer = null;
      context.paintChild(panel, offset + _shift);
      return;
    }
    _grown.layer = context.pushTransform(
      needsCompositing,
      offset + _shift,
      _growFrom(panel.size, above: _above, scale: _scale),
      (PaintingContext context, Offset offset) => context.paintChild(panel, offset),
      oldLayer: _grown.layer,
    );
  }

  @override
  void dispose() {
    _grown.layer = null;
    super.dispose();
  }
}

/// The menu drawn in place, for a gallery or a test: the field, the catcher over the whole box,
/// and the panel hung [gap] under the field's enclosure, as wide as it, or with [above] [gap]
/// over the field's top.
/// The box holds all three. The panel paints at [scale] about the edge it hangs by.
///
/// Children, in paint order: the field, the catcher, the panel.
class SelectMenuInPlaceLayout extends MultiChildRenderObjectWidget {
  const SelectMenuInPlaceLayout({
    super.key,
    required this.gap,
    required this.above,
    required this.scale,
    required super.children,
  }) : assert(children.length == 3);

  final double gap;
  final bool above;
  final double scale;

  @override
  RenderSelectMenuInPlace createRenderObject(BuildContext context) =>
      RenderSelectMenuInPlace(gap: gap, above: above, scale: scale);

  @override
  void updateRenderObject(BuildContext context, RenderSelectMenuInPlace renderObject) {
    renderObject
      ..gap = gap
      ..above = above
      ..scale = scale;
  }
}

class _Slot extends ContainerBoxParentData<RenderBox> {}

class RenderSelectMenuInPlace extends RenderBox
    with ContainerRenderObjectMixin<RenderBox, _Slot>, RenderBoxContainerDefaultsMixin<RenderBox, _Slot> {
  RenderSelectMenuInPlace({required this._gap, required this._above, required this._scale});

  double _gap;
  set gap(double value) {
    if (value == _gap) return;
    _gap = value;
    markNeedsLayout();
  }

  bool _above;
  set above(bool value) {
    if (value == _above) return;
    _above = value;
    markNeedsLayout();
  }

  double _scale;
  set scale(double value) {
    if (value == _scale) return;
    _scale = value;
    markNeedsPaint();
  }

  final LayerHandle<TransformLayer> _grown = LayerHandle<TransformLayer>();

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _Slot) child.parentData = _Slot();
  }

  RenderBox get _field => firstChild!;
  RenderBox get _catcher => childAfter(_field)!;
  RenderBox get _panel => lastChild!;

  @override
  void performLayout() {
    final RenderBox field = _field, catcher = _catcher, panel = _panel;
    field.layout(BoxConstraints(maxWidth: constraints.maxWidth), parentUsesSize: true);
    final RenderLeaderLayer? leader = firstLeaderIn(field);
    final Size? box = leader == null ? null : _sizeOf(leader);
    // Read from the field just laid out, through offsets and the link alone.
    final Rect enclosure = leader != null && box != null
        ? _offsetWithin(leader, field) & box
        : Offset.zero & field.size;
    panel.layout(BoxConstraints.tightFor(width: enclosure.width), parentUsesSize: true);
    final double tall = panel.size.height;

    // Over the field, the panel hangs above its top, the label row's, so the label stays in
    // view: the field moves down to make room, so the box holds both.
    final double fieldTop = _above ? tall + _gap : 0;
    final double panelTop = _above ? 0 : enclosure.bottom + _gap;
    size = constraints.constrain(
      Size(field.size.width, math.max(fieldTop + field.size.height, panelTop + tall)),
    );
    (field.parentData! as _Slot).offset = Offset(0, fieldTop);
    (panel.parentData! as _Slot).offset = Offset(enclosure.left, panelTop);
    catcher.layout(BoxConstraints.tight(size));
    (catcher.parentData! as _Slot).offset = Offset.zero;
  }

  Offset _at(RenderBox child) => (child.parentData! as _Slot).offset;

  Matrix4 get _toPanel {
    final Offset at = _at(_panel);
    return Matrix4.translationValues(at.dx, at.dy, 0)
      ..multiply(_growFrom(_panel.size, above: _above, scale: _scale));
  }

  @override
  void applyPaintTransform(RenderBox child, Matrix4 transform) {
    if (identical(child, _panel)) {
      transform.multiply(_toPanel);
    } else {
      super.applyPaintTransform(child, transform);
    }
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    final RenderBox panel = _panel;
    if (_scale > 0 &&
        result.addWithPaintTransform(
          transform: _toPanel,
          position: position,
          hitTest: (BoxHitTestResult result, Offset position) => panel.hitTest(result, position: position),
        )) {
      return true;
    }
    for (final RenderBox child in <RenderBox>[_catcher, _field]) {
      final Offset at = _at(child);
      final bool hit = result.addWithPaintOffset(
        offset: at,
        position: position,
        hitTest: (BoxHitTestResult result, Offset position) => child.hitTest(result, position: position),
      );
      if (hit) return true;
    }
    return false;
  }

  @override
  void paint(PaintingContext context, Offset offset) {
    context.paintChild(_field, offset + _at(_field));
    context.paintChild(_catcher, offset + _at(_catcher));
    final RenderBox panel = _panel;
    if (_scale == 1) {
      _grown.layer = null;
      context.paintChild(panel, offset + _at(panel));
      return;
    }
    _grown.layer = context.pushTransform(
      needsCompositing,
      offset + _at(panel),
      _growFrom(panel.size, above: _above, scale: _scale),
      (PaintingContext context, Offset offset) => context.paintChild(panel, offset),
      oldLayer: _grown.layer,
    );
  }

  @override
  void dispose() {
    _grown.layer = null;
    super.dispose();
  }
}
