import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../section_header_scope/section_header_scope.dart';
import 'stagger_timing.dart';

export 'stagger_timing.dart' show AuraStaggerTiming;

/// How far a swapped body slides, as a fraction of its own width (motion-primitives.md, AuraSwap
/// > Choreography: 2% of width).
const double _swapTravel = 0.02;

/// The platform ease-out and ease-in a swapped body fades on (motion-primitives.md, Motion tokens
/// used: `easeOut` (platform), `easeIn`). Not the theme's `easeOut`, which is the press release.
const Cubic _platformEaseOut = Cubic(0, 0, 0.58, 1);
const Cubic _platformEaseIn = Cubic(0.42, 0, 1, 1);

/// The incoming body on the swap's linear clock: hidden for the first half, then in on the
/// ease-out. The outgoing body: out on the ease-in over the first half of its exit (the clock
/// runs from 1 back to 0.5), then hidden. So the two never show together.
const Curve _swapIn = Interval(0.5, 1, curve: _platformEaseOut);
const Curve _swapOut = Interval(0.5, 1, curve: _platformEaseIn);

/// The back chevron's box (motion-primitives.md, AuraRoute > Surface: size 34, a step of the type
/// ladder that no role uses).
const double _backChevron = 34;

/// Reduced motion, read without subscribing: the controller reads it from a callback, and may be
/// asked in `initState`.
bool _reduceMotionOf(BuildContext context) =>
    context.getInheritedWidgetOfExactType<MediaQuery>()?.data.disableAnimations ?? false;

/// The motion tokens, read without subscribing (they are fixed: no axis changes them).
AuraMotion _motionOf(BuildContext context) =>
    context.getInheritedWidgetOfExactType<AuraTheme>()?.data.motion ?? const AuraMotion();

// ---------------------------------------------------------------------------------------------
// AuraSwap

/// A fade-through from one settled body to the next, in the direction the change went
/// (motion-primitives.md, AuraSwap): a period switch, a tab change, a narrowed filter.
///
/// Over `durSlow` the old body fades and slides out in the first half and the new one fades and
/// slides in during the second, so the two never show at once. A higher [sortValue] than before
/// comes in from the right, a lower one from the left; the direction is the same in either
/// reading direction. The first build and a change to or from a null [sortValue] set no new
/// direction. Under reduced motion the body swaps at once.
class AuraSwap extends StatefulWidget {
  const AuraSwap({super.key, required this.sortValue, required this.child});

  /// Orders the bodies that can swap (a period's index, a tab's position). It only has to order
  /// them. Null while there is nothing to order, as while loading.
  final double? sortValue;

  /// The settled body. Its key must change with what it shows.
  final Widget child;

  @override
  State<AuraSwap> createState() => _AuraSwapState();
}

class _AuraSwapState extends State<AuraSwap> {
  // +1 enters from the right, -1 from the left, 0 before any ordered change. It persists.
  double _direction = 0;

  @override
  void didUpdateWidget(AuraSwap oldWidget) {
    super.didUpdateWidget(oldWidget);
    final double? was = oldWidget.sortValue, now = widget.sortValue;
    if (was != null && now != null && was != now) _direction = now > was ? 1 : -1;
  }

  @override
  Widget build(BuildContext context) {
    final Key? key = widget.child.key;
    assert(key != null, 'AuraSwap needs a child with a key that changes with its content.');
    final Object? value = key is ValueKey ? key.value : key;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    // The bodies share a stack, which hides where the swap stands in a page's column. A body that
    // opens on a section header is told the swap's own slot, and keeps the space it has there.
    final AuraSectionHeaderSlot? slot = auraSectionHeaderSlotOf(context);
    final Widget body = slot == null
        ? widget.child
        : AuraSectionHeaderSlotScope(first: slot.first, above: slot.above, child: widget.child);
    return AnimatedSwitcher(
      duration: reduceMotion ? Duration.zero : context.aura.motion.durSlow,
      // Linear: each body's curve lives in its interval.
      switchInCurve: Curves.linear,
      switchOutCurve: Curves.linear,
      // A new closure each build, so the bodies still leaving take the latest direction too.
      transitionBuilder: (Widget child, Animation<double> clock) =>
          _SwapBody(clock: clock, direction: _direction, child: child),
      layoutBuilder: _stackFromTop,
      // The same body over a new value is a new body, and animates.
      child: RepaintBoundary(key: ValueKey<String>('$value@${widget.sortValue}'), child: body),
    );
  }

