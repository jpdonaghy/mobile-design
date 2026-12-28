// AuraScreen: the frame of every page (specs/components/00-primitives/screen.md).
//
// It stacks the page's children with the screen gutter at the sides and a gap, or a section
// line, between them, and tells each child where it sits so a section header adds only the air it
// is missing (section-header-scope.md). It scrolls, can pin a bar over the top that shrinks as the
// page moves (pinned-host.md), and holds the page's one floating button.
library;

import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../part/part.dart';
import '../pinned_host/pinned_host.dart';
import '../section_header_scope/section_header_scope.dart';

part 'screen_fab.dart';
part 'screen_swipe.dart';

/// The section line between sectioned children (Dimensions: Section boundary rule, 1 px).
const double _ruleWidth = 1;

/// The floating button's height, `AuraFab.extentOf` (FAB slot: 56, `s9`).
double _fabExtent(AuraSpacing s) => s.s9;

/// The floating button's transparent tap padding, `AuraFab.hitInsetOf` (FAB slot: `s1 / 2`).
double _fabHitInset(AuraSpacing s) => s.s1 / 2;

/// The frame of every page (screen.md).
///
/// It pads [children] at the sides with `padScreen`, spaces them by [gap] or, when [sectioned],
/// by a full-width line, and scrolls them. A child wrapped in [AuraFullBleed] (or a bare section
/// header) reaches the edges and pads itself.
///
/// [pinned] lays a bar over the top of the page; the children start below its open height and
/// the bar collapses as the page scrolls. [fab] holds the page's one floating button at the
/// bottom end corner. Both need a bounded height. It applies no safe area of its own: the shell
/// does.
class AuraScreen extends StatefulWidget {
  const AuraScreen({
    super.key,
    required this.children,
    this.gap,
    this.padTop,
    this.padBottom,
    this.scrollable = true,
    this.sectioned = false,
    this.controller,
    this.pinned,
    this.pageSwipe = false,
    this.fab,
  }) : assert(pinned == null || scrollable, 'AuraScreen: pinned needs scrollable.'),
       assert(!pageSwipe || pinned != null, 'AuraScreen: pageSwipe needs pinned.');

  /// One per section or block. Each sectioned child is one unrelated section.
  final List<Widget> children;

  /// The space between children; null is `gapList`. Ignored when [sectioned].
  final double? gap;

  /// The space above the first child; null is `s4`.
  final double? padTop;

  /// The space below the last child; null is `s7`. Raised to clear [fab].
  final double? padBottom;

  /// Wraps the children in a vertical scroll. False returns the bare padded column: the caller
  /// owns scrolling.
  final bool scrollable;

  /// Draws a full-width line between children instead of [gap].
  final bool sectioned;

  /// The page's scroll controller. It also drives the [pinned] bar's collapse.
  final ScrollController? controller;

  /// A bar pinned over the top of the page, usually a pinned sequence rail. Needs [scrollable].
  final Widget? pinned;

  /// A sideways swipe on the children steps the [pinned] rail by one item. Needs [pinned].
  final bool pageSwipe;

  /// The page's one floating button. Keep it null, or not null, for the screen's whole life:
  /// adding or removing the slot moves the children to a new parent.
  final Widget? fab;

  @override
  State<AuraScreen> createState() => _AuraScreenState();
}

/// Marks a child of a screen that reaches both edges: the screen gives it no gutter (screen.md,
/// Children and gutters).
///
/// Use it for edge-to-edge components (bands, a navigation pill) and for components that pad
/// themselves (a section header, list rows, a chip rail), so the gutter is not doubled. It
/// forwards its child's section header marker and top inset, so header spacing still holds.
class AuraFullBleed extends StatelessWidget implements AuraSectionHeaderMarker, AuraTopInsetMarker {
  const AuraFullBleed({super.key, required this.child});

  final Widget child;

  @override
  bool get isSectionHeader => auraIsSectionHeader(child);

  @override
  double topInset(AuraThemeData aura) => auraTopInsetOf(child, aura);

  @override
  Widget build(BuildContext context) => child;
}

/// `child.fullBleed()`: the shorthand for [AuraFullBleed].
extension AuraFullBleedWidget on Widget {
  AuraFullBleed fullBleed() => AuraFullBleed(child: this);
}

