// The toast stack: one per overlay, with its queue, placement, timing and dismissal
// (toast.md, Layout & behaviour; Motion). Not exported: apps reach it through showAuraToast.
import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../banner/banner.dart';
import '../icon/icon.dart';
import 'toast.dart';
import 'toast_obstruction.dart';

/// At most this many on screen, both placements together (toast.md, Stacking and queue).
const int _maxVisible = 3;

/// The default hold, and the hold with an action (toast.md, Timing).
const Duration _hold = Duration(seconds: 5);
const Duration _holdWithAction = Duration(seconds: 8);

/// Enter: overshoots and settles (toast.md, Motion).
const Duration _enterDuration = Duration(milliseconds: 260);
const Cubic _enterCurve = Cubic(0.34, 1.32, 0.48, 1);

/// A drag let go short of dismissing springs back on this (toast.md, Motion).
const Curve _dragBackCurve = Curves.easeOutBack;

/// Enter scales up from this (toast.md, Motion).
const double _enterScale = 0.97;

/// Exit: opacity only, linear (toast.md, Motion).
const Duration _exitDuration = Duration(milliseconds: 140);

/// Reflow: the departed toast's slot closing, and the stack's base moving (toast.md, Motion).
const Cubic _reflowCurve = Cubic(0.22, 1, 0.36, 1);

/// A swipe toward the edge commits at this much drag (toast.md, Dismissal).
const double _swipeCommit = 40;

/// Dragging away from the edge moves the toast by this share of the finger (toast.md, Dismissal).
const double _rubberBand = 0.28;

/// How finely the hold clock counts, so it can pause and resume where it was. Not in the spec.
const Duration _clockTick = Duration(milliseconds: 100);

bool _blank(String? s) => s == null || s.trim().isEmpty;

/// What one toast shows and how it behaves; replaced whole by an update.
@immutable
class ToastContent {
  const ToastContent({
    required this.message,
    this.tone = AuraBannerTone.neutral,
    this.icon,
    this.hideIcon = false,
    this.working = false,
    this.actionLabel,
    this.onAction,
    this.onTap,
    this.semanticLabel,
    this.persistent = false,
    this.duration,
    this.closeSemanticLabel,
  });

  final String message;
  final AuraBannerTone tone;
  final AuraIconName? icon;
  final bool hideIcon;
  final bool working;
  final String? actionLabel;
  final VoidCallback? onAction;
  final VoidCallback? onTap;
  final String? semanticLabel;
  final bool persistent;
  final Duration? duration;
  final String? closeSemanticLabel;

  /// How long it holds; null holds until it is dismissed (toast.md, Timing).
  Duration? get hold => persistent || working ? null : duration ?? (actionLabel != null ? _holdWithAction : _hold);

  /// The first rule this breaks, or null (toast.md, API: Rules).
  String? get problem {
    if ((actionLabel == null) != (onAction == null)) return 'actionLabel and onAction are given together';
    if (onTap != null && actionLabel != null) return 'onTap and the action are exclusive';
    if (onTap != null && _blank(semanticLabel)) return 'onTap needs a non-empty semanticLabel';
    if (persistent && _blank(closeSemanticLabel)) return 'persistent needs a non-empty closeSemanticLabel';
    return null;
  }
}

/// One toast request: its content, where it goes, and how it ends.
class ToastRequest {
  ToastRequest({required this._content, required this.placement, required this.edgeInset, this.onDismissed});

  final AuraToastPlacement placement;
  final double edgeInset;
  final ValueChanged<AuraToastDismissReason>? onDismissed;

  ToastContent get content => _content;
  ToastContent _content;

  /// Counts updates; each one restarts the hold.
  int get revision => _revision;
  int _revision = 0;

  ToastHost? _host;
  final Completer<AuraToastDismissReason> _done = Completer<AuraToastDismissReason>();

  /// The reason, latched when it starts to leave.
  AuraToastDismissReason? _latched;

