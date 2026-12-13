// AuraSequenceRail: a row of cells for moving through ordered records, such as pay periods or
// weeks (specs/components/10-navigation/sequence-rail.md).
//
// Inline, it sits in the page and its strip scrolls freely. Pinned, it is the bar an AuraScreen
// lays over its page (pinned-host.md): it reports its open and folded heights, folds with the
// host's progress, steps its choice on a sideways drag or wheel, and keeps the chosen cell in the
// middle of the window as it folds.
library;

import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/gestures.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pinned_host/pinned_host.dart';
import '../pressable/pressable.dart';
import '../section_header/section_header.dart';
import '../section_header_scope/section_header_scope.dart';

part 'sequence_rail_cell.dart';
part 'sequence_rail_strip.dart';

/// The chosen cell's kicker and amount take `brand.ink` at this alpha (sequence-rail.md,
/// Variants: Chosen kicker, chosen amount). The only place the figure is used; it has no token.
const double _chosenQuietAlpha = 0.88;

/// The cell's border, the standard hairline (sequence-rail.md, Sizes / Dimensions: Cell border).
const double _cellBorder = 1;

/// The line under a folded rail while the page is under it (sequence-rail.md, Folded: Bottom
/// edge).
const double _underLine = 1;

/// The two forms of the rail (sequence-rail.md, Variants).
enum AuraSequenceRailVariant {
  /// A child of the page: it scrolls with the page and never folds.
  inline,

  /// Given to `AuraScreen(pinned:)`: it stays at the top, over the page, and folds as the page
  /// scrolls.
  pinned,
}

/// How the rail is spoken (sequence-rail.md, Accessibility).
enum AuraSequenceSemantics {
  /// A list named by the rail's label, each cell one button.
  perItem,

  /// One adjustable node: its value is the chosen cell's words, and increase and decrease step
  /// the choice.
  adjustable,
}

/// One record in an [AuraSequenceRail] (sequence-rail.md, API).
@immutable
class AuraSequenceItem<T> {
  const AuraSequenceItem({required this.id, required this.label, this.kicker, this.amount, this.semanticLabel});

  /// The caller's own value, compared with `==`. Choosing the cell hands it back.
  final T id;

  /// The record itself, such as a date range: the main line, drawn as written.
  final String label;

  /// The line over the label: where the record stands from today, such as "Current period".
  final String? kicker;

  /// The small line under the label: one figure with its unit, such as "64:00 hours".
  final String? amount;

  /// Replaces the kicker, the label and the amount aloud.
  final String? semanticLabel;
}

/// A row of cells for moving through ordered records, such as pay periods or weeks
/// (sequence-rail.md).
///
/// Full bleed: it owns its gutters, so the page adds no side padding. One cell is chosen, filled
/// with the action colour; the strip scrolls sideways and keeps the chosen cell in the middle.
/// Always controlled: [selectedId] names the chosen record, and a tap, Enter or Space on another
/// cell, or a step of a pinned rail, hands its id to [onSelected].
///
/// [AuraSequenceRailVariant.pinned] is given to `AuraScreen(pinned:)`, which needs `scrollable`:
/// it folds to one line per cell as the page scrolls.
///
/// Throws an [ArgumentError] for no items, duplicate ids, a blank label or `semanticLabel`, or a
/// [selectedId] that matches no item.
class AuraSequenceRail<T> extends StatefulWidget implements AuraTopInsetMarker {
  AuraSequenceRail({
    super.key,
    required List<AuraSequenceItem<T>> items,
    required this.selectedId,
    required this.onSelected,
    required this.semanticLabel,
    this.variant = AuraSequenceRailVariant.inline,
    this.actions,
    this.semanticsMode = AuraSequenceSemantics.perItem,
    this.positionLabelBuilder,
  }) : items = List<AuraSequenceItem<T>>.unmodifiable(items) {
    _validate();
  }

  /// The records, in order; a copy of the list given.
  final List<AuraSequenceItem<T>> items;

  /// The chosen record's id.
  final T selectedId;

  /// A cell was activated, or the rail was stepped. Never called for the chosen cell. The caller
  /// may decline: the old choice then stays.
  final ValueChanged<T> onSelected;

