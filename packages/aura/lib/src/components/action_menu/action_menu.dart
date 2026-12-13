import 'dart:async';
import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter/scheduler.dart';
import 'package:flutter/semantics.dart' show CustomSemanticsAction;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../overlay_scope/overlay_scope.dart';
import '../part/part.dart';
import '../pinned_host/pinned_host.dart';
import '../pressable/pressable.dart';
import '../section_header_scope/section_header_scope.dart';
import '../text_button/text_button.dart';
import 'panel.dart';
import 'placement.dart';

/// The three ways a menu opens (action-menu.md, Variants).
enum _Kind { overflow, labeled, contextual }

/// The one menu open in the overlay: opening another closes it at once (action-menu.md, States).
_AuraActionMenuState<dynamic>? _openMenu;

/// One action in an [AuraActionMenu] (action-menu.md, API).
@immutable
class AuraActionMenuEntry<T> {
  const AuraActionMenuEntry({
    required this.id,
    required this.label,
    this.icon,
    this.meta,
    this.semanticLabel,
    this.external = false,
    this.enabled = true,
  }) : assert(label != '', 'label must not be empty');

  /// Returned through `onSelected`.
  final T id;

  /// The row's text, drawn as written; it wraps.
  final String label;

  /// An optional bare 18 px glyph at the row's start.
  final AuraIconName? icon;

  /// Short context at the row's end, in the `kicker` role, one line.
  final String? meta;

  /// Overrides the spoken name.
  final String? semanticLabel;

  /// Adds the external-link indicator. The caller still performs the route.
  final bool external;

  /// A disabled row draws its content in `ink.quaternary` and is inert.
  final bool enabled;
}

/// A small menu of two to four actions, opened by a three-dot button, a text label, or a long
/// press on an item (action-menu.md).
///
/// All three kinds share the rows, the motion, the focus and the ways of closing. The menu opens
/// in the root overlay; [onSelected] gets the chosen entry's id before the menu closes. Rows act
/// or route reversibly: there is no destructive tone.
class AuraActionMenu<T> extends StatefulWidget {
  /// A three-dot button. The panel lines up with the button's end edge.
  const AuraActionMenu.overflow({
    super.key,
    required this.items,
    required this.onSelected,
    this.semanticLabel = 'More actions',
    this.onOpened,
    this.inSectionHeader = false,
  }) : _kind = _Kind.overflow,
       triggerLabel = null,
       triggerEmphasis = AuraTextButtonEmphasis.brand,
       dismissSemanticLabel = null,
       child = null;

  /// Visible text with a small arrow, such as "Not you?". The panel lines up with its end edge.
  const AuraActionMenu.labeled({
    super.key,
    required this.items,
    required this.onSelected,
    this.semanticLabel = 'More actions',
    this.onOpened,
    required String this.triggerLabel,
    this.triggerEmphasis = AuraTextButtonEmphasis.brand,
  }) : _kind = _Kind.labeled,
       inSectionHeader = false,
       dismissSemanticLabel = null,
       child = null;

  /// A long press or right click on [child] lifts a preview of it above a blurred, dimmed
  /// backdrop, with the panel beside it. [child] keeps its own tap and must not contain global
  /// keys: the preview builds it a second time.
  const AuraActionMenu.contextual({
    super.key,
    required this.items,
    required this.onSelected,
    required this.semanticLabel,
    this.onOpened,
    required Widget this.child,
    required String this.dismissSemanticLabel,
  }) : _kind = _Kind.contextual,
       inSectionHeader = false,
       triggerLabel = null,
       triggerEmphasis = AuraTextButtonEmphasis.brand;

  final _Kind _kind;

  /// The rows, in order: two to four (labeled: one to four). Other counts fail an assertion when
  /// the menu builds; a list's length cannot be checked in a const constructor.
  final List<AuraActionMenuEntry<T>> items;

  /// Receives the selected entry's id before the menu closes.
  final ValueChanged<T> onSelected;

  /// Names the trigger and the open menu ("{semanticLabel} menu").
  final String semanticLabel;

  /// Called each time the menu opens.
  final VoidCallback? onOpened;

  /// Overflow: the compact 44 trigger, its glyph pinned to the row's baseline.
  final bool inSectionHeader;

  /// Labeled: the visible text.
  final String? triggerLabel;

  /// Labeled: the text and arrow colour.
  final AuraTextButtonEmphasis triggerEmphasis;