  /// Faded out: its slot may still be closing, but it no longer counts as on screen.
  bool _gone = false;

  /// The on-screen item that draws it.
  VoidCallback? _listener;

  bool get isActive => _latched == null && !_done.isCompleted;

  Future<AuraToastDismissReason> get dismissed => _done.future;

  void update(ToastContent next) {
    _content = next;
    _revision++;
    _listener?.call();
  }

  void dismiss(AuraToastDismissReason reason) {
    final ToastHost? host = _host;
    if (host != null) {
      host.dismiss(this, reason);
    } else {
      _resolve(reason);
    }
  }

  void _resolve(AuraToastDismissReason reason) {
    if (_done.isCompleted) return;
    _latched ??= reason;
    final AuraToastDismissReason why = _latched!;
    _done.complete(why);
    final ValueChanged<AuraToastDismissReason>? then = onDismissed;
    if (then != null) _done.future.then(then);
  }
}

/// The stack of one overlay: the queue, what is on screen, and the overlay entry that draws it.
class ToastHost {
  ToastHost._(this.overlay);

  static final Expando<ToastHost> _hosts = Expando<ToastHost>('AuraToast stacks');

  /// The one stack of [overlay].
  static ToastHost of(OverlayState overlay) => _hosts[overlay] ??= ToastHost._(overlay);

  final OverlayState overlay;

  final List<ToastRequest> _queue = <ToastRequest>[];

  /// On screen, oldest first: entering, holding, leaving, and gone ones whose slot is closing.
  final List<ToastRequest> _shown = <ToastRequest>[];

  OverlayEntry? _entry;
  _ToastLayerState? _layer;

  /// The overlay was torn down; nothing more is shown here.
  bool _dead = false;

  int get _visible => _shown.where((ToastRequest r) => !r._gone).length;

  void show(ToastRequest request) {
    request._host = this;
    if (_dead || !overlay.mounted) {
      request._resolve(AuraToastDismissReason.overlayDisposed);
      return;
    }
    _queue.add(request);
    // Inserting into the overlay while a frame is being built is not allowed: wait for its end.
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.persistentCallbacks) {
      SchedulerBinding.instance.addPostFrameCallback((_) => _admit(), debugLabel: 'AuraToast.admit');
    } else {
      _admit();
    }
  }

  /// Brings waiting toasts on, oldest first, while there is a slot and the room to show it
  /// (toast.md, Stacking and queue). Strict head of line: nothing overtakes the first in line.
  void _admit() {
    if (_dead || _queue.isEmpty) return;
    if (!overlay.mounted) {
      _teardown();
      return;
    }
    var admitted = false;
    while (_queue.isNotEmpty && _visible < _maxVisible && (_visible == 0 || (_layer?._hasRoom ?? true))) {
      _shown.add(_queue.removeAt(0));
      admitted = true;
    }
    if (!admitted) return;
    if (_entry == null) {
      // Kept built when covered, so the stack outlives an opaque entry inserted above it. A
      // navigator rearranging its routes leaves entries it does not own on top.
      late final OverlayEntry entry;
      entry = OverlayEntry(
        builder: (BuildContext _) => _ToastLayer(host: this, entry: entry),
        maintainState: true,
      );
      _entry = entry;
      overlay.insert(entry);
    } else {
      _layer?._refresh();
    }
  }

  void dismiss(ToastRequest request, AuraToastDismissReason reason) {
    if (!request.isActive) return;
    if (_queue.remove(request)) {
      request._resolve(reason);
      return;
    }
    request._latched = reason;
    if (_shown.contains(request)) {
      // Its item starts the exit; the request resolves when it has faded.
      request._listener?.call();
    } else {
      request._resolve(reason);
    }
  }

  /// [request] has faded out: it resolves and frees its slot. The next in line enters a frame
  /// later, so the reflow reads apart from the arrival.
  void _exited(ToastRequest request) {
    request._gone = true;
    request._resolve(request._latched ?? AuraToastDismissReason.programmatic);
    SchedulerBinding.instance.addPostFrameCallback((_) => _admit(), debugLabel: 'AuraToast.next');
    SchedulerBinding.instance.scheduleFrame();
  }

  /// [request]'s slot has closed.
  void _removed(ToastRequest request) {
    request._listener = null;
    _shown.remove(request);
    if (_shown.isEmpty && _queue.isEmpty) {
      final OverlayEntry? entry = _entry;
      _entry = null;
      if (entry != null) {
        entry.remove();
        entry.dispose();
      }
    } else {
      _layer?._refresh();
    }
  }

  void _layerDisposed(_ToastLayerState layer) {
    if (_layer == layer) _layer = null;
    // The host forgets an entry before removing it; a layer that goes while its entry is still
    // the current one went with its overlay.
    if (_entry != null && identical(layer.widget.entry, _entry)) _teardown();
  }

  void _teardown() {
    _dead = true;
    _entry = null;
    final List<ToastRequest> all = <ToastRequest>[..._queue, ..._shown];
    _queue.clear();
    _shown.clear();
    for (final ToastRequest request in all) {
      request._listener = null;
      request._resolve(AuraToastDismissReason.overlayDisposed);
    }
  }
}