  /// The list's name aloud, such as "Pay periods".
  final String semanticLabel;

  final AuraSequenceRailVariant variant;

  /// A row under the strip, at the end edge, such as "All periods".
  final AuraSectionHeaderActions? actions;

  final AuraSequenceSemantics semanticsMode;

  /// A cell's place aloud, such as "3 of 4", from its index and the count. Null says none.
  final String Function(int index, int count)? positionLabelBuilder;

  /// Under a section header the strip's own top padding is the air below the header
  /// (sequence-rail.md, Layout & behaviour: In a section).
  @override
  double topInset(AuraThemeData aura) => variant == AuraSequenceRailVariant.inline ? aura.spacing.s3 : 0;

  void _validate() {
    if (items.isEmpty) throw ArgumentError.value(items, 'items', 'a sequence rail has at least one item');
    for (int i = 0; i < items.length; i++) {
      final AuraSequenceItem<T> item = items[i];
      if (item.label.trim().isEmpty) throw ArgumentError.value(item.label, 'items', 'a label must not be blank');
      final String? spoken = item.semanticLabel;
      if (spoken != null && spoken.trim().isEmpty) {
        throw ArgumentError.value(spoken, 'items', 'a semanticLabel must not be blank');
      }
      for (int j = 0; j < i; j++) {
        if (items[j].id == item.id) throw ArgumentError.value(item.id, 'items', 'item ids must be unique');
      }
    }
    if (semanticLabel.trim().isEmpty) {
      throw ArgumentError.value(semanticLabel, 'semanticLabel', 'must not be blank');
    }
    if (!items.any((AuraSequenceItem<T> item) => item.id == selectedId)) {
      throw ArgumentError.value(selectedId, 'selectedId', 'must match an item id');
    }
  }

  @override
  State<AuraSequenceRail<T>> createState() => _AuraSequenceRailState<T>();
}

/// The natural heights of one cell's lines, as laid out: what the open and folded heights are
/// made of. Null until measured.
class _LineHeights {
  double? kicker, label, amount;
}

class _AuraSequenceRailState<T> extends State<AuraSequenceRail<T>> implements AuraPinnedStepper {
  final _StripController _scroll = _StripController();
  final List<FocusNode> _nodes = <FocusNode>[];

  /// The cell holding keyboard focus, if any: the rail's one Tab stop while it has focus.
  int? _focused;

  /// The host this rail is pinned to, when it is.
  AuraPinnedHost? _host;

  final List<_LineHeights> _lines = <_LineHeights>[];
  double? _actionsHeight;

  /// The open and folded heights, once every line is measured.
  ({double open, double compact})? _extents;

  /// The cell the strip was last brought to, and what the strip was last laid out for: a change
  /// to the first glides, a change to the second jumps.
  int? _shownCentre;
  Object? _layoutKey;
  int _glides = 0;
  bool _glidePending = false;

  /// A sideways drag on a pinned strip, counted from where the finger landed.
  double _dragTravel = 0;

  /// The wheel's travel toward a step, when it last turned, and the way it last stepped.
  double _wheelTravel = 0;
  Duration? _wheelLast;
  int _wheelStepped = 0;

  bool get _pinned => widget.variant == AuraSequenceRailVariant.pinned;

  int get _chosen => widget.items.indexWhere((AuraSequenceItem<T> item) => item.id == widget.selectedId);

  /// The cell the strip keeps in the middle: the ringed one while a key moves the ring, else the
  /// chosen one.
  int get _centre => _focused ?? _chosen;

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void initState() {
    super.initState();
    _syncNodes();
  }

  @override
  void didUpdateWidget(AuraSequenceRail<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    _syncNodes();
    final int focused = _focused ?? -1;
    if (focused >= widget.items.length) _focused = null;
    if (oldWidget.selectedId != widget.selectedId) {
      // A folded rail stays folded (pinned-host.md, Host interface).
      _host?.selectionChanged();
      _announce();
    }
  }

  @override
  void dispose() {
    _host?.detachStepper(this);
    _scroll.dispose();
    for (final FocusNode node in _nodes) {
      node.dispose();
    }
    super.dispose();
  }