  // A taller body leaving and a shorter one arriving share their top edge, so a heading both
  // carry is never drawn twice.
  static Widget _stackFromTop(Widget? current, List<Widget> previous) =>
      Stack(alignment: Alignment.topCenter, children: <Widget>[...previous, ?current]);
}

class _SwapBody extends StatefulWidget {
  const _SwapBody({required this.clock, required this.direction, required this.child});

  final Animation<double> clock;
  final double direction;
  final Widget child;

  @override
  State<_SwapBody> createState() => _SwapBodyState();
}

class _SwapBodyState extends State<_SwapBody> {
  late CurvedAnimation _shown = _curve(widget.clock);

  // Arriving, the clock runs forward on [_swapIn]; leaving, it runs back on [_swapOut].
  static CurvedAnimation _curve(Animation<double> clock) =>
      CurvedAnimation(parent: clock, curve: _swapIn, reverseCurve: _swapOut);

  @override
  void didUpdateWidget(_SwapBody oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.clock != oldWidget.clock) {
      _shown.dispose();
      _shown = _curve(widget.clock);
    }
  }

  @override
  void dispose() {
    _shown.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => FadeTransition(
    opacity: _shown,
    // No text direction: the offset is a raw x, the same in right-to-left.
    child: SlideTransition(
      position: _shown.drive(
        Tween<Offset>(begin: Offset(widget.direction * _swapTravel, 0), end: Offset.zero),
      ),
      child: widget.child,
    ),
  );
}

// ---------------------------------------------------------------------------------------------
// AuraStagger

/// One timeline for a staggered reveal (motion-primitives.md, AuraStagger).
///
/// Every [AuraStaggerItem] beneath it fades in and rises `motion.rise` on its own slice of the
/// scope's single timeline, on `motion.settle`, so a pinned head, a scrolling body and a pinned
/// foot cascade as one. The timeline starts after the first frame, and in the first two
/// [timing] modes not before an enclosing route has arrived. When it completes, one light haptic
/// fires if [settleHaptic] is set. Under reduced motion everything shows at once, with no
/// haptic.
class AuraStaggerScope extends StatefulWidget {
  const AuraStaggerScope({
    super.key,
    required this.itemCount,
    this.timing = AuraStaggerTiming.afterArrival,
    this.settleHaptic = true,
    this.step,
    required this.child,
  }) : assert(itemCount >= 0);

  /// How many items reveal, in order: head, body, foot. Zero is allowed (a sliver body).
  final int itemCount;

  final AuraStaggerTiming timing;

  /// One light impact when the timeline completes. Sheets turn it off.
  final bool settleHaptic;

  /// The gap between item starts in [AuraStaggerTiming.afterArrival]; null is `motion.stagger`.
  /// A full-screen route's content passes `motion.routeContentStagger`. The other modes ignore it.
  final Duration? step;

  final Widget child;

  @override
  State<AuraStaggerScope> createState() => _AuraStaggerScopeState();
}

class _AuraStaggerScopeState extends State<AuraStaggerScope> with SingleTickerProviderStateMixin {
  late final AnimationController _timeline = AnimationController(vsync: this)..addStatusListener(_onTimeline);

  late StaggerPlan _plan;

  /// The enclosing route's arrival while it is being watched.
  Animation<double>? _arrival;