  /// Contextual: the item that opens the menu.
  final Widget? child;

  /// Contextual: the backdrop's spoken name.
  final String? dismissSemanticLabel;

  @override
  State<AuraActionMenu<T>> createState() => _AuraActionMenuState<T>();
}

class _AuraActionMenuState<T> extends State<AuraActionMenu<T>> with SingleTickerProviderStateMixin {
  // 0 closed, 1 open; forward is the entry, reverse the exit.
  late final AnimationController _motion = AnimationController(vsync: this)..addStatusListener(_onStatus);
  final OverlayPortalController _portal = OverlayPortalController(debugLabel: 'action menu');
  final FocusScopeNode _menuScope = FocusScopeNode(debugLabel: 'action menu');
  final FocusNode _triggerFocus = FocusNode(debugLabel: 'action menu trigger');
  final List<FocusNode> _rowFocus = <FocusNode>[];

  bool _open = false;
  bool _exiting = false;

  /// Laid out in place by an [AuraOverlayInPlace]; fixed when the menu first builds.
  bool? _held;
  FocusNode? _returnFocus;
  ScrollPosition? _scroll;
  Size? _viewSize;

  bool get _contextual => widget._kind == _Kind.contextual;
  bool get _inPlace => _held ?? false;
  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void initState() {
    super.initState();
    _checkCount();
    _syncRowFocus();
  }

