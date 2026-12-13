// The open menu's pieces: the panel, its rows and dividers, the motion they share, and the box
// that lays the contextual kind out in place (action-menu.md, Anatomy 2 to 5).
import 'dart:math' as math;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../divider/divider.dart';
import '../focus_and_keyboard/row_focus.dart';
import '../glass/glass.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'action_menu.dart';
import 'placement.dart';

/// The overflow and labelled panels' border (action-menu.md, Variants).
const double _borderWidth = 1;

/// Label and meta share a row at 3 : 2 (action-menu.md, Sizes / Dimensions: Row).
const int _labelFlex = 3;
const int _metaFlex = 2;

/// In glass, the share of `surfaces.surface` laid over what is behind the panel (action-menu.md,
/// Glass: `panel`). The pane keeps the theme's `paneFrost` where that is more.
const double _glassFrost = 0.8;

/// The panel: a fixed width, `surfaces.surface`, `radius.lg` with its content clipped to it, and
/// one column of rows (action-menu.md, Anatomy 2). The overflow and labelled kinds have a
/// hairline and shadow level 3; the contextual kind has no border and level 2. In glass, over a
/// page, it is a pane of glass instead, with neither hairline nor shadow of its own.
class ActionMenuPanel extends StatelessWidget {
  const ActionMenuPanel({super.key, required this.width, required this.contextual, required this.children});

  final double width;
  final bool contextual;
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final BorderRadius corners = BorderRadius.circular(aura.radii.lg);
    final bool highContrast = MediaQuery.maybeHighContrastOf(context) ?? false;
    final Color? edge = contextual
        ? null
        : highContrast
        ? colors.hairlines.lineControl
        : colors.hairlines.line;

    // A fresh text style: nothing from where the menu is used (a line limit, an ellipsis)
    // reaches the rows.
    final Widget rows = DefaultTextStyle(
      style: aura.typography.label(color: colors.ink.primary),
      // Only a panel taller than its overlay scrolls; one that fits takes no drag, so a row's
      // press shows on the frame it lands.
      child: SingleChildScrollView(
        primary: false,
        physics: const ClampingScrollPhysics(),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: children,
        ),
      ),
    );

    // Glass only where a page is declared behind the panel and transparency is on; every other
    // answer draws the panel as below (action-menu.md, Glass: Stands in). The contextual kind
    // stands on a ground it has dimmed and blurred itself, and is never glass.
    if (!contextual && AuraGlass.of(context) == AuraGlassForm.full) {
      return SizedBox(
        width: width,
        child: AuraPart.around(
          id: 'panel',
          // The pane's own rim and shadow stand for the hairline and the shadow, which are not
          // drawn. The pane is its own part, so it is built whether the panel draws or not.
          builder: (BuildContext context, bool drawn, Widget child) => AuraGlassPane(
            radius: aura.radii.lg,
            tint: colors.surfaces.surface,
            surface: colors.surfaces.paper,
            frost: _glassFrost,
            child: ClipRRect(
              borderRadius: corners,
              clipBehavior: drawn ? Clip.antiAlias : Clip.none,
              child: child,
            ),
          ),
          child: rows,
        ),
      );
    }

    return SizedBox(
      width: width,
      child: AuraPart.around(
        id: 'panel',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(
                  color: colors.surfaces.surface,
                  borderRadius: corners,
                  boxShadow: contextual ? aura.shadows.level2 : aura.shadows.level3,
                )
              : const BoxDecoration(),
          child: ClipRRect(
            borderRadius: corners,
            clipBehavior: drawn ? Clip.antiAlias : Clip.none,
            // The hairline goes over the rows, so a row's focus ring never covers it.
            child: DecoratedBox(
              position: DecorationPosition.foreground,
              decoration: drawn && edge != null
                  ? BoxDecoration(
                      border: Border.all(color: edge, width: _borderWidth),
                      borderRadius: corners,
                    )
                  : const BoxDecoration(),
              child: child,
            ),
          ),
        ),
        child: rows,
      ),
    );
  }
}

/// The hairline between two rows: inset `s6` on each side, no margin (action-menu.md, Anatomy 4).
class ActionMenuDivider extends StatelessWidget {
  const ActionMenuDivider({super.key});

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.symmetric(horizontal: context.aura.spacing.s6),
    child: const AuraPart(id: 'divider', child: AuraDivider(y: 0)),
  );
}

/// One action: the full width of the panel and at least `rowH` tall, with an optional glyph
/// slot, the label, optional meta and an optional external-link indicator (action-menu.md,
/// Anatomy 3; States).
class ActionMenuRow extends StatelessWidget {
  const ActionMenuRow({
    super.key,
    required this.entry,
    required this.reserveGlyph,
    required this.focusNode,
    required this.onTap,
  });

  final AuraActionMenuEntry<Object?> entry;