  /// One focus node and one record of line heights per cell. Nodes of cells that left are
  /// disposed after the frame that drops their widgets.
  void _syncNodes() {
    final int count = widget.items.length;
    while (_nodes.length < count) {
      _nodes.add(FocusNode(debugLabel: 'AuraSequenceRail ${_nodes.length}'));
    }
    if (_nodes.length > count) {
      final List<FocusNode> gone = _nodes.sublist(count);
      _nodes.removeRange(count, _nodes.length);
      SchedulerBinding.instance.addPostFrameCallback((_) {
        for (final FocusNode node in gone) {
          node.dispose();
        }
      });
    }
    while (_lines.length < count) {
      _lines.add(_LineHeights());
    }
    if (_lines.length > count) _lines.removeRange(count, _lines.length);
  }

  // The pinned host (pinned-host.md, Host interface).

  void _bind(BuildContext context) {
    final AuraPinnedHost? host = _pinned ? AuraPinnedScope.maybeOf(context) : null;
    if (identical(host, _host)) return;
    _host?.detachStepper(this);
    _host = host;
    if (host == null) return;
    host.attachStepper(this);
    final ({double open, double compact})? extents = _extents;
    if (extents != null) host.reportExtents(extents.open, extents.compact);
  }

  @override
  bool canStep(int direction) {
    final int to = _chosen + direction;
    return direction != 0 && to >= 0 && to < widget.items.length;
  }

  @override
  void step(int direction) {
    if (!canStep(direction)) return;
    unawaited(HapticFeedback.selectionClick());
    widget.onSelected(widget.items[_chosen + direction].id);
  }

  void _choose(int index) {
    if (index != _chosen) widget.onSelected(widget.items[index].id);
  }

  // Heights (sequence-rail.md, Sizes / Dimensions; Folded).

  void _onLine(int index, void Function(_LineHeights lines) record) {
    if (index >= _lines.length) return;
    record(_lines[index]);
    _measureExtents();
  }

  void _onActions(Size size) {
    _actionsHeight = size.height;
    _measureExtents();
  }

  /// The open and folded heights from the lines as laid out: every cell is as tall as the
  /// tallest, open with its kicker and amount lines and their gaps, folded with its label alone.
  /// Reported to the host, which pads the page by the open height and folds over the difference.
  void _measureExtents() {
    if (!mounted || !_pinned) return;
    final AuraSpacing s = context.aura.spacing;
    double open = 0, folded = 0;
    for (int i = 0; i < widget.items.length; i++) {
      final AuraSequenceItem<T> item = widget.items[i];
      final _LineHeights lines = _lines[i];
      final double? label = lines.label, kicker = lines.kicker, amount = lines.amount;
      if (label == null || (item.kicker != null && kicker == null) || (item.amount != null && amount == null)) return;
      final double frame = 2 * _cellBorder;
      double cell = frame + 2 * s.s3 + label;
      if (item.kicker != null) cell += kicker! + s.s1;
      if (item.amount != null) cell += s.s1 + amount!;
      open = math.max(open, cell);
      folded = math.max(folded, frame + 2 * s.s2 + label);
    }
    final double? actions = _actionsHeight;
    if (widget.actions != null && actions == null) return;
    final ({double open, double compact}) extents = (
      open: s.s3 + open + (widget.actions != null ? actions! : s.s3),
      compact: s.s2 + folded + s.s2,
    );
    if (extents == _extents) return;
    setState(() => _extents = extents);
    _host?.reportExtents(extents.open, extents.compact);
  }

  // Keeping the chosen cell in view (sequence-rail.md, Layout & behaviour: In view).

  /// The strip glides to a new centre cell, or jumps under reduced motion. Until the glide starts,
  /// after this frame is laid out, a pinned strip stops holding the old one.
  void _centreMoved() {
    if (_reduceMotion) {
      _scroll.pending = true;
      return;
    }
    _scroll.gliding = true;
    if (_glidePending) return;
    _glidePending = true;
    SchedulerBinding.instance.addPostFrameCallback((_) {
      _glidePending = false;
      if (mounted) _glide();
    });
  }