  void _checkCount() {
    final int fewest = widget._kind == _Kind.labeled ? 1 : 2;
    assert(
      widget.items.length >= fewest && widget.items.length <= 4,
      'a ${widget._kind.name} action menu holds $fewest to 4 items, not ${widget.items.length}',
    );
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_held == null) {
      final AuraOverlayInPlace? hold = AuraOverlayInPlace.maybeOf(context);
      _held = hold != null;
      if (hold?.open ?? false) {
        _open = true;
        _motion.value = 1;
      }
    }
    // Scrolling the anchor's list closes the menu.
    final ScrollPosition? scroll = Scrollable.maybeOf(context)?.position;
    if (scroll != _scroll) {
      _scroll?.removeListener(_onScroll);
      _scroll = scroll?..addListener(_onScroll);
    }
    // A resize or a rotation closes it; a keyboard coming up only moves it.
    final Size view = MediaQuery.sizeOf(context);
    if (_viewSize != null && view != _viewSize) _closeAfterFrame();
    _viewSize = view;
  }

  @override
  void didUpdateWidget(AuraActionMenu<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    _checkCount();
    _syncRowFocus();
  }

  @override
  void dispose() {
    if (identical(_openMenu, this)) _openMenu = null;
    _scroll?.removeListener(_onScroll);
    _motion.dispose();
    _menuScope.dispose();
    _triggerFocus.dispose();
    for (final FocusNode node in _rowFocus) {
      node.dispose();
    }
    super.dispose();
  }

  void _syncRowFocus() {
    while (_rowFocus.length < widget.items.length) {
      _rowFocus.add(FocusNode(debugLabel: 'action menu row'));
    }
    if (_rowFocus.length > widget.items.length) {
      final List<FocusNode> gone = _rowFocus.sublist(widget.items.length);
      _rowFocus.removeRange(widget.items.length, _rowFocus.length);
      // Their rows leave the tree in this build; the nodes go after it.
      SchedulerBinding.instance.addPostFrameCallback((_) {
        for (final FocusNode node in gone) {
          node.dispose();
        }
      });
    }
  }

  void _toggle() => _open ? _close() : _show();

  void _show() {
    if (_open || !mounted) return;
    if (!_inPlace) {
      final _AuraActionMenuState<dynamic>? other = _openMenu;
      if (other != null && !identical(other, this)) other._close(animate: false);
      _openMenu = this;
    }
    _returnFocus = FocusManager.instance.primaryFocus;
    setState(() {
      _open = true;
      _exiting = false;
    });
    if (!_inPlace) _portal.show();
    final AuraMotion motion = context.aura.motion;
    _motion
      ..duration = motion.durBase
      ..reverseDuration = motion.durFast;
    if (_reduceMotion) {
      _motion.value = 1;
    } else {
      _motion.forward();
    }
    if (_contextual) unawaited(HapticFeedback.selectionClick());
    _focusFirstRow();
    widget.onOpened?.call();
  }

  void _close({bool animate = true}) {
    if (!_open || !mounted) return;
    if (identical(_openMenu, this)) _openMenu = null;
    final bool focusInside = _menuScope.hasFocus || _rowFocus.any((FocusNode n) => n.hasFocus);
    setState(() {
      _open = false;
      _exiting = true;
    });
    if (focusInside) {
      final FocusNode? back = _returnFocus;
      if (!_contextual) {
        _triggerFocus.requestFocus();
      } else if (back != null && back.context != null && back.canRequestFocus) {
        back.requestFocus();
      } else {
        _menuScope.unfocus();
      }
    }
    _returnFocus = null;
    final AuraMotion motion = context.aura.motion;
    _motion
      ..duration = motion.durBase
      ..reverseDuration = motion.durFast;
    if (animate && !_reduceMotion) {
      _motion.reverse();
    } else {
      _motion.value = 0;
    }
  }

  // A scroll or a resize can land mid-frame; the close waits for the frame to end.
  void _closeAfterFrame() {
    if (!_open || _inPlace) return;
    SchedulerBinding.instance.addPostFrameCallback((_) => _close(animate: false));
  }

  void _onScroll() => _closeAfterFrame();

  void _onStatus(AnimationStatus status) {
    if (status == AnimationStatus.dismissed && !_open && _portal.isShowing) _portal.hide();
  }

  // Focus moves into the menu once its rows are in the tree.
  void _focusFirstRow() {
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (!mounted || !_open) return;
      for (int i = 0; i < widget.items.length; i++) {
        if (widget.items[i].enabled) {
          _rowFocus[i].requestFocus();
          return;
        }
      }
    });
  }

  void _select(int index) {
    final AuraActionMenuEntry<T> entry = widget.items[index];
    if (!entry.enabled || !_open) return;
    widget.onSelected(entry.id);
    _close();
  }

  @override
  Widget build(BuildContext context) {
    final Widget trigger = switch (widget._kind) {
      _Kind.overflow => _OverflowTrigger(
        open: _open,
        focusNode: _triggerFocus,
        onTap: _toggle,
        semanticLabel: widget.semanticLabel,
        compact: widget.inSectionHeader,
      ),
      _Kind.labeled => _LabeledTrigger(
        open: _open,
        focusNode: _triggerFocus,
        onTap: _toggle,
        label: widget.triggerLabel!,
        semanticLabel: widget.semanticLabel,
        emphasis: widget.triggerEmphasis,
      ),
      _Kind.contextual => _ContextualTrigger(
        actions: <CustomSemanticsAction, VoidCallback>{
          for (final AuraActionMenuEntry<T> entry in widget.items)
            if (entry.enabled)
              CustomSemanticsAction(label: entry.semanticLabel ?? entry.label): () =>
                  widget.onSelected(entry.id),
        },
        onOpen: _show,
        child: widget.child!,
      ),
    };
    if (_inPlace) return _buildInPlace(context, trigger);
    return OverlayPortal.overlayChildLayoutBuilder(
      controller: _portal,
      // The overlay scope decides: the root, over the app's shell, unless a host keeps it local.
      overlayLocation: AuraOverlayScope.rootOverlay(context)
          ? OverlayChildLocation.rootOverlay
          : OverlayChildLocation.nearestOverlay,
      overlayChildBuilder: _buildOverlay,
      child: trigger,
    );
  }

  /// The open menu in the overlay, placed against the trigger (or the preview) and the overlay's
  /// own box (action-menu.md, Placement).
  Widget _buildOverlay(BuildContext context, OverlayChildLayoutInfo info) {
    final AuraSpacing spacing = context.aura.spacing;
    final TextDirection direction = Directionality.of(context);
    final Rect anchor = MatrixUtils.transformRect(info.childPaintTransform, Offset.zero & info.childSize);
    final Size overlay = info.overlaySize;

    if (!_contextual) {
      final bool above = actionMenuOpensAbove(anchor, overlay);
      return BlockSemantics(
        child: Stack(
          children: <Widget>[
            // Non-modal: a touch outside closes the menu and still reaches what it lands on. A
            // touch on the trigger is the trigger's.
            Positioned.fill(
              child: Listener(
                behavior: HitTestBehavior.translucent,
                onPointerDown: (PointerDownEvent event) {
                  if (!anchor.contains(event.localPosition)) _close();
                },
              ),
            ),
            Positioned.fill(
              child: CustomSingleChildLayout(
                delegate: _PanelLayout(
                  anchor: anchor,
                  width: spacing.actionMenuWidth,
                  direction: direction,
                  alignEnd: true,
                  gap: spacing.s1,
                  margin: spacing.s1,
                ),
                child: _menu(
                  context,
                  width: spacing.actionMenuWidth,
                  live: true,
                  above: above,
                  origin: above ? AlignmentDirectional.bottomEnd : AlignmentDirectional.topEnd,
                ),
              ),
            ),
          ],
        ),
      );
    }

    final double gap = spacing.s2;
    final Rect lifted = Rect.fromLTRB(
      anchor.left + gap,
      anchor.top,
      math.max(anchor.left + gap, anchor.right - gap),
      anchor.bottom,
    );
    final bool above = actionMenuOpensAbove(lifted, overlay);
    final double width = contextualMenuWidth(spacing.actionMenuWidth, overlay.width, gap);
    return BlockSemantics(
      child: Stack(
        children: <Widget>[
          Positioned.fill(child: _backdrop(context, above: above)),
          Positioned.fromRect(
            rect: lifted,
            child: _preview(context, above: above),
          ),
          Positioned.fill(
            child: CustomSingleChildLayout(
              delegate: _PanelLayout(
                anchor: lifted,
                width: width,
                direction: direction,
                alignEnd: false,
                gap: gap,
                margin: gap,
              ),
              child: _menu(
                context,
                width: width,
                live: true,
                above: above,
                origin: above ? AlignmentDirectional.bottomStart : AlignmentDirectional.topStart,
              ),
            ),
          ),
        ],
      ),
    );
  }

  /// The menu laid out in its own box, for the gallery: the panel below the trigger, its end on
  /// the trigger's end; the contextual kind with its backdrop and preview.
  Widget _buildInPlace(BuildContext context, Widget trigger) {
    final AuraSpacing spacing = context.aura.spacing;
    if (_contextual) {
      return HeldContextualLayout(
        gap: spacing.s2,
        panelWidth: spacing.actionMenuWidth,
        children: <Widget>[
          trigger,
          IgnorePointer(ignoring: !_open, child: _backdrop(context, above: false)),
          _preview(context, above: false),
          _menu(
            context,
            width: spacing.actionMenuWidth,
            live: false,
            above: false,
            origin: AlignmentDirectional.topStart,
          ),
        ],
      );
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.end,
      children: <Widget>[
        trigger,
        SizedBox(height: spacing.s1),
        _menu(
          context,
          width: spacing.actionMenuWidth,
          live: false,
          above: false,
          origin: AlignmentDirectional.topEnd,
        ),
      ],
    );
  }

  /// The panel with its rows, focus scope, semantics and motion. [live]: a named route in the
  /// overlay; in place it is only a named group.
  Widget _menu(
    BuildContext context, {
    required double width,
    required bool live,
    required bool above,
    required AlignmentGeometry origin,
  }) {
    final List<AuraActionMenuEntry<T>> items = widget.items;
    final bool reserveGlyph = items.any((AuraActionMenuEntry<T> e) => e.icon != null);
    final int firstEnabled = items.indexWhere((AuraActionMenuEntry<T> e) => e.enabled);
    Widget panel = ActionMenuPanel(
      width: width,
      contextual: _contextual,
      children: <Widget>[
        for (int i = 0; i < items.length; i++) ...<Widget>[
          if (i > 0) const ActionMenuDivider(),
          // A state the gallery holds shows on the first row that answers, never on every row.
          AuraShownState.only(
            context,
            shown: i == firstEnabled,
            child: ActionMenuRow(
              entry: items[i],
              reserveGlyph: reserveGlyph,
              focusNode: _rowFocus[i],
              onTap: () => _select(i),
            ),
          ),
        ],
      ],
    );
    panel = FocusScope(node: _menuScope, child: AuraEscapeDismiss(onDismiss: _close, child: panel));
    panel = Semantics(
      container: true,
      explicitChildNodes: true,
      scopesRoute: live ? true : null,
      namesRoute: live ? true : null,
      label: '${widget.semanticLabel} menu',
      onDismiss: _close,
      child: panel,
    );
    panel = ActionMenuMotion(
      progress: _motion,
      exiting: _exiting,
      above: above,
      origin: origin,
      child: panel,
    );
    // Leaving or closed: nothing in it can be reached.
    final bool off = !_open;
    return IgnorePointer(
      ignoring: off,
      child: ExcludeFocus(
        excluding: off,
        child: ExcludeSemantics(excluding: off, child: panel),
      ),
    );
  }

  /// The contextual backdrop: `surfaces.scrim` at `contextMenuBarrierOpacity` over a blur of
  /// `contextMenuBackdropBlur`; under high contrast no blur and the page dim. A tap or a vertical
  /// drag on it closes the menu.
  Widget _backdrop(BuildContext context, {required bool above}) {
    final aura = context.aura;
    final bool plain = MediaQuery.maybeHighContrastOf(context) ?? false;
    final double blur = plain ? 0 : aura.overlay.contextMenuBackdropBlur;
    final Color base = aura.colors.surfaces.scrim;
    final Color scrim = plain
        ? aura.pageDim()
        : base.withValues(alpha: base.a * aura.overlay.contextMenuBarrierOpacity);
    return AuraPart(
      id: 'backdrop',
      child: Semantics(
        container: true,
        label: widget.dismissSemanticLabel,
        onTap: _close,
        onDismiss: _close,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          excludeFromSemantics: true,
          onTap: _close,
          onVerticalDragStart: (_) => _close(),
          child: AnimatedBuilder(
            animation: _motion,
            builder: (BuildContext context, Widget? _) {
              final double shown = ActionMenuFrame.at(
                _motion.value,
                exiting: _exiting,
                above: above,
                motion: aura.motion,
              ).opacity;
              final Widget fill = ColoredBox(color: scrim.withValues(alpha: scrim.a * shown));
              // Clipped, so the blur stays inside the backdrop's own box.
              return ClipRect(
                child: blur == 0 || shown == 0
                    ? fill
                    : BackdropFilter(
                        filter: ImageFilter.blur(sigmaX: blur * shown, sigmaY: blur * shown),
                        child: fill,
                      ),
              );
            },
          ),
        ),
      ),
    );
  }

  /// The lifted copy of the child: inert, clipped to `radius.lg` on `surfaces.surface` with shadow
  /// level 1. It fades and rises with the panel.
  Widget _preview(BuildContext context, {required bool above}) {
    final aura = context.aura;
    final BorderRadius corners = BorderRadius.circular(aura.radii.lg);
    return ActionMenuMotion(
      progress: _motion,
      exiting: _exiting,
      above: above,
      origin: AlignmentDirectional.topStart,
      scales: false,
      child: AuraPart(
        id: 'preview',
        child: IgnorePointer(
          child: ExcludeFocus(
            child: ExcludeSemantics(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: aura.colors.surfaces.surface,
                  borderRadius: corners,
                  boxShadow: aura.shadows.level1,
                ),
                child: ClipRRect(borderRadius: corners, child: widget.child),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Places the panel inside the overlay with [placeActionMenu]; a panel taller than the overlay
/// less its margins scrolls.
class _PanelLayout extends SingleChildLayoutDelegate {
  _PanelLayout({
    required this.anchor,
    required this.width,
    required this.direction,
    required this.alignEnd,
    required this.gap,
    required this.margin,
  });

  final Rect anchor;
  final double width;
  final TextDirection direction;
  final bool alignEnd;
  final double gap;
  final double margin;

  @override
  BoxConstraints getConstraintsForChild(BoxConstraints constraints) => BoxConstraints(
    minWidth: width,
    maxWidth: width,
    maxHeight: math.max(0, constraints.maxHeight - 2 * margin),
  );

  @override
  Offset getPositionForChild(Size size, Size childSize) => placeActionMenu(
    anchor: anchor,
    panel: childSize,
    overlay: size,
    direction: direction,
    alignEnd: alignEnd,
    gap: gap,
    margin: margin,
  ).topLeft;

  @override
  bool shouldRelayout(_PanelLayout old) =>
      old.anchor != anchor ||
      old.width != width ||
      old.direction != direction ||
      old.alignEnd != alignEnd ||
      old.gap != gap ||
      old.margin != margin;
}

/// The three-dot button: the `more` glyph at `s5` in `ink.primary`, padded `s1`, in a 48 tap
/// area (action-menu.md, Triggers). In a section header the area is 44 and the glyph is pinned
/// to the bottom, to sit on a row's baseline; among a header's own actions, which centre on the
/// label's row, it centres instead (section-header-scope.md, Contract 5).
class _OverflowTrigger extends StatelessWidget {
  const _OverflowTrigger({
    required this.open,
    required this.focusNode,
    required this.onTap,
    required this.semanticLabel,
    required this.compact,
  });

  final bool open;
  final FocusNode focusNode;
  final VoidCallback onTap;
  final String semanticLabel;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    final double pad = aura.spacing.s1;
    final Color ink = aura.colors.ink.primary;
    // Pinned to the baseline only when compact and not among centred actions: a header's own, or
    // actions standing alone on a pinned row.
    final bool pinned =
        compact &&
        !AuraSectionHeaderCenteredActionsScope.of(context) &&
        !AuraStandaloneActionsScope.of(context);
    return AuraPart.around(
      id: 'trigger',
      child: AuraPressable(
        focusNode: focusNode,
        onTap: onTap,
        treatment: AuraPressTreatment.tint,
        borderRadius: corners,
        contentColor: ink,
        semanticLabel: semanticLabel,
        tapTarget: compact ? AuraTapTarget.minimum : AuraTapTarget.standard,
        minTapTargetAlignment: pinned ? Alignment.bottomCenter : Alignment.center,
        child: Semantics(
          expanded: open,
          child: Padding(
            padding: EdgeInsetsDirectional.fromSTEB(pad, pad, pad, pinned ? 0 : pad),
            child: AuraPart(
              id: 'trigger-icon',
              child: AuraIcon(name: AuraIconName.more, size: aura.spacing.s5, color: ink),
            ),
          ),
        ),
      ),
    );
  }
}

/// The labelled trigger: one line of `label` text and a `chevronDown` at `s4`, in the colour
/// of its emphasis, padded `s2` by `s1`, in at least a 48 tap area (action-menu.md, Triggers).
class _LabeledTrigger extends StatelessWidget {
  const _LabeledTrigger({
    required this.open,
    required this.focusNode,
    required this.onTap,
    required this.label,
    required this.semanticLabel,
    required this.emphasis,
  });

  final bool open;
  final FocusNode focusNode;
  final VoidCallback onTap;
  final String label;
  final String semanticLabel;
  final AuraTextButtonEmphasis emphasis;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    final Color ink = switch (emphasis) {
      AuraTextButtonEmphasis.brand => colors.wayfinding.link,
      AuraTextButtonEmphasis.ink => colors.ink.primary,
      AuraTextButtonEmphasis.muted => colors.ink.secondary,
      AuraTextButtonEmphasis.destructive => colors.negative.color,
    };
    return AuraPart.around(
      id: 'trigger',
      child: AuraPressable(
        focusNode: focusNode,
        onTap: onTap,
        treatment: AuraPressTreatment.tint,
        borderRadius: corners,
        contentColor: ink,
        semanticLabel: '$label, $semanticLabel',
        // The canonical ring, in the critical colour for a destructive trigger.
        focusBuilder: emphasis == AuraTextButtonEmphasis.destructive
            ? (BuildContext context, bool focusVisible, Widget child) =>
                  AuraFocusRing(visible: focusVisible, borderRadius: corners, destructive: true, child: child)
            : null,
        child: Semantics(
          expanded: open,
          // The trigger's node carries the name; the text is not read twice.
          child: ExcludeSemantics(
            child: Padding(
              padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.s2, vertical: spacing.s1),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  Flexible(
                    child: AuraPart(
                      id: 'trigger-label',
                      child: Text(
                        label,
                        style: aura.typography.label(color: ink),
                        maxLines: 1,
                        softWrap: false,
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                  SizedBox(width: spacing.s1),
                  AuraPart(
                    id: 'trigger-icon',
                    child: AuraIcon(name: AuraIconName.chevronDown, size: spacing.s4, color: ink),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The contextual child: a long press or a secondary click opens the menu, and its node offers
/// every enabled row as a custom action, so no long press is needed (action-menu.md,
/// Accessibility).
class _ContextualTrigger extends StatelessWidget {
  const _ContextualTrigger({required this.actions, required this.onOpen, required this.child});

  final Map<CustomSemanticsAction, VoidCallback> actions;
  final VoidCallback onOpen;
  final Widget child;

  @override
  Widget build(BuildContext context) => AuraPart(
    id: 'trigger',
    child: MergeSemantics(
      child: Semantics(
        customSemanticsActions: actions,
        child: GestureDetector(
          excludeFromSemantics: true,
          onLongPress: onOpen,
          onSecondaryTapUp: (_) => onOpen(),
          child: child,
        ),
      ),
    ),
  );
}