  /// Some row of the menu has an icon: every row keeps the slot, so labels line up.
  final bool reserveGlyph;
  final FocusNode focusNode;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final bool enabled = entry.enabled;
    final Color quiet = colors.ink.quaternary;
    final Color labelInk = enabled ? colors.ink.primary : quiet;
    final Color secondInk = enabled ? colors.ink.secondary : quiet;
    final double glyph = spacing.listRowIcon;
    final AuraIconName? icon = entry.icon;
    final String? meta = entry.meta;
    // Large text stacks the meta under the label, as list rows do, so neither is squeezed
    // (typography.md, Text scaling: `rowStackTextScale`, measured on the `body` role).
    final double bodySize = aura.typography.body.fontSize!;
    final bool stacked =
        meta != null &&
        MediaQuery.textScalerOf(context).scale(bodySize) / bodySize >= spacing.rowStackTextScale;

    final Widget label = AuraPart(
      id: 'label',
      child: Text(entry.label, style: aura.typography.label(color: labelInk)),
    );
    final Widget? detail = meta == null
        ? null
        : AuraPart(
            id: 'meta',
            child: Text(
              meta,
              style: aura.typography.kicker(color: secondInk),
              textAlign: stacked ? TextAlign.start : TextAlign.end,
              maxLines: 1,
              softWrap: false,
              overflow: TextOverflow.ellipsis,
            ),
          );

    final Widget content = Row(
      children: <Widget>[
        if (reserveGlyph) ...<Widget>[
          AuraPart(
            id: 'glyph-slot',
            child: SizedBox.square(
              dimension: glyph,
              child: icon == null ? null : AuraIcon(name: icon, size: glyph, color: secondInk),
            ),
          ),
          SizedBox(width: spacing.s3),
        ],
        if (stacked)
          Expanded(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                label,
                SizedBox(height: spacing.listRowLineGap),
                detail!,
              ],
            ),
          )
        else ...<Widget>[
          Expanded(flex: detail == null ? 1 : _labelFlex, child: label),
          if (detail != null) ...<Widget>[
            SizedBox(width: spacing.s2),
            Expanded(flex: _metaFlex, child: detail),
          ],
        ],
        if (entry.external) ...<Widget>[
          SizedBox(width: spacing.s2),
          AuraPart(
            id: 'external-link-indicator',
            child: AuraIcon(name: AuraIconName.externalLink, size: glyph, color: quiet),
          ),
        ],
      ],
    );

    final Widget padded = ConstrainedBox(
      constraints: BoxConstraints(minHeight: spacing.rowH),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(
          horizontal: spacing.s6,
          vertical: spacing.actionMenuRowInset,
        ),
        child: Align(alignment: AlignmentDirectional.centerStart, heightFactor: 1, child: content),
      ),
    );

    return AuraPressable(
      focusNode: focusNode,
      onTap: enabled ? onTap : null,
      disabled: !enabled,
      treatment: AuraPressTreatment.tint,
      contentColor: labelInk,
      // The row is the full panel width and at least `rowH` (48 or more) tall.
      enforceMinTapTarget: false,
      semanticLabel: entry.semanticLabel ?? entry.label,
      // The row stands full width in the panel, so its box is `s6 - s2` in from each side. The
      // panel clips its rows and the first and last touch its edge, so the box is `s1` in at the
      // top and bottom too and the ring stays inside the row.
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraPart.around(
        id: 'row',
        child: AuraRowFocus(
          visible: focusVisible,
          box: EdgeInsetsDirectional.symmetric(horizontal: spacing.s6 - spacing.s2, vertical: spacing.s1),
          child: child,
        ),
      ),
      // The row's node carries the name and, as its value, the meta; the visible text is not
      // read a second time.
      child: Semantics(
        value: meta,
        child: ExcludeSemantics(child: padded),
      ),
    );
  }
}

/// Plays the menu's motion on [child]: opacity, and optionally the scale about [origin] and the
/// rise (action-menu.md, Motion).
class ActionMenuMotion extends StatelessWidget {
  const ActionMenuMotion({
    super.key,
    required this.progress,
    required this.exiting,
    required this.above,
    required this.origin,
    this.scales = true,
    this.rises = true,
    required this.child,
  });

  /// 0 closed, 1 open.
  final Animation<double> progress;
  final bool exiting;

  /// The panel opens above its anchor: it rises from below and leaves downward.
  final bool above;
  final AlignmentGeometry origin;
  final bool scales;
  final bool rises;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final AuraMotion motion = context.aura.motion;
    return AnimatedBuilder(
      animation: progress,
      child: child,
      builder: (BuildContext context, Widget? child) {
        final ActionMenuFrame frame = ActionMenuFrame.at(
          progress.value,
          exiting: exiting,
          above: above,
          motion: motion,
        );
        Widget moved = child!;
        if (scales) moved = Transform.scale(scale: frame.scale, alignment: origin, child: moved);
        if (rises) moved = Transform.translate(offset: Offset(0, frame.dy), child: moved);
        return Opacity(opacity: frame.opacity, child: moved);
      },
    );
  }
}