  /// The timeline was set going (rather than jumped to its end), so finishing it earns the haptic.
  bool _running = false;
  bool _begun = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) {
      _resolve();
      return;
    }
    if (_begun) return;
    _begun = true;
    final Animation<double>? arrival = ModalRoute.of(context)?.animation;
    final bool arriving = arrival != null && arrival.status == AnimationStatus.forward;
    if (widget.timing == AuraStaggerTiming.withRouteArrival) {
      // Locked to the route from its first frame; with nothing arriving there is nothing to ride.
      if (arriving) {
        _watch(arrival);
        _running = true;
        _timeline.value = arrival.value;
      } else {
        _resolve();
      }
      return;
    }
    // The timeline starts after the first frame, once the surface has been laid out.
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (!mounted || _timeline.isCompleted) return;
      final Animation<double>? now = ModalRoute.of(context)?.animation;
      if (now != null && now.status == AnimationStatus.forward) {
        _watch(now);
      } else {
        _run();
      }
    });
  }

  @override
  void dispose() {
    _unwatch();
    _timeline.dispose();
    super.dispose();
  }

  void _watch(Animation<double> arrival) {
    _unwatch();
    _arrival = arrival
      ..addStatusListener(_onArrival)
      ..addListener(_onArrivalTick);
  }

  void _unwatch() {
    _arrival
      ?..removeStatusListener(_onArrival)
      ..removeListener(_onArrivalTick);
    _arrival = null;
  }

  void _onArrivalTick() {
    if (widget.timing != AuraStaggerTiming.withRouteArrival) return;
    final Animation<double>? arrival = _arrival;
    if (arrival != null && arrival.status == AnimationStatus.forward) _timeline.value = arrival.value;
  }

  void _onArrival(AnimationStatus status) {
    switch (status) {
      case AnimationStatus.completed:
        _unwatch();
        if (widget.timing == AuraStaggerTiming.withRouteArrival) {
          _timeline.value = 1;
        } else {
          _run();
        }
      case AnimationStatus.reverse:
      case AnimationStatus.dismissed:
        // Leaving before it arrived: show the content as it goes.
        _resolve();
      case AnimationStatus.forward:
        break;
    }
  }

  void _run() {
    _running = true;
    _timeline
      ..duration = _plan.total
      ..forward(from: 0);
  }

  /// Everything shown, now: no motion and no haptic.
  void _resolve() {
    _unwatch();
    _running = false;
    _timeline.value = 1;
  }

  void _onTimeline(AnimationStatus status) {
    if (status != AnimationStatus.completed) return;
    if (_running && widget.settleHaptic) unawaited(HapticFeedback.lightImpact());
    _running = false;
  }

  @override
  Widget build(BuildContext context) {
    _plan = StaggerPlan.resolve(
      timing: widget.timing,
      itemCount: widget.itemCount,
      motion: context.aura.motion,
      step: widget.step,
    );
    return _StaggerScopeData(timeline: _timeline, plan: _plan, child: widget.child);
  }
}

class _StaggerScopeData extends InheritedWidget {
  const _StaggerScopeData({required this.timeline, required this.plan, required super.child});

  final Animation<double> timeline;
  final StaggerPlan plan;

  @override
  bool updateShouldNotify(_StaggerScopeData oldWidget) =>
      timeline != oldWidget.timeline || plan != oldWidget.plan;
}

/// One item of a staggered reveal: fades in and rises `motion.rise` on slice [index] of the
/// nearest [AuraStaggerScope]'s timeline, hidden before its slice and settled after it. Outside a
/// scope it draws its child unchanged.
class AuraStaggerItem extends StatefulWidget {
  const AuraStaggerItem({super.key, required this.index, required this.child}) : assert(index >= 0);

  /// The item's place in reveal order, from 0; less than the scope's `itemCount`.
  final int index;

  final Widget child;

  @override
  State<AuraStaggerItem> createState() => _AuraStaggerItemState();
}

class _AuraStaggerItemState extends State<AuraStaggerItem> {
  _StaggerScopeData? _scope;
  CurvedAnimation? _progress;
  Cubic? _curve;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _scope = context.dependOnInheritedWidgetOfExactType<_StaggerScopeData>();
    _curve = context.aura.motion.settle;
    _follow();
  }

  @override
  void didUpdateWidget(AuraStaggerItem oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.index != oldWidget.index) _follow();
  }

  @override
  void dispose() {
    _progress?.dispose();
    super.dispose();
  }

  void _follow() {
    _progress?.dispose();
    _progress = null;
    final _StaggerScopeData? scope = _scope;
    if (scope == null) return;
    assert(
      widget.index < scope.plan.itemCount,
      'AuraStaggerItem ${widget.index} is outside its scope of ${scope.plan.itemCount}.',
    );
    final (double start, double end) = scope.plan.sliceOf(widget.index);
    _progress = CurvedAnimation(
      parent: scope.timeline,
      curve: Interval(start, end, curve: _curve!),
    );
  }

  @override
  Widget build(BuildContext context) {
    final Animation<double>? progress = _progress;
    if (progress == null) return widget.child;
    final double rise = context.aura.motion.rise;
    return AnimatedBuilder(
      animation: progress,
      child: widget.child,
      builder: (BuildContext context, Widget? child) {
        final double t = progress.value;
        return Opacity(
          opacity: t,
          child: Transform.translate(offset: Offset(0, rise * (1 - t)), child: child),
        );
      },
    );
  }
}

// ---------------------------------------------------------------------------------------------
// AuraStepTransition

