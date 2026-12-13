part of 'screen.dart';

/// The page swipe (screen.md, Pinned rail: Page swipe): a sideways drag on the children steps the
/// pinned rail by one item, and the new page slides in from the side the swipe came from.
///
/// The swipe area is always built, on or off, so turning [AuraScreen.pageSwipe] on or off never
/// rebuilds the page from nothing.
mixin _PageSwipe on State<AuraScreen>, TickerProvider {
  /// The rail the swipe steps, once it registers with the screen.
  AuraPinnedStepper? _stepper;

  /// How far the page sits to the side, in logical pixels, positive to the right.
  final ValueNotifier<double> _shift = ValueNotifier<double>(0);

  /// Eases the page home after a swipe; made on the first one.
  AnimationController? _slide;
  double _slideFrom = 0;
  Curve _slideCurve = Curves.linear;

  /// The sideways travel of the drag in progress, positive to the right.
  double _travel = 0;

  // Read at each build, for the gesture callbacks.
  TextDirection _direction = TextDirection.ltr;
  double _edge = 0;
  double _rubberLimit = 0;

  /// Reads what the swipe needs from the theme and the surroundings.
  void readSwipeMetrics(BuildContext context, AuraThemeData aura) {
    _direction = Directionality.of(context);
    final EdgeInsets safe = MediaQuery.paddingOf(context);
    // The back-gesture edge: `s5`, or the safe area's start inset where that is wider.
    _edge = math.max(aura.spacing.s5, _direction == TextDirection.ltr ? safe.left : safe.right);
    _rubberLimit = aura.affordance.touchTarget;
  }

  /// [content] under the swipe, shifted by it.
  Widget swipeArea(Widget content) => RawGestureDetector(
    gestures: widget.pageSwipe
        ? <Type, GestureRecognizerFactory>{
            _PageSwipeRecognizer: GestureRecognizerFactoryWithHandlers<_PageSwipeRecognizer>(
              () => _PageSwipeRecognizer(debugOwner: this),
              (_PageSwipeRecognizer recognizer) => recognizer
                ..startsClear = _startsClear
                ..onStart = _swipeStart
                ..onUpdate = _swipeUpdate
                ..onEnd = _swipeEnd
                ..onCancel = _swipeCancel,
            ),
          }
        : const <Type, GestureRecognizerFactory>{},
    child: ValueListenableBuilder<double>(
      valueListenable: _shift,
      builder: (BuildContext context, double shift, Widget? child) => ClipRect(
        clipBehavior: shift == 0 ? Clip.none : Clip.hardEdge,
        child: Transform.translate(offset: Offset(shift, 0), child: child),
      ),
      child: content,
    ),
  );

  /// A drag that starts on the back-gesture edge is left to the system.
  bool _startsClear(Offset local) {
    final double width = context.size?.width ?? 0;
    final double fromStart = _direction == TextDirection.rtl ? width - local.dx : local.dx;
    return fromStart > _edge;
  }

  void _swipeStart(DragStartDetails details) {
    _slide?.stop();
    _travel = 0;
    _shift.value = 0;
  }

  void _swipeUpdate(DragUpdateDetails details) {
    _travel += details.primaryDelta ?? details.delta.dx;
    _shift.value = _follow(_travel);
  }

  /// The page follows the finger 1:1 toward a neighbour; at an end it resists.
  double _follow(double travel) {
    final int step = auraPinnedStepFor(travel, _direction);
    if (step != 0 && (_stepper?.canStep(step) ?? false)) return travel;
    return travel.sign * auraPinnedRubberBand(travel.abs(), _rubberLimit);
  }

  void _swipeEnd(DragEndDetails details) {
    final double travel = _travel;
    _travel = 0;
    final double velocity = details.primaryVelocity ?? details.velocity.pixelsPerSecond.dx;
    final int step = auraPinnedStepFor(travel, _direction);
    final AuraPinnedStepper? stepper = _stepper;
    // Far enough, or flicked fast enough the same way, and there is a neighbour that way.
    final bool commit =
        step != 0 &&
        stepper != null &&
        stepper.canStep(step) &&
        (travel.abs() > auraPinnedCommitDistance || velocity * travel.sign > auraPinnedFlickVelocity);
    if (!commit) {
      _slideHome(from: _shift.value);
      return;
    }
    stepper.step(step);
    // The new page starts where the neighbour would have been, following the finger.
    final double width = context.size?.width ?? 0;
    _slideHome(from: -travel.sign * math.max(0, width - travel.abs()));
  }

  void _swipeCancel() {
    _travel = 0;
    _slideHome(from: _shift.value);
  }

  /// Eases the page from [from] to rest, over `durBase` with `decelerate`; at once under reduced
  /// motion.
  void _slideHome({required double from}) {
    if (from == 0 || MediaQuery.disableAnimationsOf(context)) {
      _slide?.stop();
      _shift.value = 0;
      return;
    }
    final AuraMotion motion = context.aura.motion;
    _slideFrom = from;
    _slideCurve = motion.decelerate;
    _shift.value = from;
    (_slide ??= AnimationController(vsync: this)..addListener(_onSlide))
      ..duration = motion.durBase
      ..forward(from: 0);
  }

  void _onSlide() => _shift.value = _slideFrom * (1 - _slideCurve.transform(_slide!.value));

  @override
  void dispose() {
    _slide?.dispose();
    _shift.dispose();
    super.dispose();
  }
}

/// A horizontal drag that does not claim pointers landing on the back-gesture edge.
///
/// Its travel counts from where the finger landed, so the commit distance is the finger's own and
/// the page catches up with the finger as the drag is claimed.
class _PageSwipeRecognizer extends HorizontalDragGestureRecognizer {
  _PageSwipeRecognizer({super.debugOwner}) {
    dragStartBehavior = DragStartBehavior.down;
  }

  /// Whether a pointer landing at this local position may start a swipe.
  bool Function(Offset local)? startsClear;

  @override
  bool isPointerAllowed(PointerEvent event) =>
      super.isPointerAllowed(event) && (startsClear?.call(event.localPosition) ?? true);
}
