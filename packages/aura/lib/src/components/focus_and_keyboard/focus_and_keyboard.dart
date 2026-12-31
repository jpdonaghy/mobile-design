import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/aura_theme.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';

export 'escape_dismiss.dart';
export 'group_keys.dart';
export 'row_focus.dart';

/// The keys that activate a focused control (focus-and-keyboard.md, Activation keys).
final Set<LogicalKeyboardKey> _activationKeys = <LogicalKeyboardKey>{
  LogicalKeyboardKey.enter,
  LogicalKeyboardKey.numpadEnter,
  LogicalKeyboardKey.space,
};

/// The keys that are held with a click or a tap.
final Set<LogicalKeyboardKey> _modifierKeys = <LogicalKeyboardKey>{
  LogicalKeyboardKey.shiftLeft,
  LogicalKeyboardKey.shiftRight,
  LogicalKeyboardKey.controlLeft,
  LogicalKeyboardKey.controlRight,
  LogicalKeyboardKey.altLeft,
  LogicalKeyboardKey.altRight,
  LogicalKeyboardKey.metaLeft,
  LogicalKeyboardKey.metaRight,
  LogicalKeyboardKey.capsLock,
  LogicalKeyboardKey.fn,
};

/// When keyboard focus is drawn (focus-and-keyboard.md, When focus is shown): after a key, never
/// after a tap or a click, and never before anything was pressed. The framework's own highlight
/// mode counts a mouse as a keyboard and starts in keyboard mode on a desktop, so a click that
/// opened a menu would draw focus on its first row; this keeps its own record of the last input.
///
/// [AuraFocusable] reads it for you. A control that paints its own focus (the glass lenses) reads
/// [shown] with its own `hasFocus`, and listens for the change.
abstract final class AuraKeyboardFocus {
  static final _Changed _changed = _Changed();
  static bool _key = false;
  static int _listeners = 0;

  /// Whether a control that has focus should draw it now. A test may hold it on with the
  /// framework's `alwaysTraditional` strategy (`showKeyboardFocus` in the test support).
  static bool get shown {
    final FocusManager manager = FocusManager.instance;
    return manager.highlightStrategy == FocusHighlightStrategy.alwaysTraditional ||
        manager.highlightMode == FocusHighlightMode.traditional && _key;
  }

  /// Calls [listener] whenever [shown] may have changed. It watches the keyboard and the pointer
  /// only while something listens, so nothing outlives the tree.
  static void addListener(VoidCallback listener) {
    if (_listeners++ == 0) {
      _key = false;
      HardwareKeyboard.instance.addHandler(_onKey);
      GestureBinding.instance.pointerRouter.addGlobalRoute(_onPointer);
      FocusManager.instance.addHighlightModeListener(_onMode);
    }
    _changed.addListener(listener);
  }

  static void removeListener(VoidCallback listener) {
    _changed.removeListener(listener);
    if (--_listeners == 0) {
      HardwareKeyboard.instance.removeHandler(_onKey);
      GestureBinding.instance.pointerRouter.removeGlobalRoute(_onPointer);
      FocusManager.instance.removeHighlightModeListener(_onMode);
    }
  }

  static void _set(bool key) {
    if (_key == key) return;
    _key = key;
    _changed.say();
  }

  // A modifier goes with a click or a tap and says nothing about how the person moves focus.
  static bool _onKey(KeyEvent event) {
    if (event is KeyDownEvent && !_modifierKeys.contains(event.logicalKey)) _set(true);
    return false;
  }

  static void _onPointer(PointerEvent event) {
    if (event is PointerDownEvent) _set(false);
  }

  // The framework's mode follows the key by a moment on a touch device: say so when it lands.
  static void _onMode(FocusHighlightMode _) => _changed.say();
}

class _Changed extends ChangeNotifier {
  void say() => notifyListeners();
}

/// When a control shows that it has focus (focus-and-keyboard.md, When focus is shown).
enum AuraFocusShow {
  /// After keyboard, D-pad or switch input only, never after a tap or click (`:focus-visible`).
  /// Every control except text entry.
  keyboard,

  /// For any focus, pointer included: text-entry fields, where focus means "the caret is here".
  any,
}