/// Where a shell whose navigation floats over the page bottom wants the floating button
/// (screen.md, AuraFabAnchor).
///
/// [bottom] is the distance from the screen's bottom edge to the button's bottom edge; [end],
/// from the screen's end edge to the button's (null: `padScreen`). Both are measured on the
/// screen and mirror in right to left.
class AuraFabAnchor extends InheritedWidget {
  const AuraFabAnchor({super.key, required this.bottom, this.end, required super.child});

  final double bottom;
  final double? end;

  /// The nearest anchor, or null.
  static AuraFabAnchor? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AuraFabAnchor>();

  @override
  bool updateShouldNotify(AuraFabAnchor oldWidget) => bottom != oldWidget.bottom || end != oldWidget.end;
}

class _AuraScreenState extends State<AuraScreen>
    with SingleTickerProviderStateMixin, _PageSwipe
    implements AuraPinnedHost {
  /// The controller the screen makes when it pins a bar and was given none.
  ScrollController? _ownController;

  /// The page's controller: the caller's, or the screen's own when a bar is pinned. Unpinned with
  /// none given, the scroll view falls back to the primary controller.
  ScrollController? get _controller =>
      widget.controller ?? (widget.pinned == null ? null : _ownController ??= ScrollController());

  /// The open and compact heights the pinned rail reported, or null.
  ({double open, double compact})? _reported;

  /// The pinned slot's laid-out height, or null before the first frame.
  double? _measured;

  /// How many reports have come in, so a forget scheduled on detach yields to a rail that
  /// reported since.
  int _reports = 0;

  /// The pointers down on the page; the bar does not settle while there are any.
  final Set<int> _pointers = <int>{};

  /// The last non-zero scroll delta: positive is down the page.
  double _lastDelta = 0;
  bool _settlePending = false;

  /// Room for one floating button under this screen.
  final _FabRegistry _fabs = _FabRegistry(limit: 1);

  /// The page as glass in the button's slot reads it (Glass): taken only while some does.
  final AuraGlassPicture _behindFab = AuraGlassPicture();

  /// The page is shown once the pinned bar has a height.
  bool get _shown => _reported != null || _measured != null;

  /// The bar's open height: as reported by the rail, else as measured.
  double get _open => _reported?.open ?? _measured ?? 0;

  /// How far the page scrolls while the bar collapses. A bar that reports nothing does not.
  double get _range {
    final ({double open, double compact})? r = _reported;
    return r == null ? 0 : math.max(0, r.open - r.compact);
  }

  @override
  void didUpdateWidget(AuraScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    // A bar that goes takes its heights with it; one that comes back is measured afresh.
    if (widget.pinned == null && oldWidget.pinned != null) {
      _reported = null;
      _measured = null;
      _stepper = null;
    }
    if (!widget.pageSwipe && oldWidget.pageSwipe) {
      _slide?.stop();
      _travel = 0;
      _shift.value = 0;
    }
  }

  @override
  void dispose() {
    _ownController?.dispose();
    _behindFab.dispose();
    super.dispose();
  }

  // The pinned host (pinned-host.md, Host interface).

  @override
  ScrollController get controller => _controller!;

  @override
  void reportExtents(double open, double compact) {
    _reports++;
    final ({double open, double compact}) next = (open: open, compact: compact);
    if (next == _reported) return;
    _rebuild(() => _reported = next);
  }

  @override
  void attachStepper(AuraPinnedStepper stepper) => _stepper = stepper;

  @override
  void detachStepper(AuraPinnedStepper stepper) {
    if (identical(_stepper, stepper)) _stepper = null;
    // After the frame, so a rail that replaces this one in the same frame reports first.
    final int seen = _reports;
    _afterFrame(() {
      if (_reports == seen && _reported != null) setState(() => _reported = null);
    });
  }

  @override
  void selectionChanged() {
    // A compact rail stays compact: a page scrolled past the collapse range comes back to it.
    _afterFrame(() {
      final ScrollPosition? position = _position;
      if (position == null) return;
      final double range = _range;
      if (position.pixels > range) position.jumpTo(math.min(range, position.maxScrollExtent));
    });
  }

  ScrollPosition? get _position {
    final ScrollController? controller = _controller;
    return controller != null && controller.hasClients ? controller.position : null;
  }

  /// Runs [fn] after the current frame, if the screen is still there.
  void _afterFrame(VoidCallback fn) {
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (mounted) fn();
    }, debugLabel: 'AuraScreen');
    SchedulerBinding.instance.ensureVisualUpdate();
  }

  /// Sets state now, or after the frame when a build is in progress.
  void _rebuild(VoidCallback fn) {
    if (!mounted) return;
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.persistentCallbacks) {
      fn();
      _afterFrame(() => setState(() {}));
    } else {
      setState(fn);
    }
  }

  void _onPinnedSize(Size size) {
    final bool first = !_shown;
    _measured = size.height;
    // A rail that reports its extents pads the page itself; its live height is not news.
    if (first || _reported == null) setState(() {});
  }

  // The settle (Pinned rail: Settle).

  bool _onScroll(ScrollNotification notification) {
    if (notification.depth != 0) return false;
    if (notification is ScrollUpdateNotification) {
      final double delta = notification.scrollDelta ?? 0;
      if (delta != 0) _lastDelta = delta;
    } else if (notification is ScrollEndNotification) {
      _settleSoon();
    }
    return false;
  }

  void _pointerDown(PointerDownEvent event) => _pointers.add(event.pointer);

  void _pointerGone(PointerEvent event) {
    _pointers.remove(event.pointer);
    if (_pointers.isEmpty) _settleSoon();
  }

  void _settleSoon() {
    if (_settlePending) return;
    _settlePending = true;
    _afterFrame(() {
      _settlePending = false;
      _settle();
    });
  }

  /// A page left part way through the collapse glides to the end it was heading for.
  void _settle() {
    final ScrollPosition? position = _position;
    if (position == null || _pointers.isNotEmpty || position.isScrollingNotifier.value) return;
    final double range = _range, offset = position.pixels;
    if (offset <= 0 || offset >= range) return;
    final double target = _lastDelta > 0 ? math.min(range, position.maxScrollExtent) : 0;
    if (target == offset) return;
    if (MediaQuery.disableAnimationsOf(context)) {
      position.jumpTo(target);
      return;
    }
    final AuraMotion motion = context.aura.motion;
    position.animateTo(target, duration: motion.durBase, curve: motion.decelerate);
  }

  // Layout.

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final Widget? fab = widget.fab;
    final Widget? pinned = widget.pinned;
    final AuraFabAnchor? anchor = fab == null ? null : AuraFabAnchor.maybeOf(context);
    final double fabBottom = anchor?.bottom ?? s.padScreen;
    final double fabEnd = anchor?.end ?? s.padScreen;

    final double top = (widget.padTop ?? s.s4) + (pinned == null ? 0 : _open);
    double bottom = widget.padBottom ?? s.s7;
    // The last child scrolls clear of the button.
    if (fab != null) bottom = math.max(bottom, fabBottom + _fabExtent(s) + s.s4);

    // An empty Column has no child to stretch. The scroll area still
    // supplies the width of the overlaid rail under loose constraints.
    Widget body = SizedBox(width: double.infinity, child: _column(aura, top: top, bottom: bottom));
    if (widget.scrollable) {
      Widget view = SingleChildScrollView(controller: _controller, child: body);
      if (pinned != null) view = NotificationListener<ScrollNotification>(onNotification: _onScroll, child: view);
      body = AuraPart.around(id: 'scroll-container', child: view);
    }
    if (pinned != null) body = _pinnedStack(context, aura, body, pinned);
    if (fab == null) return body;

    assert(_debugNotNested(context));
    final double hit = _fabHitInset(s);
    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        // The page is what lies behind the button: glass in its slot reads a picture of the page
        // (Glass), and nothing in the page sees one.
        AuraGlassPictured(
          picture: _behindFab,
          child: _FabScope(registry: _fabs, slot: false, child: body),
        ),
        Positioned.fill(
          child: AuraGlassBackdrop.picture(
            picture: _behindFab,
            child: Stack(
              children: <Widget>[
                // The button's 2 px tap padding hangs past the anchor, so its visual sits on it.
                PositionedDirectional(
                  end: fabEnd - hit,
                  bottom: fabBottom - hit,
                  child: AuraPart(
                    id: 'fab-slot',
                    child: _FabScope(registry: _fabs, slot: true, child: fab),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  /// The children, each in its gutter and slot, with a gap or a boundary between them.
  Widget _column(AuraThemeData aura, {required double top, required double bottom}) {
    final AuraSpacing s = aura.spacing;
    final double related = s.related, sectioned = s.sectioned;
    final double gap = widget.gap ?? s.gapList;

    AuraStackGap gapAfter(int _) => widget.sectioned
        ? (
            widget: AuraPart(
              id: 'gap-or-boundary',
              child: _Boundary(before: sectioned - related, after: related, color: aura.colors.hairlines.lineStrong),
            ),
            height: sectioned + _ruleWidth,
          )
        : (
            widget: AuraPart(id: 'gap-or-boundary', child: SizedBox(height: gap)),
            height: gap,
          );

    Widget wrap(Widget scoped, Widget child) {
      final Widget boxed = AuraPart(id: 'child', child: scoped);
      // Full-bleed children and bare headers pad themselves.
      if (child is AuraFullBleed || auraIsBareSectionHeader(child)) return boxed;
      return AuraPart.around(
        id: 'per-child-gutter',
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
          child: boxed,
        ),
      );
    }

    return AuraPart.around(
      id: 'column',
      child: Padding(
        padding: EdgeInsets.only(top: top, bottom: bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: auraStackWithSectionHeaders(
            children: widget.children,
            aura: aura,
            opener: (first: true, above: 0),
            gapAfter: gapAfter,
            wrap: wrap,
          ),
        ),
      ),
    );
  }

  /// The scroll area with the bar laid over its top. Until the bar has a height the page is
  /// invisible but still in the semantics tree.
  Widget _pinnedStack(BuildContext context, AuraThemeData aura, Widget scroll, Widget pinned) {
    readSwipeMetrics(context, aura);
    return Listener(
      onPointerDown: _pointerDown,
      onPointerUp: _pointerGone,
      onPointerCancel: _pointerGone,
      child: Stack(
        fit: StackFit.passthrough,
        children: <Widget>[
          // Cut under the bar's top edge (screen.md, Pinned rail: Under the rail's top edge).
          ClipRect(
            clipper: _UnderBar(aura.spacing.s1),
            child: swipeArea(Opacity(opacity: _shown ? 1 : 0, alwaysIncludeSemantics: true, child: scroll)),
          ),
          PositionedDirectional(
            top: 0,
            start: 0,
            end: 0,
            child: AuraPart(
              id: 'pinned-slot',
              child: AuraPinnedScope(
                host: this,
                controller: controller,
                child: AuraMeasureSize(onSize: _onPinnedSize, child: pinned),
              ),
            ),
          ),
        ],
      ),
    );
  }

  bool _debugNotNested(BuildContext context) {
    final _FabScope? outer = context.getInheritedWidgetOfExactType<_FabScope>();
    if (outer != null && outer.registry.limit != null) {
      throw FlutterError.fromParts(<DiagnosticsNode>[
        ErrorSummary('An AuraScreen with a floating button sits inside another one.'),
        ErrorDescription(
          'Screens that hold a floating button do not nest: a page has one floating button, on its '
          'outermost screen.',
        ),
      ]);
    }
    return true;
  }
}

/// The section boundary: air, a full-width line, air (Vertical spacing: sectioned). The line is
/// decorative.
class _Boundary extends StatelessWidget {
  const _Boundary({required this.before, required this.after, required this.color});

  final double before, after;
  final Color color;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: <Widget>[
      SizedBox(height: before),
      SizedBox(height: _ruleWidth, child: ColoredBox(color: color)),
      SizedBox(height: after),
    ],
  );
}

/// The scroll area without its first [cut] points, which lie behind the pinned bar. Where the
/// bar's top edge falls between two device pixels it covers only part of the row they share, and
/// the page would show through.
class _UnderBar extends CustomClipper<Rect> {
  const _UnderBar(this.cut);

  final double cut;

  @override
  Rect getClip(Size size) => Rect.fromLTRB(0, cut, size.width, size.height);

  @override
  bool shouldReclip(_UnderBar oldClipper) => oldClipper.cut != cut;
}
