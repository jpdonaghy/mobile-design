import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../text_button/text_button.dart';

/// The action is shifted this far toward the logical start so its text edge meets the
/// container's gutter: `s3` (section-footer.md, Sizes / Dimensions: Optical offset).
double _opticalOffset(AuraThemeData aura) => aura.spacing.s3;

/// The low-key action row at the bottom of a section container (section-footer.md).
///
/// One text action in the brand colour, and optionally short quiet text at the end. The
/// container draws the divider and sets the insets; this widget draws neither. Null
/// [onPressed] makes the action unavailable.
class AuraSectionFooter extends StatelessWidget {
  const AuraSectionFooter({
    super.key,
    required this.label,
    required this.onPressed,
    this.leadingIcon,
    this.trailingMetadata,
  });

  /// The action copy, drawn as written.
  final String label;

  /// Null renders the action disabled.
  final VoidCallback? onPressed;

  /// An 18 px icon before the label.
  final AuraIconName? leadingIcon;

  /// Short quiet text at the logical end, such as a file format.
  final String? trailingMetadata;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    // Around, so the text button's own parts stay reachable inside it.
    final Widget action = AuraPart.around(
      id: 'action',
      child: AuraTextButton(label: label, leadingIcon: leadingIcon, onPressed: onPressed),
    );
    final String? meta = trailingMetadata;
    return _FooterRow(
      offset: _opticalOffset(aura),
      spacing: aura.spacing.s1,
      action: action,
      metadata: meta == null
          ? null
          : AuraPart(
              id: 'trailing-metadata',
              child: Text(
                meta,
                style: aura.typography.labelSmall(color: aura.colors.ink.secondary),
              ),
            ),
    );
  }
}

/// Action at the start, metadata at the end; when both do not fit on one line the metadata
/// drops below, end-aligned (section-footer.md, Sizes / Dimensions: Row, Overflow).
class _FooterRow extends SlottedMultiChildRenderObjectWidget<int, RenderBox> {
  const _FooterRow({required this.offset, required this.spacing, required this.action, this.metadata});

  final double offset;
  final double spacing;
  final Widget action;
  final Widget? metadata;

  @override
  Iterable<int> get slots => const <int>[0, 1];

  @override
  Widget? childForSlot(int slot) => slot == 0 ? action : metadata;

  @override
  SlottedContainerRenderObjectMixin<int, RenderBox> createRenderObject(BuildContext context) =>
      _RenderFooterRow(Directionality.of(context), offset, spacing);

  @override
  void updateRenderObject(BuildContext context, _RenderFooterRow renderObject) {
    renderObject
      ..textDirection = Directionality.of(context)
      ..offset = offset
      ..spacing = spacing;
  }
}

class _RenderFooterRow extends RenderBox
    with SlottedContainerRenderObjectMixin<int, RenderBox> {
  _RenderFooterRow(this._textDirection, this._offset, this._spacing);

  TextDirection _textDirection;
  set textDirection(TextDirection v) {
    if (v == _textDirection) return;
    _textDirection = v;
    markNeedsLayout();
  }

  double _offset;
  set offset(double v) {
    if (v == _offset) return;
    _offset = v;
    markNeedsLayout();
  }

  double _spacing;
  set spacing(double v) {
    if (v == _spacing) return;
    _spacing = v;
    markNeedsLayout();
  }

  RenderBox? get _action => childForSlot(0);
  RenderBox? get _meta => childForSlot(1);

  bool get _rtl => _textDirection == TextDirection.rtl;

  @override
  void setupParentData(RenderObject child) {
    if (child.parentData is! BoxParentData) child.parentData = BoxParentData();
  }

  // Lays out and positions the children for [constraints]; returns the row's size.
  Size _layout(BoxConstraints constraints, ChildLayouter layoutChild) {
    final RenderBox action = _action!;
    final RenderBox? meta = _meta;
    final double maxW = constraints.maxWidth;
    final Size a = layoutChild(action, BoxConstraints(maxWidth: maxW));
    Size m = Size.zero;
    if (meta != null) m = layoutChild(meta, BoxConstraints(maxWidth: maxW));

    // The action's box starts `offset` before the row's start edge.
    final bool fits = meta == null || a.width - _offset + m.width <= maxW;
    final double rowH;
    double ay = 0, my = 0;
    if (meta == null || fits) {
      rowH = meta == null ? a.height : (a.height > m.height ? a.height : m.height);
      ay = (rowH - a.height) / 2;
      my = (rowH - m.height) / 2;
    } else {
      rowH = a.height + _spacing + m.height;
      my = a.height + _spacing;
    }
    final double width = constraints.hasBoundedWidth ? maxW : (a.width - _offset + (fits ? m.width : 0));
    final double ax = _rtl ? width - a.width + _offset : -_offset;
    (action.parentData! as BoxParentData).offset = Offset(ax, ay);
    if (meta != null) {
      (meta.parentData! as BoxParentData).offset = Offset(_rtl ? 0 : width - m.width, my);
    }
    return constraints.constrain(Size(width, rowH));
  }

  @override
  Size computeDryLayout(BoxConstraints constraints) => _layout(constraints, ChildLayoutHelper.dryLayoutChild);

  @override
  void performLayout() {
    size = _layout(constraints, ChildLayoutHelper.layoutChild);
  }

  @override
  double? computeDryBaseline(BoxConstraints constraints, TextBaseline baseline) => null;

  @override
  double computeMinIntrinsicWidth(double height) => _action!.getMinIntrinsicWidth(height) - _offset;

  @override
  double computeMaxIntrinsicWidth(double height) =>
      _action!.getMaxIntrinsicWidth(height) - _offset + (_meta?.getMaxIntrinsicWidth(height) ?? 0);

  @override
  double computeMinIntrinsicHeight(double width) => _action!.getMinIntrinsicHeight(width);

  @override
  double computeMaxIntrinsicHeight(double width) =>
      _action!.getMaxIntrinsicHeight(width) + (_meta?.getMaxIntrinsicHeight(width) ?? 0);

  @override
  void paint(PaintingContext context, Offset offset) {
    for (final RenderBox? c in <RenderBox?>[_action, _meta]) {
      if (c != null) context.paintChild(c, offset + (c.parentData! as BoxParentData).offset);
    }
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) {
    for (final RenderBox? c in <RenderBox?>[_meta, _action]) {
      if (c == null) continue;
      final Offset o = (c.parentData! as BoxParentData).offset;
      final bool hit = result.addWithPaintOffset(
        offset: o,
        position: position,
        hitTest: (BoxHitTestResult r, Offset p) => c.hitTest(r, position: p),
      );
      if (hit) return true;
    }
    return false;
  }
}
