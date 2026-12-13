import 'dart:math' as math;

import 'package:flutter/foundation.dart' show precisionErrorTolerance;
import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../motion_primitives/motion_primitives.dart';
import '../part/part.dart';
import '../toast/toast_obstruction.dart';
import 'sheet_glass.dart';

/// The footer's line (sheet.md, Sizes / Dimensions: Footer line).
const double _footerLineWidth = 1;

/// What a resting frame's pinned parts (grabber, head, pinned subject, below head, footer) took
/// at its last layout, inside its inset, and the body's least height once they raise it. The
/// pane that rests the frame reads it to raise its rests (sheet.md, Detents: A rest never hides
/// what is pinned).
class SheetPinned {
  double height = 0;
  double row = 0;
}

/// Rests the detented frame below (sheet.md, Detents: A rest never hides what is pinned): it
/// stands at the least height it is given, unless its pinned parts take more than that gives;
/// then as tall as they take plus one row of body, up to the most it is given. It reports what
/// they take to [pinned].
class SheetPinnedScope extends InheritedWidget {
  const SheetPinnedScope({super.key, required this.pinned, required super.child});

  final SheetPinned pinned;

  static SheetPinned? maybeOf(BuildContext context) =>
      context.getInheritedWidgetOfExactType<SheetPinnedScope>()?.pinned;

  @override
  bool updateShouldNotify(SheetPinnedScope oldWidget) => pinned != oldWidget.pinned;
}

/// The structure of a sheet: its surface, grabber, pinned head, optional pinned subject and
/// narrator, one scrolling body and an optional pinned footer (sheet.md, Anatomy; AuraSheetFrame).
///
/// It owns the chrome, the pinned regions, keyboard avoidance and the one-scroller rule; it knows
/// nothing of detents, drags or routes. [AuraSheet] and the sheet stack size it and move it.
/// Detented ([fitContent] false), it fills the height it is given and its body always scrolls,
/// so any vertical drag reaches [controller]; under a [SheetPinnedScope] it rests instead (see
/// there). Fitting its content, it is as tall as its content up to the height it is given, blocks
/// or one sliver, and its body scrolls only when the content overflows; a sliver is laid out only
/// as far as that height, so a long list stays lazy. Either way, where its pinned parts alone are
/// taller than it may stand, the body gets nothing and what passes its foot is cut there.
class AuraSheetFrame extends StatelessWidget {
  const AuraSheetFrame({
    super.key,
    required this.head,
    this.body = const <Widget>[],
    this.bodySliver,
    this.pinnedSubject,
    this.belowHead,
    this.footer,
    required this.controller,
    this.fitContent = false,
    this.flushBody = false,
    this.inset,
  }) : assert(inset == null || inset >= 0, 'inset is a distance');

  /// The pinned identity and its dismiss or back affordance, usually an `AuraSheetHeader`.
  final Widget head;

  /// Blocks in the one scroller, each spanning the full width and owning its gutters.
  final List<Widget> body;

  /// One lazy sliver in place of [body].
  final Widget? bodySliver;

  /// A compound subject pinned above the scroller, with no padding added.
  final Widget? pinnedSubject;

  /// A narrator pinned under the head, such as a thinking bar.
  final Widget? belowHead;

  /// Pinned actions, only when the person's capabilities earn them.
  final Widget? footer;

  /// The body's scroll controller.
  final ScrollController controller;

  /// Size to the content, up to the height given.
  final bool fitContent;

  /// Drops the body's `s3` top and bottom inset, for rows that carry their own. With no footer,
  /// `s6` (or the safe area) still stands under the last row.
  final bool flushBody;

  /// Uniform padding round the frame; null is none.
  final double? inset;