/// The overlay entry's content: the bottom and the top stacks, placed clear of the keyboard,
/// the safe areas, the bottom surfaces and a focused field (toast.md, Placement and clearance).
class _ToastLayer extends StatefulWidget {
  const _ToastLayer({required this.host, required this.entry});

  final ToastHost host;

  /// The entry this layer is drawn in.
  final OverlayEntry entry;

  @override
  State<_ToastLayer> createState() => _ToastLayerState();
}

class _ToastLayerState extends State<_ToastLayer> {
  final GlobalKey _bottomStack = GlobalKey(debugLabel: 'AuraToast bottom stack');
  final GlobalKey _topStack = GlobalKey(debugLabel: 'AuraToast top stack');

  /// What the bottom stack must clear besides the keyboard: the highest bottom surface, and a
  /// focused field the stack would cover. Measured after each frame.
  double _obstruction = 0;
  double _field = 0;

  bool _measurePending = false;

  ToastHost get _host => widget.host;

  /// Whether one more toast may come on: the space guard (toast.md, Stacking and queue).
  bool _hasRoom = true;

  @override
  void initState() {
    super.initState();
    _host._layer = this;
    ToastObstructions.instance.addListener(_scheduleMeasure);
    _scheduleMeasure();
  }

  @override
  void dispose() {
    ToastObstructions.instance.removeListener(_scheduleMeasure);
    _host._layerDisposed(this);
    super.dispose();
  }

  void _refresh() {
    if (!mounted) return;
    setState(() {});
    _scheduleMeasure();
  }

  void _scheduleMeasure() {
    if (_measurePending) return;
    _measurePending = true;
    SchedulerBinding.instance.addPostFrameCallback(_measure, debugLabel: 'AuraToast.measure');
  }

  double _base(MediaQueryData media) =>
      math.max(media.viewInsets.bottom + media.padding.bottom, math.max(_obstruction, _field));

