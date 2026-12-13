import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../motion_primitives/motion_primitives.dart';
import '../part/part.dart';
import '../toast/toast_obstruction.dart';
import 'sheet_glass.dart';

/// The footer's line (sheet.md, Sizes / Dimensions: Footer line).
const double _footerLineWidth = 1;

/// The structure of a sheet: its surface, grabber, pinned head, optional pinned subject and
/// narrator, one scrolling body and an optional pinned footer (sheet.md, Anatomy; AuraSheetFrame).
///
/// It owns the chrome, the pinned regions, keyboard avoidance and the one-scroller rule; it knows
/// nothing of detents, drags or routes. [AuraSheet] and the sheet stack size it and move it.
/// Detented ([fitContent] false), it fills the height it is given and its body always scrolls,
/// so any vertical drag reaches [controller]. Fitting its content, it is as tall as its content
/// up to the height it is given, and its body scrolls only when the content overflows.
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

  /// Drops the body's `s3` top and bottom inset, for rows that carry their own.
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
    // The safe area joins the body's bottom inset when there is no footer to carry it.
    final double bodyBottom = bodyInset + (hasFooter ? 0 : safeBottom);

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

    // A sliver cannot be measured to fit, so a fitted sheet with one stands at its cap.
    final bool fills = !fitContent || bodySliver != null;
    final Widget scroller = AuraPart.around(
      id: 'body',
      builder: pass,
      child: _SheetBody(
        controller: controller,
        physics: fitContent ? null : const AlwaysScrollableScrollPhysics(),
        shrinkWrap: !fills,
        padding: EdgeInsets.only(top: bodyInset, bottom: bodyBottom),
        blocks: body,
        sliver: bodySliver,
      ),
    );

    // The line lies on the footer's top edge, the actions `s5` under it; toasts rise above both
    // (sheet.md, Sizes / Dimensions: Footer line; Accessibility).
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
                        spacing.s5,
                        spacing.padScreen,
                        math.max(spacing.s3, safeBottom),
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

    final Widget column = fills
        ? Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[...pinned, Expanded(child: scroller), ?foot],
          )
        // Laid out taller than its content while it shrinks, the space goes between the content
        // and the footer, so the footer stays on the bottom edge (sheet.md, Layout & behaviour).
        : Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              Flexible(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: <Widget>[...pinned, Flexible(child: scroller)],
                ),
              ),
              ?foot,
            ],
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