/// Builds a control from whether its focus should be drawn now.
typedef AuraFocusBuilder = Widget Function(BuildContext context, bool focusVisible);

/// The keyboard half of a control: its place in the focus order, Enter and Space, and the
/// signal that says when to draw focus (focus-and-keyboard.md, Contract).
///
/// [builder] gets `focusVisible`: true while the control has focus and the person last used a
/// key, never after a tap or a click (or for any focus with [AuraFocusShow.any]), or while an
/// [AuraShownState] above holds it focused. A disabled control leaves the focus order and is
/// never focus-visible.
///
/// A control built on `AuraPressable` gets all of this from the pressable, which uses this
/// inside it: its focus, its keys and its ring, or its own look through `focusBuilder`. This is
/// for what a pressable cannot be: a field, a control that takes focus as a whole round pieces
/// whose pressables pass `focusable: false` (a group the arrow keys move through):
///
/// ```dart
/// AuraFocusable(
///   focusNode: node,
///   onActivate: () => choose(option),
///   builder: (context, focusVisible) => row(highlighted: focusVisible),
/// )
/// ```
class AuraFocusable extends StatefulWidget {
  const AuraFocusable({
    super.key,
    required this.builder,
    this.onActivate,
    this.enabled,
    this.show = AuraFocusShow.keyboard,
    this.focusNode,
    this.autofocus = false,
    this.skipTraversal = false,
    this.onFocusChange,
    this.includeSemantics = true,
  });

  final AuraFocusBuilder builder;

  /// Runs once per press of Enter or Space while focused; key repeat is ignored. The same
  /// callback as a tap, with no press haptic and no beat.
  final VoidCallback? onActivate;

  /// Whether the control takes focus. Null: enabled when [onActivate] is given.
  final bool? enabled;

  final AuraFocusShow show;
  final FocusNode? focusNode;

  /// Takes focus on first build, as the dismissive action of a dialog does. Ignored when
  /// disabled.
  final bool autofocus;

  /// Keeps the control focusable but out of Tab order: the other rows of a roving tab stop.
  final bool skipTraversal;

  final ValueChanged<bool>? onFocusChange;

  /// Whether the focus semantics are added here, to join the nearest node above. False for a
  /// control that puts them on its own node itself, as a pressable whose child's semantics are
  /// left out does.
  final bool includeSemantics;

  bool get _enabled => enabled ?? onActivate != null;

  @override
  State<AuraFocusable> createState() => _AuraFocusableState();
}

class _AuraFocusableState extends State<AuraFocusable> {
  bool _focused = false;

  @override
  void initState() {
    super.initState();
    AuraKeyboardFocus.addListener(_onKeyboardFocus);
  }

  @override
  void dispose() {
    AuraKeyboardFocus.removeListener(_onKeyboardFocus);
    super.dispose();
  }

  // Only the focused control can change what it shows when the last input changes.
  void _onKeyboardFocus() {
    if (_focused && mounted) setState(() {});
  }

  void _onFocusChange(bool focused) {
    setState(() => _focused = focused);
    widget.onFocusChange?.call(focused);
  }

  KeyEventResult _onKeyEvent(FocusNode node, KeyEvent event) {
    final VoidCallback? onActivate = widget.onActivate;
    if (onActivate == null || !_activationKeys.contains(event.logicalKey)) return KeyEventResult.ignored;
    final keyboard = HardwareKeyboard.instance;
    // A chord (Ctrl+Enter, Cmd+Space) belongs to the app, not to the control.
    if (keyboard.isControlPressed || keyboard.isMetaPressed || keyboard.isAltPressed) {
      return KeyEventResult.ignored;
    }
    if (event is KeyDownEvent) onActivate();
    // Repeats are swallowed rather than passed on, so a held Space does not scroll the page.
    return event is KeyUpEvent ? KeyEventResult.ignored : KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) {
    final bool enabled = widget._enabled;
    final bool focusVisible =
        enabled &&
        ((AuraShownState.maybeOf(context)?.focused ?? false) ||
            _focused && (widget.show == AuraFocusShow.any || AuraKeyboardFocus.shown));
    return Focus(
      focusNode: widget.focusNode,
      autofocus: enabled && widget.autofocus,
      canRequestFocus: enabled,
      skipTraversal: widget.skipTraversal,
      includeSemantics: widget.includeSemantics,
      onFocusChange: _onFocusChange,
      onKeyEvent: _onKeyEvent,
      child: widget.builder(context, focusVisible),
    );
  }
}