  /// Reads what the stack must clear. Runs after each frame while toasts are up; it schedules
  /// no frames of its own, so a still screen costs nothing.
  void _measure(Duration _) {
    _measurePending = false;
    if (!mounted || _host._shown.isEmpty) return;
    final RenderObject? overlayBox = _host.overlay.context.findRenderObject();
    if (overlayBox is! RenderBox || !overlayBox.hasSize) {
      _scheduleMeasure();
      return;
    }
    final MediaQueryData media = MediaQuery.of(context);
    final double gap = context.aura.spacing.s2;
    final double height = overlayBox.size.height;

    double obstruction = 0;
    for (final RenderBox box in ToastObstructions.instance.boxes) {
      final Rect? rect = _within(box, overlayBox);
      if (rect != null) obstruction = math.max(obstruction, height - rect.top);
    }
    obstruction = obstruction.clamp(0, height);

    double stackHeight(GlobalKey key) {
      final double h = key.currentContext?.size?.height ?? 0;
      return math.max(0, h - gap);
    }

    final double bottomHeight = stackHeight(_bottomStack);
    final double topHeight = stackHeight(_topStack);

    // A focused field under the stack, with the keyboard up: rise above it if the lifted stack
    // still fits; otherwise leave it.
    double field = 0;
    final double keyboard = media.viewInsets.bottom;
    if (keyboard > 0 && bottomHeight > 0) {
      final BuildContext? focused = FocusManager.instance.primaryFocus?.context;
      final RenderObject? focusedBox = focused?.findRenderObject();
      final Rect? rect = focused != null && _isField(focused) && focusedBox is RenderBox
          ? _within(focusedBox, overlayBox)
          : null;
      if (rect != null) {
        final double base = math.max(keyboard + media.padding.bottom, obstruction);
        final double stackBottom = height - base - gap - _edgeInset(AuraToastPlacement.bottom);
        final double stackTop = stackBottom - bottomHeight;
        final double extent = height - rect.top;
        final bool overlaps = rect.bottom > stackTop && rect.top < stackBottom;
        final bool fits = extent + gap + bottomHeight <= height - media.padding.top;
        if (overlaps && fits) field = extent;
      }
    }

    final double base = math.max(keyboard + media.padding.bottom, math.max(obstruction, field));
    _hasRoom = topHeight + bottomHeight <= height - media.padding.top - base - context.aura.spacing.s4;
    if (obstruction != _obstruction || field != _field) {
      setState(() {
        _obstruction = obstruction;
        _field = field;
      });
    }
    _host._admit();
    _scheduleMeasure();
  }

  /// [box]'s bounds in [overlay]'s coordinates, if it is laid out inside it.
  static Rect? _within(RenderBox box, RenderBox overlay) {
    if (!box.attached || !box.hasSize) return null;
    RenderObject? node = box.parent;
    while (node != null && node != overlay) {
      node = node.parent;
    }
    if (node == null) return null;
    return MatrixUtils.transformRect(box.getTransformTo(overlay), Offset.zero & box.size);
  }

  static bool _isField(BuildContext context) =>
      context.widget is EditableText || context.findAncestorWidgetOfExactType<EditableText>() != null;

  /// The largest edge inset among the visible toasts at [placement]; added to the base.
  double _edgeInset(AuraToastPlacement placement) {
    double inset = 0;
    for (final ToastRequest r in _host._shown) {
      if (r.placement == placement && !r._gone) inset = math.max(inset, r.edgeInset);
    }
    return inset;
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final MediaQueryData media = MediaQuery.of(context);
    final Duration reflow = media.disableAnimations ? Duration.zero : aura.motion.durMedium;
    final List<ToastRequest> bottom = <ToastRequest>[
      for (final ToastRequest r in _host._shown)
        if (r.placement == AuraToastPlacement.bottom) r,
    ];
    final List<ToastRequest> top = <ToastRequest>[
      for (final ToastRequest r in _host._shown)
        if (r.placement == AuraToastPlacement.top) r,
    ];
    final double side = aura.spacing.s4;

    // Oldest nearest its edge, newer ones inward; each slot carries its gap on the edge side.
    return Stack(
      children: <Widget>[
        if (bottom.isNotEmpty)
          AnimatedPositionedDirectional(
            duration: reflow,
            curve: _reflowCurve,
            start: side,
            end: side,
            bottom: _base(media) + _edgeInset(AuraToastPlacement.bottom),
            child: Column(
              key: _bottomStack,
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              verticalDirection: VerticalDirection.up,
              children: <Widget>[
                for (final ToastRequest r in bottom) _ToastItem(key: ObjectKey(r), request: r, host: _host),
              ],
            ),
          ),
        if (top.isNotEmpty)
          AnimatedPositionedDirectional(
            duration: reflow,
            curve: _reflowCurve,
            start: side,
            end: side,
            top: media.padding.top + _edgeInset(AuraToastPlacement.top),
            child: Column(
              key: _topStack,
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                for (final ToastRequest r in top) _ToastItem(key: ObjectKey(r), request: r, host: _host),
              ],
            ),
          ),
      ],
    );
  }
}