  void _glide() {
    if (!_scroll.hasClients) {
      _scroll
        ..gliding = false
        ..pending = true;
      return;
    }
    final _StripPosition position = _scroll.position as _StripPosition;
    final double? target = _scroll.metrics.target(
      _centre,
      position.viewportDimension,
      position.minScrollExtent,
      position.maxScrollExtent,
    );
    final int glide = ++_glides;
    if (target == null || (position.pixels - target).abs() < precisionErrorTolerance) {
      _scroll.gliding = false;
      return;
    }
    final AuraThemeData aura = context.aura;
    position.glideTo(target, duration: aura.motion.durMedium, curve: aura.affordance.easeOut).whenComplete(() {
      if (glide != _glides || !mounted) return;
      _scroll.gliding = false;
      // A fold while it glided moved the cell: a pinned strip catches up now.
      if (_pinned && _scroll.hasClients) _scroll.holdNow();
    });
  }

  void _onFocusChange(int index, bool focused) {
    if (focused) {
      setState(() => _focused = index);
    } else if (_focused == index) {
      setState(() => _focused = null);
    }
  }

  // Keys (sequence-rail.md, Layout & behaviour: Keys): Left and Right move the ring the way they
  // point, Home and End to the ends; Up and Down stay the page's. Enter and Space are the cell's.
  KeyEventResult _onKey(FocusNode node, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final int? from = _focused;
    if (from == null) return KeyEventResult.ignored;
    final AuraGroupMove? move = auraGroupMove(
      event.logicalKey,
      layout: AuraGroupLayout.strip,
      direction: Directionality.of(context),
    );
    if (move == null) return KeyEventResult.ignored;
    final int? to = auraGroupTarget(from: from, move: move, count: widget.items.length);
    if (to != null) _nodes[to].requestFocus();
    return KeyEventResult.handled;
  }

  // Stepping a pinned strip (sequence-rail.md, Layout & behaviour: Pinned; pinned-host.md, Step
  // thresholds).

  void _dragStart(DragStartDetails details) => _dragTravel = 0;

  void _dragUpdate(DragUpdateDetails details) => _dragTravel += details.primaryDelta ?? details.delta.dx;

  void _dragEnd(DragEndDetails details) {
    final double travel = _dragTravel;
    _dragTravel = 0;
    final double velocity = details.primaryVelocity ?? details.velocity.pixelsPerSecond.dx;
    final int direction = auraPinnedStepFor(travel, Directionality.of(context));
    // Far enough, or flicked fast enough the same way.
    if (travel.abs() > auraPinnedCommitDistance || velocity * travel.sign > auraPinnedFlickVelocity) {
      step(direction);
    }
  }

  void _dragCancel() => _dragTravel = 0;

  void _onPointerSignal(PointerSignalEvent event) {
    if (event is! PointerScrollEvent || event.scrollDelta.dx == 0) return;
    GestureBinding.instance.pointerSignalResolver.register(event, (PointerSignalEvent event) {
      if (mounted) _wheel(event as PointerScrollEvent);
    });
  }

  /// A sideways wheel or trackpad push steps once it has travelled the commit distance; the rest
  /// of the same push is ignored until the events pause for the quiet gap.
  void _wheel(PointerScrollEvent event) {
    // Content scrolled toward the end is a finger moving toward the start.
    final double travel = -event.scrollDelta.dx;
    final int direction = auraPinnedStepFor(travel, Directionality.of(context));
    final Duration now = event.timeStamp;
    final Duration? last = _wheelLast;
    final bool quiet = last == null || now - last >= auraPinnedSignalQuietGap;
    _wheelLast = now;
    if (_wheelStepped != 0) {
      if (direction == _wheelStepped && !quiet) return;
      _wheelStepped = 0;
    }
    if (quiet || travel.sign != _wheelTravel.sign) _wheelTravel = 0;
    _wheelTravel += travel;
    if (_wheelTravel.abs() <= auraPinnedCommitDistance) return;
    _wheelTravel = 0;
    _wheelStepped = direction;
    step(direction);
  }

  // Speech (sequence-rail.md, Accessibility).

  /// A cell's words: its kicker, label and amount (or its own spoken label), then its place.
  String _spoken(int index) {
    final AuraSequenceItem<T> item = widget.items[index];
    final String words = item.semanticLabel ?? <String>[?item.kicker, item.label, ?item.amount].join(', ');
    final String? place = widget.positionLabelBuilder?.call(index, widget.items.length);
    return place == null ? words : '$words, $place';
  }