/// The canonical focus ring (focus-and-keyboard.md, Canonical recipe): one solid stroke outside
/// the control, clear of it by a gap, its corners concentric with the control's. It is paint
/// only, past the control's own box: it takes no layout space and never moves anything. Every control rings in `wayfinding.focus`; a destructive one in
/// `priority.criticalFill`.
///
/// It draws [visible] as given: [AuraFocusable] decides it.
class AuraFocusRing extends StatelessWidget {
  const AuraFocusRing({
    super.key,
    required this.visible,
    required this.child,
    this.borderRadius = BorderRadius.zero,
    this.destructive = false,
    this.color,
    this.width,
    this.gap,
    this.fade,
  });

  final bool visible;

  /// The control the ring goes round: its box is the ring's reference edge.
  final Widget child;

  /// The control's own corners; the ring's are these plus its distance from the edge. A pill or
  /// circle passes `radii.pill`.
  final BorderRadiusGeometry borderRadius;

  /// Rings in `priority.criticalFill` instead of `wayfinding.focus`.
  final bool destructive;

  /// A colour of the deviation table's own; overrides [destructive].
  final Color? color;

  /// Null: `spacing.s1 / 2`, 2.
  final double? width;

  /// From the control's edge to the ring's inner edge; negative lies inside it, as some rows of
  /// the deviation table do. Null: `spacing.s1 / 2`, 2.
  final double? gap;

  /// How long the ring takes to appear and go, on `motion.standard`. Null, the default, is
  /// instant; the button passes `motion.durBase`. Instant under reduced motion.
  final Duration? fade;

  @override
  Widget build(BuildContext context) {
    final aura = interactionTokensOf(context);
    final Color ink =
        color ?? (destructive ? aura.colors.priority.criticalFill : aura.colors.wayfinding.focus);
    final double stroke = width ?? aura.spacing.s1 / 2;
    final double offset = gap ?? aura.spacing.s1 / 2;
    final BorderRadius corners = borderRadius.resolve(Directionality.maybeOf(context));
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;

    return TweenAnimationBuilder<double>(
      tween: Tween<double>(end: visible ? 1 : 0),
      duration: reduceMotion ? Duration.zero : fade ?? Duration.zero,
      curve: aura.motion.standard,
      child: child,
      builder: (BuildContext context, double shown, Widget? child) => AuraPart.around(
        id: 'focus-ring',
        builder: (BuildContext context, bool drawn, Widget child) => CustomPaint(
          foregroundPainter: drawn && shown > 0
              ? _RingPainter(
                  color: ink.withValues(alpha: ink.a * shown),
                  width: stroke,
                  gap: offset,
                  corners: corners,
                )
              : null,
          child: child,
        ),
        child: child!,
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  const _RingPainter({required this.color, required this.width, required this.gap, required this.corners});

  final Color color;
  final double width;
  final double gap;
  final BorderRadius corners;

  @override
  void paint(Canvas canvas, Size size) {
    final Rect edge = Offset.zero & size;
    canvas.drawDRRect(_around(edge, gap + width), _around(edge, gap), Paint()..color = color);
  }

  // The control's rounded box grown by [by] on every side, its corners kept concentric.
  RRect _around(Rect edge, double by) => RRect.fromRectAndCorners(
    edge.inflate(by),
    topLeft: _grow(corners.topLeft, by),
    topRight: _grow(corners.topRight, by),
    bottomRight: _grow(corners.bottomRight, by),
    bottomLeft: _grow(corners.bottomLeft, by),
  ).scaleRadii();

  static Radius _grow(Radius r, double by) => Radius.elliptical(math.max(r.x + by, 0), math.max(r.y + by, 0));

  @override
  bool shouldRepaint(_RingPainter old) =>
      old.color != color || old.width != width || old.gap != gap || old.corners != corners;
}