/// The contextual kind laid out in place (the gallery's held menus): the child, the backdrop over
/// the whole box, the preview over the child inset [gap] at each side, and the panel [gap] below
/// it, its start on the preview's start (action-menu.md, Placement: Contextual).
///
/// Children, in paint order: the child, the backdrop, the preview, the panel.
class HeldContextualLayout extends MultiChildRenderObjectWidget {
  const HeldContextualLayout({
    super.key,
    required this.gap,
    required this.panelWidth,
    required super.children,
  }) : assert(children.length == 4);

  final double gap;
  final double panelWidth;

  @override
  RenderObject createRenderObject(BuildContext context) =>
      RenderHeldContextualLayout(gap, panelWidth, Directionality.of(context));

  @override
  void updateRenderObject(BuildContext context, RenderHeldContextualLayout renderObject) {
    renderObject
      ..gap = gap
      ..panelWidth = panelWidth
      ..direction = Directionality.of(context);
  }
}

class _Slot extends ContainerBoxParentData<RenderBox> {}

class RenderHeldContextualLayout extends RenderBox
    with ContainerRenderObjectMixin<RenderBox, _Slot>, RenderBoxContainerDefaultsMixin<RenderBox, _Slot> {
  RenderHeldContextualLayout(this._gap, this._panelWidth, this._direction);

  double _gap;
  set gap(double value) {
    if (value == _gap) return;
    _gap = value;
    markNeedsLayout();
  }

  double _panelWidth;
  set panelWidth(double value) {
    if (value == _panelWidth) return;
    _panelWidth = value;
    markNeedsLayout();
  }

  TextDirection _direction;
  set direction(TextDirection value) {
    if (value == _direction) return;
    _direction = value;
    markNeedsLayout();
  }

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _Slot) child.parentData = _Slot();
  }

  List<RenderBox> get _boxes => getChildrenAsList();

  /// The panel is `actionMenuWidth`, or the room less a gap at each side when that is narrower.
  double _width(BoxConstraints constraints) => constraints.hasBoundedWidth
      ? contextualMenuWidth(_panelWidth, constraints.maxWidth, _gap)
      : _panelWidth;

  /// The child at its natural size: as wide as the room allows, as tall as it wants.
  BoxConstraints _childConstraints(BoxConstraints constraints) =>
      BoxConstraints(maxWidth: constraints.maxWidth);

  Size _sizeFor(Size child, Size panel) =>
      Size(math.max(child.width, panel.width + 2 * _gap), child.height + _gap + panel.height);

  @override
  double computeMinIntrinsicWidth(double height) =>
      math.max(_boxes[0].getMinIntrinsicWidth(height), _panelWidth + 2 * _gap);

  @override
  double computeMaxIntrinsicWidth(double height) =>
      math.max(_boxes[0].getMaxIntrinsicWidth(height), _panelWidth + 2 * _gap);

  @override
  double computeMinIntrinsicHeight(double width) =>
      _boxes[0].getMinIntrinsicHeight(width) + _gap + _boxes[3].getMinIntrinsicHeight(_panelWidth);

  @override
  double computeMaxIntrinsicHeight(double width) =>
      _boxes[0].getMaxIntrinsicHeight(width) + _gap + _boxes[3].getMaxIntrinsicHeight(_panelWidth);

  @override
  Size computeDryLayout(BoxConstraints constraints) {
    final List<RenderBox> boxes = _boxes;
    final Size child = boxes[0].getDryLayout(_childConstraints(constraints));
    final Size panel = boxes[3].getDryLayout(BoxConstraints.tightFor(width: _width(constraints)));
    return constraints.constrain(_sizeFor(child, panel));
  }

  @override
  void performLayout() {
    final List<RenderBox> boxes = _boxes;
    final RenderBox child = boxes[0], backdrop = boxes[1], preview = boxes[2], panel = boxes[3];
    child.layout(_childConstraints(constraints), parentUsesSize: true);
    final double width = _width(constraints);
    panel.layout(BoxConstraints.tightFor(width: width), parentUsesSize: true);
    size = constraints.constrain(_sizeFor(child.size, panel.size));

    final bool rtl = _direction == TextDirection.rtl;
    final Offset childAt = Offset(rtl ? size.width - child.size.width : 0, 0);
    (child.parentData! as _Slot).offset = childAt;
    backdrop.layout(BoxConstraints.tight(size));
    (backdrop.parentData! as _Slot).offset = Offset.zero;
    final Rect lifted = Rect.fromLTWH(
      childAt.dx + _gap,
      0,
      math.max(0, child.size.width - 2 * _gap),
      child.size.height,
    );
    preview.layout(BoxConstraints.tight(lifted.size));
    (preview.parentData! as _Slot).offset = lifted.topLeft;
    final double start = rtl ? lifted.right - width : lifted.left;
    (panel.parentData! as _Slot).offset = Offset(
      start.clamp(_gap, math.max(_gap, size.width - _gap - width)),
      child.size.height + _gap,
    );
  }

  @override
  void paint(PaintingContext context, Offset offset) => defaultPaint(context, offset);

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);
}