/// Runs one step of a surface becoming the next in place (motion-primitives.md,
/// AuraStepTransition): the step clears, the surface resizes while it is empty, the new step is
/// revealed.
///
/// Hand it to an [AuraStepTransition] around the body, and to the surface's header and actions
/// so the title and buttons move with the body. It is a [Listenable]: it notifies on every frame
/// of [visibility] and whenever [isTransitioning] or [isLeaving] changes.
class AuraStepTransitionController extends ChangeNotifier {
  AuraStepTransitionController({required TickerProvider vsync}) : _clock = AnimationController(vsync: vsync) {
    _clock.addListener(_tick);
  }

  // One clock for the whole change, so the hold keeps frames coming like the rest of it and the
  // swap lands on the frame the clearing ends.
  final AnimationController _clock;
  _Stages? _stages;
  VoidCallback? _swap;
  double _visibility = 1;
  bool _transitioning = false;
  bool _leaving = false;
  bool _disposed = false;

  /// 1 when the step is settled, 0 at the swap point.
  double get visibility => _visibility;

  /// From the start of a change until the new step has settled. Input is ignored and the
  /// content is hidden from assistive technology meanwhile.
  bool get isTransitioning => _transitioning;

  /// While the old step clears, before the swap.
  bool get isLeaving => _leaving;

  /// Clears the step over `durFast` on `accelerate`, calls [swap] (which must change the title,
  /// body and actions together, in one `setState`), holds empty for `durSlow` while the surface
  /// resizes, then reveals the new step over 270 ms on `settle`: about 710 ms in all.
  ///
  /// A request while a change is running is ignored. Under reduced motion [swap] runs at once
  /// and nothing animates.
  Future<void> transition(BuildContext context, VoidCallback swap) async {
    if (_transitioning || _disposed) return;
    final AuraMotion motion = _motionOf(context);
    if (_reduceMotionOf(context)) {
      swap();
      return;
    }
    _swap = swap;
    _leaving = true;
    await _run(
      _Stages(
        clear: motion.durFast,
        clearCurve: motion.accelerate,
        hold: motion.durSlow,
        reveal: motion.stepReveal,
        revealCurve: motion.settle,
      ),
    );
  }

  /// Starts hidden and runs only the final reveal, after the first frame: for a first step that
  /// is itself an arrival. Does nothing under reduced motion or while a change is running.
  Future<void> revealAfterFirstFrame(BuildContext context) async {
    if (_transitioning || _disposed || _reduceMotionOf(context)) return;
    final AuraMotion motion = _motionOf(context);
    _visibility = 0;
    _transitioning = true;
    _leaving = false;
    notifyListeners();
    final Completer<void> laidOut = Completer<void>();
    SchedulerBinding.instance
      ..addPostFrameCallback((Duration _) => laidOut.complete())
      ..ensureVisualUpdate();
    await laidOut.future;
    if (_disposed) return;
    await _run(
      _Stages(
        clear: Duration.zero,
        clearCurve: motion.accelerate,
        hold: Duration.zero,
        reveal: motion.stepReveal,
        revealCurve: motion.settle,
      ),
    );
  }

  Future<void> _run(_Stages stages) async {
    _stages = stages;
    _transitioning = true;
    notifyListeners();
    _clock.duration = stages.total;
    try {
      await _clock.forward(from: 0).orCancel;
    } on TickerCanceled {
      return;
    }
    if (_disposed) return;
    _stages = null;
    _visibility = 1;
    _transitioning = false;
    _leaving = false;
    notifyListeners();
  }

  void _tick() {
    final _Stages? stages = _stages;
    if (stages == null) return;
    // Whole microseconds, so a stage boundary is not missed by a rounding error.
    final double at = (stages.total.inMicroseconds * _clock.value).roundToDouble();
    final double clear = stages.clear.inMicroseconds.toDouble();
    if (at < clear) {
      _visibility = 1 - stages.clearCurve.transform(at / clear);
    } else {
      final VoidCallback? swap = _swap;
      if (swap != null) {
        // The old step is gone: the new one takes its place, hidden, in this same frame.
        _swap = null;
        _leaving = false;
        swap();
      }
      final double revealing = at - clear - stages.hold.inMicroseconds;
      _visibility = revealing <= 0
          ? 0
          : stages.revealCurve.transform(math.min(1, revealing / stages.reveal.inMicroseconds));
    }
    notifyListeners();
  }

  @override
  void dispose() {
    _disposed = true;
    _clock.dispose();
    super.dispose();
  }
}