  @override
  Widget build(BuildContext context) {
    assert(body.isEmpty || bodySliver == null, 'body and bodySliver are exclusive: pass one scroller');
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final double keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final double safeBottom = MediaQuery.paddingOf(context).bottom;
    final bool hasFooter = footer != null;
    final double bodyInset = flushBody ? 0 : spacing.s3;
    // With no footer to carry the safe area, the body's foot does: added to the default inset; a
    // flush body keeps `s6` under its last row, or the safe area where that is more (sheet.md,
    // Sizes / Dimensions: Body inset; Bottom safe area, no footer).
    final double bodyBottom = hasFooter
        ? bodyInset
        : flushBody
        ? math.max(spacing.s6, safeBottom)
        : bodyInset + safeBottom;

    Widget pass(BuildContext context, bool drawn, Widget child) => child;

    final Widget grabber = ExcludeSemantics(
      child: Padding(
        padding: EdgeInsets.only(top: spacing.s2),
        child: Center(
          child: AuraPart(
            id: 'grabber',
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: colors.hairlines.lineStrong,
                borderRadius: BorderRadius.circular(aura.radii.pill),
              ),
              child: SizedBox(width: spacing.s7, height: spacing.s1),
            ),
          ),
        ),
      ),
    );

    final List<Widget> pinned = <Widget>[
      grabber,
      AuraPart.around(
        id: 'head',
        builder: pass,
        child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s3, spacing.padScreen, spacing.s3),
          child: head,
        ),
      ),
      if (pinnedSubject != null) AuraPart.around(id: 'pinned-subject', builder: pass, child: pinnedSubject!),
      if (belowHead != null)
        AuraPart.around(
          id: 'below-head',
          builder: pass,
          child: Padding(
            padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s3, spacing.padScreen, 0),
            child: belowHead,
          ),
        ),
    ];

    // Fitted, the body shrink-wraps: a viewport that does builds a lazy sliver only as far as the
    // most it may stand, and stands at the smaller of that and its content (sheet.md, Sizes /
    // Dimensions: Content-fit).
    final Widget scroller = AuraPart.around(
      id: 'body',
      builder: pass,
      child: _SheetBody(
        controller: controller,
        physics: fitContent ? null : const AlwaysScrollableScrollPhysics(),
        shrinkWrap: fitContent,
        padding: EdgeInsets.only(top: bodyInset, bottom: bodyBottom),
        blocks: body,
        sliver: bodySliver,
      ),
    );

    // The line lies on the footer's top edge, the actions `s3` under it and `s6` (or the safe
    // area) under them; toasts rise above both (sheet.md, Sizes / Dimensions: Footer line, Footer
    // padding; Accessibility).
    final Widget? foot = !hasFooter
        ? null
        : AuraToastObstruction(
            child: Stack(
              children: <Widget>[
                Padding(
                  padding: const EdgeInsets.only(top: _footerLineWidth),
                  child: AuraPart.around(
                    id: 'footer',
                    builder: pass,
                    child: Padding(
                      padding: EdgeInsetsDirectional.fromSTEB(
                        spacing.padScreen,
                        spacing.s3,
                        spacing.padScreen,
                        math.max(spacing.s6, safeBottom),
                      ),
                      child: footer,
                    ),
                  ),
                ),
                // Decorative: it takes no touch and says nothing.
                PositionedDirectional(
                  top: 0,
                  start: 0,
                  end: 0,
                  height: _footerLineWidth,
                  child: IgnorePointer(
                    child: ExcludeSemantics(
                      child: AuraPart(
                        id: 'footer-line',
                        child: ColoredBox(color: colors.hairlines.line, child: const SizedBox.expand()),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          );

    // Resting, pinned parts that take more than the rest gives leave the body one row (sheet.md,
    // Detents).
    final SheetPinned? report = fitContent ? null : SheetPinnedScope.maybeOf(context);
    final Widget column = _SheetColumn(
      body: pinned.length,
      fits: fitContent,
      rests: report != null,
      row: spacing.rowH,
      report: report,
      children: <Widget>[...pinned, scroller, ?foot],
    );

    final Radius corner = Radius.circular(aura.radii.lg);
    final Widget surface = AuraPart.around(
      id: 'surface',
      builder: sheetDrawsGlass(context)
          // A pane over the page, which the top fade, the footer line and everything else stand on
          // (sheet.md, Glass).
          ? (BuildContext context, bool drawn, Widget child) =>
                SheetGlassSurface(drawn: drawn, inset: inset ?? 0, child: child)
          : (BuildContext context, bool drawn, Widget child) => DecoratedBox(
              decoration: drawn
                  ? BoxDecoration(
                      color: colors.surfaces.surface,
                      borderRadius: BorderRadius.vertical(top: corner),
                    )
                  : const BoxDecoration(),
              child: child,
            ),
      child: column,
    );

    // The frame took the keyboard and the safe area itself; what it holds must not take them again.
    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: Padding(
        padding: EdgeInsets.all(inset ?? 0),
        child: MediaQuery.removeViewInsets(
          context: context,
          removeBottom: true,
          child: MediaQuery.removePadding(context: context, removeTop: true, removeBottom: true, child: surface),
        ),
      ),
    );
  }
}

/// A frame's column: its pinned parts at their own heights, top to bottom, and the body, child
/// [body], in what they leave.
///
/// Fitting ([fits]), it is as tall as the pinned parts and the body's own height, up to the most
/// it is given; laid out taller than that (while it shrinks, or keeping its height), the room
/// lies between the body and the footer, so the footer stays on the bottom edge (sheet.md,
/// Layout & behaviour). Resting ([rests]), it is as tall as the least height it is given, unless
/// its pinned parts take more than that; then as tall as they take plus [row], up to the most it
/// is given. It tells [report] what they took. Otherwise it fills the most. Where the pinned parts
/// alone are taller than it stands, the body gets nothing and what passes the foot is cut there,
/// so it never overflows.
class _SheetColumn extends MultiChildRenderObjectWidget {
  const _SheetColumn({
    required this.body,
    required this.fits,
    required this.rests,
    required this.row,
    required this.report,
    required super.children,
  });

  final int body;
  final bool fits;
  final bool rests;
  final double row;
  final SheetPinned? report;

  @override
  _RenderSheetColumn createRenderObject(BuildContext context) =>
      _RenderSheetColumn(body: body, fits: fits, rests: rests, row: row, report: report);

  @override
  void updateRenderObject(BuildContext context, _RenderSheetColumn renderObject) {
    renderObject
      ..body = body
      ..fits = fits
      ..rests = rests
      ..row = row
      ..report = report;
  }
}

class _SheetColumnParentData extends ContainerBoxParentData<RenderBox> {}

class _RenderSheetColumn extends RenderBox
    with
        ContainerRenderObjectMixin<RenderBox, _SheetColumnParentData>,
        RenderBoxContainerDefaultsMixin<RenderBox, _SheetColumnParentData> {
  _RenderSheetColumn({
    required this._body,
    required this._fits,
    required this._rests,
    required this._row,
    required this._report,
  });

  int get body => _body;
  int _body;
  set body(int value) {
    if (value == _body) return;
    _body = value;
    markNeedsLayout();
  }

  bool get fits => _fits;
  bool _fits;
  set fits(bool value) {
    if (value == _fits) return;
    _fits = value;
    markNeedsLayout();
  }

  bool get rests => _rests;
  bool _rests;
  set rests(bool value) {
    if (value == _rests) return;
    _rests = value;
    markNeedsLayout();
  }

  double get row => _row;
  double _row;
  set row(double value) {
    if (value == _row) return;
    _row = value;
    markNeedsLayout();
  }

  SheetPinned? get report => _report;
  SheetPinned? _report;
  set report(SheetPinned? value) {
    if (identical(value, _report)) return;
    _report = value;
    markNeedsLayout();
  }

  /// The pinned parts run past the foot.
  bool _cut = false;
  final LayerHandle<ClipRectLayer> _clip = LayerHandle<ClipRectLayer>();

  @override
  void setupParentData(RenderBox child) {
    if (child.parentData is! _SheetColumnParentData) child.parentData = _SheetColumnParentData();
  }

  @override
  void performLayout() {
    final BoxConstraints given = constraints;
    assert(given.hasBoundedWidth && (_fits || given.hasBoundedHeight), 'a sheet frame stands at a height it is given');
    final double width = given.maxWidth;
    // The pinned parts first, at their own heights, as a column lays out what does not flex.
    final BoxConstraints own = BoxConstraints.tightFor(width: width);
    RenderBox? scroller;
    double pinned = 0;
    int index = 0;
    for (RenderBox? child = firstChild; child != null; child = childAfter(child), index++) {
      if (index == _body) {
        scroller = child;
        continue;
      }
      child.layout(own, parentUsesSize: true);
      pinned += child.size.height;
    }
    final double height;
    if (_fits) {
      // The body at its own height in what the pinned parts leave of the most.
      scroller?.layout(
        BoxConstraints(minWidth: width, maxWidth: width, maxHeight: math.max(0, given.maxHeight - pinned)),
        parentUsesSize: true,
      );
      height = given.constrainHeight(pinned + (scroller?.size.height ?? 0));
    } else {
      height = !_rests ? given.maxHeight : given.constrainHeight(pinned > given.minHeight ? pinned + _row : 0);
      _report
        ?..height = pinned
        ..row = _row;
      scroller?.layout(
        BoxConstraints.tightFor(width: width, height: math.max(0, height - pinned)),
        parentUsesSize: true,
      );
    }
    // What the column has over its parts lies above the footer.
    final double spare = math.max(0, height - pinned - (scroller?.size.height ?? 0));
    double y = 0;
    int at = 0;
    for (RenderBox? child = firstChild; child != null; child = childAfter(child), at++) {
      if (at == _body + 1) y += spare;
      (child.parentData! as _SheetColumnParentData).offset = Offset(0, y);
      y += child.size.height;
    }
    size = given.constrain(Size(width, height));
    _cut = y > size.height + precisionErrorTolerance;
  }

  @override
  bool hitTestChildren(BoxHitTestResult result, {required Offset position}) =>
      defaultHitTestChildren(result, position: position);

  @override
  double? computeDistanceToActualBaseline(TextBaseline baseline) =>
      defaultComputeDistanceToFirstActualBaseline(baseline);

  @override
  Rect? describeApproximatePaintClip(RenderObject child) => _cut ? Offset.zero & size : null;

  @override
  void paint(PaintingContext context, Offset offset) {
    if (!_cut) {
      _clip.layer = null;
      defaultPaint(context, offset);
      return;
    }
    _clip.layer = context.pushClipRect(
      needsCompositing,
      offset,
      Offset.zero & size,
      defaultPaint,
      oldLayer: _clip.layer,
    );
  }

  @override
  void dispose() {
    _clip.layer = null;
    super.dispose();
  }
}

/// The one scroller, its stagger and its top edge fade (sheet.md, Anatomy: Body; States).
class _SheetBody extends StatefulWidget {
  const _SheetBody({
    required this.controller,
    required this.physics,
    required this.shrinkWrap,
    required this.padding,
    required this.blocks,
    required this.sliver,
  });

  final ScrollController controller;
  final ScrollPhysics? physics;
  final bool shrinkWrap;
  final EdgeInsets padding;
  final List<Widget> blocks;
  final Widget? sliver;

  @override
  State<_SheetBody> createState() => _SheetBodyState();
}

class _SheetBodyState extends State<_SheetBody> {
  bool _scrolled = false;

  @override
  void initState() {
    super.initState();
    SchedulerBinding.instance.addPostFrameCallback((Duration _) => _syncFromController());
  }

  void _syncFromController() {
    if (!mounted || !widget.controller.hasClients) return;
    final ScrollPosition position = widget.controller.position;
    if (position.hasContentDimensions && position.hasPixels) _sync(position);
  }

  bool _onNotification(Notification n) {
    final ScrollMetrics? metrics = switch (n) {
      ScrollNotification(:final ScrollMetrics metrics, :final int depth) when depth == 0 => metrics,
      ScrollMetricsNotification(:final ScrollMetrics metrics, :final int depth) when depth == 0 => metrics,
      _ => null,
    };
    if (metrics != null && metrics.axis == Axis.vertical) _sync(metrics);
    return false;
  }

  void _sync(ScrollMetrics m) {
    // Half a pixel: an edge is reached when the rest is rounding.
    const double edge = 0.5;
    final bool scrolled = m.pixels > m.minScrollExtent + edge;
    if (scrolled == _scrolled) return;
    void apply() {
      if (mounted) setState(() => _scrolled = scrolled);
    }

    // Metrics can arrive while the frame is laid out; the change waits for its end.
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.persistentCallbacks) {
      SchedulerBinding.instance.addPostFrameCallback((Duration _) => apply());
    } else {
      apply();
    }
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final List<Widget> blocks = widget.blocks;
    Widget sliver =
        widget.sliver ??
        SliverList.list(
          children: <Widget>[
            for (int i = 0; i < blocks.length; i++) AuraStaggerItem(index: i, child: blocks[i]),
          ],
        );
    sliver = SliverPadding(padding: widget.padding, sliver: sliver);

    Widget scroll = CustomScrollView(
      controller: widget.controller,
      physics: widget.physics,
      shrinkWrap: widget.shrinkWrap,
      slivers: <Widget>[sliver],
    );
    // Only body blocks reveal, once the sheet has arrived; a sliver body is not staggered.
    if (widget.sliver == null && blocks.isNotEmpty) {
      scroll = AuraStaggerScope(
        itemCount: blocks.length,
        timing: AuraStaggerTiming.afterRouteArrival,
        settleHaptic: false,
        child: scroll,
      );
    }

    final double fade = aura.spacing.s7;
    return NotificationListener<Notification>(
      onNotification: _onNotification,
      child: Stack(
        fit: StackFit.passthrough,
        children: <Widget>[
          scroll,
          PositionedDirectional(top: 0, start: 0, end: 0, height: fade, child: _TopFade(shown: _scrolled)),
        ],
      ),
    );
  }
}

/// A band that melts the scrolled body into the surface under the head. Decorative: it takes no
/// touch and says nothing. The foot has none: the footer's line cuts the body there.
class _TopFade extends StatelessWidget {
  const _TopFade({required this.shown});

  final bool shown;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color surface = aura.colors.surfaces.surface;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final List<Color> stops = <Color>[surface, surface.withValues(alpha: 0)];
    return IgnorePointer(
      child: ExcludeSemantics(
        child: AnimatedOpacity(
          opacity: shown ? 1 : 0,
          duration: reduceMotion ? Duration.zero : aura.motion.durFast,
          curve: aura.motion.standard,
          child: DecoratedBox(
            decoration: BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: stops,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