/// One toast on screen: its entrance, hold, swipe and exit, and its slot closing after it.
class _ToastItem extends StatefulWidget {
  const _ToastItem({super.key, required this.request, required this.host});

  final ToastRequest request;
  final ToastHost host;

  @override
  State<_ToastItem> createState() => _ToastItemState();
}

class _ToastItemState extends State<_ToastItem> with TickerProviderStateMixin {
  late final AnimationController _enter = AnimationController(vsync: this);

  /// 0 to 1 as it fades out.
  late final AnimationController _exit = AnimationController(vsync: this);

  /// 0 to 1 as its slot closes.
  late final AnimationController _slot = AnimationController(vsync: this);

  /// The drawn drag offset toward the edge (negative: away from it).
  late final AnimationController _drag = AnimationController.unbounded(vsync: this);

  /// The finger's travel toward the edge, before any rubber-banding.
  double _pulled = 0;

  int _pointers = 0;
  Timer? _clock;

  /// What is left of the hold; null holds until dismissed.
  Duration? _left;

  int _revision = -1;
  bool _started = false;
  bool _leaving = false;

  ToastRequest get _request => widget.request;
  bool get _atBottom => _request.placement == AuraToastPlacement.bottom;
  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void initState() {
    super.initState();
    _request._listener = _onRequest;
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _enter.animateTo(
      1,
      duration: _reduceMotion ? context.aura.motion.durFast : _enterDuration,
      curve: Curves.linear,
    );
    _restartClock();
    if (_request._latched != null) _leave();
  }

  @override
  void dispose() {
    _clock?.cancel();
    if (_request._listener == _onRequest) _request._listener = null;
    _enter.dispose();
    _exit.dispose();
    _slot.dispose();
    _drag.dispose();
    super.dispose();
  }

  void _onRequest() {
    if (!mounted) return;
    if (_request._latched != null) {
      if (!_leaving) _leave();
    } else if (_request.revision != _revision) {
      _restartClock();
    }
    setState(() {});
  }

  void _restartClock() {
    _revision = _request.revision;
    _clock?.cancel();
    _clock = null;
    _left = _request.content.hold;
    _runClock();
  }

  void _runClock() {
    if (_clock != null || _left == null || _pointers > 0 || _leaving) return;
    _clock = Timer.periodic(_clockTick, (Timer clock) {
      _left = _left! - _clockTick;
      if (_left! > Duration.zero) return;
      clock.cancel();
      _clock = null;
      widget.host.dismiss(_request, AuraToastDismissReason.timeout);
    });
  }

  void _pauseClock() {
    _clock?.cancel();
    _clock = null;
  }

  void _pointerDown(PointerDownEvent _) {
    _pointers++;
    _pauseClock();
  }

  void _pointerUp(PointerEvent _) {
    _pointers = math.max(0, _pointers - 1);
    if (_pointers == 0) _runClock();
  }

  void _leave() {
    _leaving = true;
    _pauseClock();
    _exit.animateTo(1, duration: _exitDuration, curve: Curves.linear).whenCompleteOrCancel(_faded);
  }

  void _faded() {
    if (!mounted || _exit.value < 1) return;
    widget.host._exited(_request);
    if (_reduceMotion) {
      // Removed at once: no animated reflow.
      widget.host._removed(_request);
      return;
    }
    _slot
        .animateTo(1, duration: context.aura.motion.durMedium, curve: Curves.linear)
        .whenCompleteOrCancel(() {
          if (mounted && _slot.value == 1) widget.host._removed(_request);
        });
  }