/// The stages of one step change: clear, hold, reveal.
@immutable
class _Stages {
  const _Stages({
    required this.clear,
    required this.clearCurve,
    required this.hold,
    required this.reveal,
    required this.revealCurve,
  });

  final Duration clear, hold, reveal;
  final Curve clearCurve, revealCurve;

  Duration get total => clear + hold + reveal;
}

/// The content of one step, moving as its [controller] says (motion-primitives.md,
/// AuraStepTransition > Rendering).
///
/// The box resizes over `durSlow` on `assistantEaseInOut`, top-centre aligned, so the surface starts
/// and lands at rest. Inside it the content fades with the controller's visibility, lifting 6 px
/// as it leaves and rising 6 px as it arrives. While a change runs it takes no input and is
/// hidden from assistive technology. [AuraStepTransition.sliver] only fades, and does not
/// resize: a sliver owns its extent.
class AuraStepTransition extends StatelessWidget {
  const AuraStepTransition({super.key, required this.controller, required this.child}) : _sliver = false;

  /// For lazy sliver content.
  const AuraStepTransition.sliver({super.key, required this.controller, required Widget sliver})
    : child = sliver,
      _sliver = true;

  final AuraStepTransitionController controller;

  /// The step's content, a box (or a sliver for [AuraStepTransition.sliver]). Its key must
  /// change with the step.
  final Widget child;

  final bool _sliver;

  @override
  Widget build(BuildContext context) {
    if (_sliver) {
      return ListenableBuilder(
        listenable: controller,
        child: child,
        builder: (BuildContext context, Widget? child) {
          final bool busy = controller.isTransitioning;
          return SliverIgnorePointer(
            ignoring: busy,
            sliver: SliverSemantics(
              excludeSemantics: busy,
              sliver: SliverOpacity(opacity: controller.visibility, sliver: child),
            ),
          );
        },
      );
    }
    final AuraMotion motion = context.aura.motion;
    final double travel = motion.stepTravel;
    final Widget content = ListenableBuilder(
      listenable: controller,
      child: child,
      builder: (BuildContext context, Widget? child) {
        final double shown = controller.visibility;
        final bool busy = controller.isTransitioning;
        return IgnorePointer(
          ignoring: busy,
          child: ExcludeSemantics(
            excluding: busy,
            child: Opacity(
              opacity: shown,
              child: Transform.translate(
                offset: Offset(0, travel * (1 - shown) * (controller.isLeaving ? -1 : 1)),
                child: child,
              ),
            ),
          ),
        );
      },
    );
    // Reduced motion: the box takes its new size at once. (An animated size cannot run for no
    // time: it would re-dirty its own layout.)
    if (MediaQuery.maybeDisableAnimationsOf(context) ?? false) return content;
    return AnimatedSize(
      alignment: Alignment.topCenter,
      duration: motion.durSlow,
      curve: motion.assistantEaseInOut,
      // The box only resizes while its content is hidden, and the lift must not be cut off.
      clipBehavior: Clip.none,
      child: content,
    );
  }
}

// ---------------------------------------------------------------------------------------------
// AuraRoute

/// A pushed, full-screen destination (motion-primitives.md, AuraRoute).
///
/// It enters from the trailing edge over `routeEnter`, travelling `routeTravel` and fading in on
/// `decelerate`, and leaves the same way over `routeExit` on `accelerate`. Under reduced motion
/// it only fades. The page is `surfaces.paper`, inside the safe area: a top bar with a back
/// chevron that pops the route and the [title], then the body [builder] returns, which fills the
/// rest and scrolls itself.
///
/// Use it for a full-screen destination; for one record, or a decision about the current place,
/// use a sheet.
class AuraRoute<T> extends PageRoute<T> {
  AuraRoute({required this.title, required this.builder, this.backSemanticsLabel = 'Back', super.settings})
    : assert(title.trim().isNotEmpty, 'AuraRoute needs a title.'),
      assert(backSemanticsLabel.trim().isNotEmpty, 'AuraRoute needs a back label.');

  /// One line in the top bar, cut short with an ellipsis; announced as a heading.
  final String title;

  /// What screen readers call the back chevron.
  final String backSemanticsLabel;

  /// The body below the bar: its own scroll, sections and actions.
  final WidgetBuilder builder;

  AuraMotion get _motion {
    final BuildContext? context = navigator?.context;
    return context == null ? const AuraMotion() : _motionOf(context);
  }