  void _announce() {
    final int chosen = _chosen;
    if (chosen < 0) return;
    unawaited(SemanticsService.sendAnnouncement(View.of(context), _spoken(chosen), Directionality.of(context)));
  }

  // Layout.

  @override
  Widget build(BuildContext context) {
    _bind(context);
    final ScrollController? page = _host?.controller;
    if (page == null) return _rail(context, p: 0, underlap: false);
    return ListenableBuilder(
      listenable: page,
      builder: (BuildContext context, Widget? _) {
        final double offset = page.hasClients ? page.offset : 0;
        final ({double open, double compact})? extents = _extents;
        if (extents == null) return _rail(context, p: 0, underlap: false);
        return _rail(
          context,
          p: auraPinnedProgress(offset, extents.open, extents.compact),
          underlap: auraPinnedUnderlap(offset, extents.open, extents.compact),
        );
      },
    );
  }

  /// The rail at fold [p], 0 open and 1 folded, with the page [underlap]ping it or not.
  Widget _rail(BuildContext context, {required double p, required bool underlap}) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final AuraColors colors = aura.colors;
    final AuraSectionHeaderActions? actions = widget.actions;
    final double open = 1 - p;

    final int centre = _centre;
    if (_shownCentre != null && _shownCentre != centre) _centreMoved();
    _shownCentre = centre;
    _scroll
      ..hold = _pinned
      ..centre = centre;