  void _action() {
    if (!_request.isActive) return;
    final VoidCallback? run = _request.content.onAction;
    // Latched first: it leaves as `action` even if the callback throws or dismisses it itself.
    widget.host.dismiss(_request, AuraToastDismissReason.action);
    run?.call();
  }

  void _close() => widget.host.dismiss(_request, AuraToastDismissReason.close);

  void _dragStart(DragStartDetails _) {
    _drag.stop();
    final double shown = _drag.value;
    _pulled = shown >= 0 ? shown : shown / _rubberBand;
  }

  void _dragUpdate(DragUpdateDetails details) {
    _pulled += _atBottom ? details.delta.dy : -details.delta.dy;
    _drag.value = _pulled >= 0 ? _pulled : _pulled * _rubberBand;
  }

  void _dragEnd(DragEndDetails _) {
    if (_pulled >= _swipeCommit) {
      widget.host.dismiss(_request, AuraToastDismissReason.swipe);
      return;
    }
    _springBack();
  }

  void _springBack() {
    _pulled = 0;
    if (_reduceMotion) {
      _drag.value = 0;
    } else {
      _drag.animateTo(0, duration: context.aura.motion.durMedium, curve: _dragBackCurve);
    }
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool reduceMotion = _reduceMotion;
    final ToastContent c = _request.content;
    final double toEdge = _atBottom ? 1 : -1;
    final double gap = aura.spacing.s2;

    final Widget toast = Listener(
      onPointerDown: _pointerDown,
      onPointerUp: _pointerUp,
      onPointerCancel: _pointerUp,
      child: GestureDetector(
        onVerticalDragStart: _dragStart,
        onVerticalDragUpdate: _dragUpdate,
        onVerticalDragEnd: _dragEnd,
        onVerticalDragCancel: _springBack,
        child: AuraToast(
          message: c.message,
          tone: c.tone,
          icon: c.icon,
          hideIcon: c.hideIcon,
          working: c.working,
          actionLabel: c.actionLabel,
          onAction: c.onAction == null ? null : _action,
          showClose: c.persistent,
          closeSemanticLabel: c.closeSemanticLabel,
          onClose: _close,
          onTap: c.onTap,
          semanticLabel: c.semanticLabel,
        ),
      ),
    );

    return AnimatedBuilder(
      animation: Listenable.merge(<Listenable>[_enter, _exit, _slot, _drag]),
      child: IgnorePointer(
        ignoring: _leaving,
        child: ExcludeSemantics(excluding: _leaving, child: toast),
      ),
      builder: (BuildContext context, Widget? child) {
        final double t = (reduceMotion ? aura.motion.easeOut : _enterCurve).transform(_enter.value);
        final double opacity = t.clamp(0.0, 1.0) * (1 - _exit.value);
        final double rise = reduceMotion ? 0 : (1 - t) * aura.motion.rise * toEdge;
        final double scale = reduceMotion ? 1 : _enterScale + (1 - _enterScale) * t;
        final Widget shown = Transform.translate(
          offset: Offset(0, _drag.value * toEdge + rise),
          child: Transform.scale(
            scale: scale,
            child: Opacity(opacity: opacity, alwaysIncludeSemantics: true, child: child),
          ),
        );
        // The slot (the toast and its gap to the edge side) closes toward the edge.
        return Align(
          alignment: _atBottom ? Alignment.bottomCenter : Alignment.topCenter,
          heightFactor: 1 - _reflowCurve.transform(_slot.value),
          child: Padding(
            padding: EdgeInsets.only(bottom: _atBottom ? gap : 0, top: _atBottom ? 0 : gap),
            child: shown,
          ),
        );
      },
    );
  }
}