  @override
  Duration get transitionDuration => _motion.routeEnter;

  @override
  Duration get reverseTransitionDuration => _motion.routeExit;

  @override
  Color? get barrierColor => null;

  @override
  String? get barrierLabel => null;

  @override
  bool get maintainState => true;

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondaryAnimation) =>
      _RoutePage(
        title: title,
        backSemanticsLabel: backSemanticsLabel,
        body: Builder(builder: builder),
      );

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) => _RouteTransition(progress: animation, child: child);
}

/// The route's travel and fade (motion-primitives.md, AuraRoute > Transition).
class _RouteTransition extends StatefulWidget {
  const _RouteTransition({required this.progress, required this.child});

  final Animation<double> progress;
  final Widget child;

  @override
  State<_RouteTransition> createState() => _RouteTransitionState();
}

class _RouteTransitionState extends State<_RouteTransition> {
  CurvedAnimation? _p;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _p ??= _curve();
  }

  @override
  void didUpdateWidget(_RouteTransition oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.progress != oldWidget.progress) {
      _p?.dispose();
      _p = _curve();
    }
  }

  // The reverse runs the clock backwards; flipped, the exit accelerates in time as the curve is
  // written, starting gently and leaving fast.
  CurvedAnimation _curve() {
    final AuraMotion motion = context.aura.motion;
    return CurvedAnimation(
      parent: widget.progress,
      curve: motion.decelerate,
      reverseCurve: motion.accelerate.flipped,
    );
  }

  @override
  void dispose() {
    _p?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final Animation<double> p = _p!;
    final double travel = context.aura.motion.routeTravel;
    // From the trailing edge: the right in left-to-right, the left in right-to-left.
    final double toward = Directionality.of(context) == TextDirection.rtl ? -1 : 1;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return AnimatedBuilder(
      animation: p,
      child: widget.child,
      builder: (BuildContext context, Widget? child) {
        final double shown = p.value;
        return Opacity(
          opacity: shown,
          child: Transform.translate(
            offset: Offset(reduceMotion ? 0 : travel * (1 - shown) * toward, 0),
            child: child,
          ),
        );
      },
    );
  }
}

/// The route's page: paper, the top bar and the caller's body (motion-primitives.md, AuraRoute >
/// Surface).
class _RoutePage extends StatelessWidget {
  const _RoutePage({required this.title, required this.backSemanticsLabel, required this.body});

  final String title;
  final String backSemanticsLabel;
  final Widget body;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color paper = aura.colors.surfaces.paper;
    BoxDecoration ground(bool drawn) => drawn ? BoxDecoration(color: paper) : const BoxDecoration();

    return AnnotatedRegion<SystemUiOverlayStyle>(
      // The status bar's icons follow the theme: dark on light.
      value: aura.brightness == Brightness.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      child: AuraPart.around(
        id: 'surface',
        builder: (BuildContext context, bool drawn, Widget child) =>
            DecoratedBox(decoration: ground(drawn), child: child),
        child: SafeArea(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              AuraPart.around(
                id: 'top-bar',
                builder: (BuildContext context, bool drawn, Widget child) =>
                    DecoratedBox(decoration: ground(drawn), child: child),
                child: ConstrainedBox(
                  constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
                  child: Padding(
                    padding: EdgeInsetsDirectional.only(end: aura.spacing.padScreen),
                    child: Row(
                      children: <Widget>[
                        _Back(label: backSemanticsLabel),
                        SizedBox(width: aura.spacing.s1),
                        Expanded(
                          child: AuraPart(
                            id: 'title',
                            child: Semantics(
                              header: true,
                              child: Text(
                                title,
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: aura.typography.barTitle(color: aura.colors.ink.primary),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
              Expanded(
                child: AuraPart(id: 'body', child: body),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// The back chevron: a tinted pressable in a 48 tap area that pops the route, and a keyboard
/// stop with a ring.
class _Back extends StatelessWidget {
  const _Back({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    // Round, so the wash and the ring sit round the glyph rather than in a square.
    final BorderRadius round = BorderRadius.circular(aura.radii.pill);
    void pop() => unawaited(Navigator.maybePop(context));
    return AuraPart.around(
      id: 'back',
      child: AuraPressable(
        onTap: pop,
        borderRadius: round,
        semanticLabel: label,
        child: AuraPart(
          id: 'chevron',
          child: AuraIcon(name: AuraIconName.chevronLeft, size: _backChevron),
        ),
      ),
    );
  }
}