    Widget rail = _buildStrip(context, p: p, hasActions: actions != null);
    if (actions != null) {
      final bool gone = p >= 1;
      rail = Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          rail,
          AuraPart(
            id: 'actions',
            child: AuraFold(
              factor: open,
              child: AuraMeasureSize(
                onSize: _onActions,
                child: ExcludeFocus(
                  excluding: gone,
                  child: ExcludeSemantics(
                    excluding: gone,
                    child: Opacity(
                      opacity: open,
                      child: AuraStandaloneActionsScope(
                        child: ConstrainedBox(
                          constraints: BoxConstraints(minHeight: aura.affordance.touchTarget),
                          child: Padding(
                            // The action's words end a gutter and its own padding from the edge,
                            // as in a section header.
                            padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
                            child: Align(
                              alignment: AlignmentDirectional.centerEnd,
                              heightFactor: 1,
                              // The gallery holds a state on a cell, never on the action.
                              child: AuraShownState.only(context, shown: false, child: actions),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ],
      );
    }
    rail = FocusTraversalGroup(child: rail);
    if (!_pinned) return rail;
    return AuraPart.around(
      id: 'band',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: colors.surfaces.paper,
                border: underlap
                    ? Border(bottom: BorderSide(color: colors.hairlines.line, width: _underLine))
                    : null,
                boxShadow: underlap ? aura.shadows.level1 : null,
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: rail,
    );
  }

  /// The strip: the scroller, its cells, and what a pinned strip does with a drag or a wheel.
  Widget _buildStrip(BuildContext context, {required double p, required bool hasActions}) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final bool adjustable = widget.semanticsMode == AuraSequenceSemantics.adjustable;
    final int chosen = _chosen;
    final int count = widget.items.length;
    // The strip's padding goes from 12 to 8 as it folds; with actions the row takes the place of
    // the bottom padding, which comes in as they fold away.
    final double padTop = s.s3 + (s.s2 - s.s3) * p;
    final double padBottom = hasActions ? s.s2 * p : s.s3 + (s.s2 - s.s3) * p;
    final double floor = aura.affordance.standardTapTarget;
    final AuraShownState? held = AuraShownState.maybeOf(context);
    final int tabStop = _focused ?? chosen;
    // The gallery holds press and hover on a neighbour, which a person would press, and focus on
    // the Tab stop.
    final int pressed = chosen + 1 < count ? chosen + 1 : chosen - 1;

    final Widget strip = LayoutBuilder(
      builder: (BuildContext context, BoxConstraints box) {
        final double window = box.maxWidth;
        _trackLayout(context, window);
        final Widget row = _StripRow(
          gutter: s.padScreen,
          gap: s.s2,
          padTop: padTop,
          padBottom: padBottom,
          minCell: floor,
          // A cell is never wider than the window less both gutters; past that its lines wrap.
          maxCell: math.max(floor, window - 2 * s.padScreen),
          metrics: _scroll.metrics,
          children: <Widget>[
            for (int i = 0; i < count; i++)
              Semantics(
                container: true,
                role: SemanticsRole.listItem,
                child: _shown(
                  held,
                  pressed: i == pressed,
                  focused: i == tabStop,
                  child: _Cell(
                    item: widget.items[i],
                    chosen: i == chosen,
                    p: p,
                    spoken: _spoken(i),
                    focusNode: _nodes[i],
                    tabStop: i == tabStop,
                    onChoose: () => _choose(i),
                    onFocusChange: (bool focused) => _onFocusChange(i, focused),
                    onKicker: (double h) => _onLine(i, (_LineHeights l) => l.kicker = h),
                    onLabel: (double h) => _onLine(i, (_LineHeights l) => l.label = h),
                    onAmount: (double h) => _onLine(i, (_LineHeights l) => l.amount = h),
                  ),
                ),
              ),
          ],
        );
        return ScrollConfiguration(
          // No scrollbar and no glow; a mouse drags as a finger does.
          behavior: ScrollConfiguration.of(
            context,
          ).copyWith(scrollbars: false, overscroll: false, dragDevices: PointerDeviceKind.values.toSet()),
          child: SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            controller: _scroll,
            // Pinned, a drag steps the choice instead.
            physics: _pinned ? const NeverScrollableScrollPhysics() : null,
            // The clip round the strip cuts at its ends only, so a ring is never cut above or below.
            clipBehavior: Clip.none,
            // The list sits inside the scroller, so each cell's parent node is the list itself.
            child: Semantics(
              container: true,
              explicitChildNodes: true,
              role: SemanticsRole.list,
              label: widget.semanticLabel,
              child: row,
            ),
          ),
        );
      },
    );

    final int next = chosen + 1, previous = chosen - 1;
    return AuraPart.around(
      id: 'strip',
      child: Semantics(
        container: adjustable,
        excludeSemantics: adjustable,
        label: adjustable ? widget.semanticLabel : null,
        value: adjustable ? _spoken(chosen) : null,
        increasedValue: adjustable && next < count ? _spoken(next) : null,
        decreasedValue: adjustable && previous >= 0 ? _spoken(previous) : null,
        onIncrease: adjustable && next < count ? () => _choose(next) : null,
        onDecrease: adjustable && previous >= 0 ? () => _choose(previous) : null,
        child: Focus(
          canRequestFocus: false,
          skipTraversal: true,
          includeSemantics: false,
          onKeyEvent: _onKey,
          child: Listener(
            onPointerSignal: _pinned ? _onPointerSignal : null,
            child: GestureDetector(
              dragStartBehavior: DragStartBehavior.down,
              onHorizontalDragStart: _pinned ? _dragStart : null,
              onHorizontalDragUpdate: _pinned ? _dragUpdate : null,
              onHorizontalDragEnd: _pinned ? _dragEnd : null,
              onHorizontalDragCancel: _pinned ? _dragCancel : null,
              child: ClipRect(
                clipper: _EndsClip(reach: s.s1),
                child: strip,
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// Gives [child] the state the gallery holds above the rail, on one cell only. With nothing
  /// held, which is every app, the child comes back as it is.
  Widget _shown(AuraShownState? held, {required bool pressed, required bool focused, required Widget child}) {
    if (held == null) return child;
    return AuraShownState(
      pressed: pressed && held.pressed,
      hovered: pressed && held.hovered,
      focused: focused && held.focused,
      child: child,
    );
  }

  /// A strip laid out for another window, text size, reading direction or set of records jumps
  /// to its centre cell at once; the first layout counts.
  void _trackLayout(BuildContext context, double window) {
    final Object key = Object.hash(
      window,
      MediaQuery.textScalerOf(context),
      Directionality.of(context),
      context.aura.spacing.padScreen,
      Object.hashAll(<Object?>[
        for (final AuraSequenceItem<T> item in widget.items) ...<Object?>[item.kicker, item.label, item.amount],
      ]),
    );
    if (key != _layoutKey) _scroll.pending = true;
    _layoutKey = key;
  }
}
