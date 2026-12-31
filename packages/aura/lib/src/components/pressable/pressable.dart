import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/aura_theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import 'shown_state.dart';

export 'shown_state.dart';

/// Draws a control's own focus look round [child] in place of the canonical ring: a row's ring
/// round its box, a ring of the deviation table's (pressable.md, API). It must not change layout.
typedef AuraPressFocusBuilder = Widget Function(BuildContext context, bool focusVisible, Widget child);

/// The press treatment: one per element class (pressable.md, Variants).
enum AuraPressTreatment {
  /// Solid fills: the pressable paints the fill and swaps it to the pressed fill.
  darken,

  /// Flat surfaces: a 6% `ink.primary` wash over the child.
  tint,

  /// Freestanding compact elements: the tint wash, and the visual scales to `pressScale`.
  compress,
}

/// The haptic fired on the touch-down frame (pressable.md, Layout & behaviour).
enum AuraPressHaptic {
  none,

  /// The lightest tick: navigation and selection.
  selection,

  /// Light impact: committing a real action.
  light,

  /// Reserved for confirmations and errors; never an ordinary press.
  medium,
}

/// The hit-area floor (pressable.md, Sizes / Dimensions).
enum AuraTapTarget {
  /// 48 x 48, `affordance.standardTapTarget`.
  standard,

  /// 44 x 44, `affordance.touchTarget`: a compact chip, a 32-tall control.
  minimum,
}

/// The tap feel shared by everything people tap (pressable.md).
///
/// The press appears on the touch-down frame and holds for the whole touch; only the release
/// eases, over `affordance.durFast` with `affordance.easeOut`. The hit area is at least the
/// floor of [tapTarget] and counts in layout; the treatment applies to [child] only, never to the
/// transparent padding. A mouse or stylus hovering an enabled pressable draws a wash of
/// [contentColor] at `affordance.hoverMix`; touch never does, and a press replaces it. With
/// [washInset] both washes lie on a box inside the child, and the whole child still takes the
/// tap. With neither [onTap] nor [onLongPress] the pressable is inert: no pressed or hover
/// state, no haptic, not announced as a button, and still opaque to touches. [disabled] is the
/// same, but announced as a button that is unavailable.
///
/// With an [onTap], and not [disabled], it takes keyboard focus: one tab stop, worked by Enter
/// and Space as a tap is (focus-and-keyboard.md). After a key it draws the canonical ring round
/// [child], its visible box (or the [washInset] box), on [borderRadius]; never round the tap
/// floor. Focus is on the button's own semantics node. With only [onLongPress] it takes none: a
/// long press has no key.
class AuraPressable extends StatefulWidget {
  const AuraPressable({
    super.key,
    required this.child,
    this.onTap,
    this.onLongPress,
    this.treatment = AuraPressTreatment.tint,
    this.borderRadius,
    this.fillColor,
    this.pressedFillColor,
    this.contentColor,
    this.washColor,
    this.washInset,
    this.fillPart,
    this.border,
    this.disabled = false,
    this.haptic,
    this.enableHaptics = true,
    this.semanticLabel,
    this.excludeChildSemantics = false,
    this.enforceMinTapTarget = true,
    this.tapTarget = AuraTapTarget.standard,
    this.minTapTargetAlignment = Alignment.center,
    this.beatBeforeTap = false,
    this.focusable = true,
    this.focusBuilder,
    this.focusNode,
    this.autofocus = false,
    this.onFocusChange,
  }) : assert(
         washInset == null || treatment != AuraPressTreatment.darken,
         'washInset is not for darken: its fill is the control\'s own shape.',
       );

  /// The content that receives the treatment.
  final Widget child;

  /// Null, with no [onLongPress], makes the pressable inert.
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;

  final AuraPressTreatment treatment;

  /// Rounds the `darken` fill and clips the wash. Null: a plain rectangle the size of [child].
  final BorderRadiusGeometry? borderRadius;

  /// The `darken` base fill; null is `brand.primary`. Ignored by the other treatments.
  final Color? fillColor;

  /// The `darken` pressed fill; null is `brand.press`.
  final Color? pressedFillColor;

  /// The element's own content colour (its label's), which tints it on hover; null is
  /// `ink.primary`.
  final Color? contentColor;

  /// The colour of the `tint` and `compress` press wash; null is `ink.primary`. A child filled
  /// with `ink.primary`'s own colour (a selected chip) passes its content colour, or the wash
  /// would not show. Ignored by `darken`.
  final Color? washColor;

  /// The press and hover washes are drawn on the child's box less this, on [borderRadius]: a
  /// row whose press shows on a box narrower than the row. The tap area, the haptic, the
  /// semantics and the tap floor stay the whole child's. The canonical ring, when this draws it,
  /// goes round the same box, and the box is `press-layer`. Directional insets follow the
  /// reading direction. Not for `darken`, whose fill is the control's own shape. Null: the
  /// washes cover the child. Changing whether it is null rebuilds the child.
  final EdgeInsetsGeometry? washInset;

  /// For `darken`: the part id the base fill is reported under, a piece of the caller's own
  /// anatomy (a button passes `container`). Null: the base fill belongs to `press-layer`. The
  /// pressed fill and the washes are always `press-layer`.
  final String? fillPart;

  /// For `darken`: a border drawn with the base fill, in the same piece and the same corners (a
  /// disabled button's outline). A border paints inside the box, so it never changes layout;
  /// with [borderRadius] it must be uniform. Ignored by the other treatments.
  final BoxBorder? border;

  /// A control that cannot be used now: no pressed state, no hover, no haptic, no callbacks,
  /// touches swallowed, announced as a button that is unavailable. How it looks is the caller's.
  final bool disabled;

  /// Overrides the haptic the treatment implies.
  final AuraPressHaptic? haptic;
  final bool enableHaptics;

  /// One spoken label for the whole pressable.
  final String? semanticLabel;

  /// Hides the child's own semantics; effective only with a [semanticLabel].
  final bool excludeChildSemantics;

  /// False only when the child already guarantees 44 x 44 (a full-height row).
  final bool enforceMinTapTarget;
  final AuraTapTarget tapTarget;

  /// Where the child sits inside the floor box.
  final AlignmentGeometry minTapTargetAlignment;

  /// Waits `motion.tapBeat` after the tap before [onTap], so the touch-down haptic lands alone
  /// before a surface starts moving. Skipped under reduced motion.
  final bool beatBeforeTap;

  /// Whether it takes keyboard focus when it has an [onTap] and is not [disabled]. False only
  /// for a piece of a control that takes focus as a whole: a row in a group the arrow keys move
  /// through, a segment. False leaves out the focus, the keys, the ring and [focusBuilder];
  /// changing it rebuilds the child.
  final bool focusable;

  /// Draws this control's own focus look round the child in place of the canonical ring, from
  /// whether focus should be drawn now. Called whenever [focusable] is true.
  final AuraPressFocusBuilder? focusBuilder;

  /// The caller's node, when it moves focus itself. Ignored when not [focusable].
  final FocusNode? focusNode;

  /// Takes focus when first shown, if it can take focus.
  final bool autofocus;

  /// Told when focus arrives or leaves.
  final ValueChanged<bool>? onFocusChange;

  bool get _enabled => !disabled && (onTap != null || onLongPress != null);

  bool get _takesFocus => focusable && !disabled && onTap != null;

  @override
  State<AuraPressable> createState() => _AuraPressableState();
}

class _AuraPressableState extends State<AuraPressable> with TickerProviderStateMixin {
  // 0 at rest, 1 pressed. Press-in sets it; release animates it back.
  late final AnimationController _press = AnimationController(vsync: this);
  late final AnimationController _hover = AnimationController(vsync: this);
  late final Listenable _paint = Listenable.merge(<Listenable>[_press, _hover]);

  bool _tapDown = false;
  bool _longPressing = false;
  Timer? _beat;

  // Ours when the caller gives none: the button's node reads whether it holds focus from it.
  FocusNode? _ownFocusNode;
  FocusNode get _focusNode => widget.focusNode ?? (_ownFocusNode ??= FocusNode(debugLabel: 'AuraPressable'));

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void didUpdateWidget(AuraPressable oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!widget._enabled) {
      _tapDown = false;
      _longPressing = false;
      _press.value = 0;
      _hover.value = 0;
    }
  }

  @override
  void dispose() {
    _beat?.cancel();
    _ownFocusNode?.dispose();
    _press.dispose();
    _hover.dispose();
    super.dispose();
  }

  // Press-in is 0 ms (asymmetry rule): the pressed look is on the frame the touch lands.
  void _onTapDown(TapDownDetails _) {
    _tapDown = true;
    _press.value = 1;
    _buzz();
  }

  void _onTapEnd() {
    _tapDown = false;
    _release();
  }

  // A long press that wins the arena cancels the tap first; the press holds through it.
  void _onLongPressStart(LongPressStartDetails _) {
    _longPressing = true;
    _press.value = 1;
  }

  void _onLongPressEnd() {
    _longPressing = false;
    _release();
  }

  void _release() {
    if (_tapDown || _longPressing) return;
    final affordance = interactionTokensOf(context).affordance;
    if (_reduceMotion) {
      _press.value = 0;
    } else {
      _press.animateTo(0, duration: affordance.durFast, curve: affordance.easeOut);
    }
  }

  void _onHover(bool inside) {
    if (!mounted) return;
    final affordance = interactionTokensOf(context).affordance;
    final double target = inside ? 1 : 0;
    if (_reduceMotion) {
      _hover.value = target;
    } else {
      _hover.animateTo(target, duration: affordance.durFast, curve: affordance.easeOut);
    }
  }

  // Taps (and the assistive tap) land here. While a beat is pending further taps are ignored.
  void _onTap() => _activate(beat: widget.beatBeforeTap);

  // Enter and Space take the tap's path without the beat, which waits for a touch-down haptic a
  // key never gives (focus-and-keyboard.md, Activation keys).
  void _onKey() => _activate(beat: false);

  void _activate({required bool beat}) {
    if (!widget._enabled || widget.onTap == null || _beat != null) return;
    if (!beat || _reduceMotion) {
      widget.onTap!();
      return;
    }
    _beat = Timer(interactionTokensOf(context).motion.tapBeat, () {
      _beat = null;
      if (mounted && widget._enabled) widget.onTap?.call();
    });
  }

  void _buzz() {
    if (!widget.enableHaptics) return;
    final AuraPressHaptic haptic =
        widget.haptic ??
        switch (widget.treatment) {
          AuraPressTreatment.darken => AuraPressHaptic.light,
          AuraPressTreatment.tint || AuraPressTreatment.compress => AuraPressHaptic.selection,
        };
    switch (haptic) {
      case AuraPressHaptic.none:
        break;
      case AuraPressHaptic.selection:
        unawaited(HapticFeedback.selectionClick());
      case AuraPressHaptic.light:
        unawaited(HapticFeedback.lightImpact());
      case AuraPressHaptic.medium:
        unawaited(HapticFeedback.mediumImpact());
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!widget.focusable) return _build(context, focusVisible: false);
    final bool takesFocus = widget._takesFocus;
    // The keys and when to draw focus, by the rules every control shares. Its semantics go on
    // the button's own node below, which a child whose semantics are left out cannot reach.
    return AuraFocusable(
      focusNode: _focusNode,
      enabled: takesFocus,
      onActivate: takesFocus ? _onKey : null,
      autofocus: widget.autofocus,
      onFocusChange: widget.onFocusChange,
      includeSemantics: false,
      builder: (BuildContext context, bool focusVisible) => _build(context, focusVisible: focusVisible),
    );
  }

  Widget _build(BuildContext context, {required bool focusVisible}) {
    final aura = interactionTokensOf(context);
    final bool enabled = widget._enabled;
    // Only an enabled pressable can be shown pressed or hovered: an inert or disabled one never is.
    final AuraShownState? shown = enabled ? AuraShownState.maybeOf(context) : null;
    final bool shownPressed = shown?.pressed ?? false;
    final bool shownHovered = shown?.hovered ?? false;
    final AuraPressTreatment treatment = widget.treatment;
    final BorderRadiusGeometry? radius = widget.borderRadius;
    final Set<String>? drawnParts = widget.fillPart != null && treatment == AuraPressTreatment.darken
        ? AuraPartScope.maybeOf(context)?.only
        : null;

    // The box the washes lie on, when it is not the child's own. Darken never has one.
    final EdgeInsets? washInset = treatment == AuraPressTreatment.darken
        ? null
        : widget.washInset?.resolve(Directionality.maybeOf(context));
    // With a wash inset the canonical ring goes round the inset box, in the wash's own layer. A
    // focusBuilder still wraps the whole child: its look is the caller's.
    final bool ringOnInset = washInset != null && widget.focusable && widget.focusBuilder == null;

    // Focus is drawn round the child, the visible box, and goes with it under the press: the
    // floor round it is never ringed. The wash is a decoration over the child's box, not a clip,
    // so the ring outside it shows whole. Present whenever focusable, so the tree keeps one
    // shape as the control is enabled and disabled.
    Widget content = widget.child;
    if (widget.focusable && !ringOnInset) {
      content =
          widget.focusBuilder?.call(context, focusVisible, content) ??
          AuraFocusRing(visible: focusVisible, borderRadius: radius ?? BorderRadius.zero, child: content);
    }

    Widget visual = AnimatedBuilder(
      animation: _paint,
      child: content,
      builder: (BuildContext context, Widget? child) {
        final double press = shownPressed ? 1 : _press.value;
        final double hover = shownHovered ? 1 : _hover.value;
        final affordance = aura.affordance;
        final colors = aura.colors;

        // Darken in two pieces: the base fill, and over it the pressed fill fading in with the
        // press. Drawn together they are painted as one fill in the mixed colour: two
        // anti-aliased fills stacked on one edge would leave a rim of the base round the pressed
        // fill. Drawn apart (the gallery's layers), each piece paints its own.
        final bool darken = treatment == AuraPressTreatment.darken;
        final Color base = widget.fillColor ?? colors.brand.primary;
        final Color pressedFill = widget.pressedFillColor ?? colors.brand.press;
        Color? fill({required bool baseDrawn, required bool pressDrawn}) {
          if (!darken) return null;
          if (baseDrawn) return pressDrawn ? Color.lerp(base, pressedFill, press) : base;
          if (!pressDrawn || press == 0) return null;
          return pressedFill.withValues(alpha: pressedFill.a * press);
        }

        // A press replaces the hover: as the release eases out, the hover eases back in.
        final Color content = widget.contentColor ?? colors.ink.primary;
        final Color hoverWash = content.withValues(
          alpha: content.a * affordance.hoverMix * hover * (1 - press),
        );
        // The darken press is the fill swap alone; the other treatments wash.
        final Color pressBase = widget.washColor ?? colors.ink.primary;
        final Color pressWash = pressBase.withValues(
          alpha: darken ? 0 : pressBase.a * affordance.tintOpacity * press,
        );
        final Color? wash = hoverWash.a + pressWash.a > 0 ? Color.alphaBlend(pressWash, hoverWash) : null;

        final double scale = treatment == AuraPressTreatment.compress
            ? 1 - (1 - affordance.pressScale) * press
            : 1;
        // Paint order: base fill, pressed fill, child, wash.
        Widget fillBehind(Color? color, Widget child, {BoxBorder? border}) => DecoratedBox(
          decoration: color == null && border == null
              ? const BoxDecoration()
              : BoxDecoration(color: color, border: border, borderRadius: radius),
          child: child,
        );
        final BoxBorder? border = darken ? widget.border : null;
        Widget washOver(bool drawn, Widget child) => DecoratedBox(
          position: DecorationPosition.foreground,
          decoration: drawn && wash != null
              ? BoxDecoration(color: wash, borderRadius: radius)
              : const BoxDecoration(),
          child: child,
        );
        final String? fillPart = darken ? widget.fillPart : null;
        if (washInset != null) {
          // The washes on a box inside the child, laid over it: the child is laid out as if
          // alone, and the box, which has no size of its own to give, never answers a touch.
          return Transform.scale(
            scale: scale,
            child: Stack(
              clipBehavior: Clip.none,
              fit: StackFit.passthrough,
              children: <Widget>[
                child!,
                Positioned(
                  left: washInset.left,
                  top: washInset.top,
                  right: washInset.right,
                  bottom: washInset.bottom,
                  child: IgnorePointer(
                    child: AuraPart.around(
                      id: 'press-layer',
                      builder: (BuildContext context, bool drawn, Widget child) => washOver(drawn, child),
                      child: ringOnInset
                          ? AuraFocusRing(
                              visible: focusVisible,
                              borderRadius: radius ?? BorderRadius.zero,
                              child: const SizedBox.expand(),
                            )
                          : const SizedBox.expand(),
                    ),
                  ),
                ),
              ],
            ),
          );
        }
        if (fillPart == null) {
          return Transform.scale(
            scale: scale,
            child: AuraPart.around(
              id: 'press-layer',
              builder: (BuildContext context, bool drawn, Widget child) => fillBehind(
                fill(baseDrawn: drawn, pressDrawn: drawn),
                washOver(drawn, child),
                border: drawn ? border : null,
              ),
              child: child!,
            ),
          );
        }
        // Whether each piece draws where the other is painted: the scope's answer, as AuraPart
        // gives it to the piece itself.
        bool draws(String id) => drawnParts?.contains(id) ?? true;
        return Transform.scale(
          scale: scale,
          child: AuraPart.around(
            id: fillPart,
            builder: (BuildContext context, bool drawn, Widget child) => fillBehind(
              drawn ? fill(baseDrawn: true, pressDrawn: draws('press-layer')) : null,
              child,
              border: drawn ? border : null,
            ),
            child: AuraPart.around(
              id: 'press-layer',
              builder: (BuildContext context, bool drawn, Widget child) => fillBehind(
                draws(fillPart) ? null : fill(baseDrawn: false, pressDrawn: drawn),
                washOver(drawn, child),
              ),
              child: child!,
            ),
          ),
        );
      },
    );

    if (widget.enforceMinTapTarget) {
      visual = _TapFloor(
        floor: switch (widget.tapTarget) {
          AuraTapTarget.standard => aura.affordance.standardTapTarget,
          AuraTapTarget.minimum => aura.affordance.touchTarget,
        },
        alignment: widget.minTapTargetAlignment,
        textDirection: Directionality.maybeOf(context),
        child: visual,
      );
    }

    // The tree keeps one shape whether enabled or not, so the child's state survives a toggle.
    final VoidCallback? onTap = enabled ? widget.onTap : null;
    final VoidCallback? onLongPress = enabled ? widget.onLongPress : null;
    final FocusNode? focus = widget._takesFocus ? _focusNode : null;
    return Semantics(
      container: true,
      button: enabled || widget.disabled,
      enabled: enabled,
      label: widget.semanticLabel,
      excludeSemantics: widget.excludeChildSemantics && widget.semanticLabel != null,
      onTap: onTap == null ? null : _onTap,
      onLongPress: onLongPress,
      // One node holds the label, the role, enabled and focus. The focus action is left off on
      // iOS, as the framework's own focus leaves it.
      focused: focus?.hasPrimaryFocus,
      onFocus: focus != null && defaultTargetPlatform != TargetPlatform.iOS ? focus.requestFocus : null,
      child: MouseRegion(
        cursor: enabled ? SystemMouseCursors.click : MouseCursor.defer,
        onEnter: enabled ? (_) => _onHover(true) : null,
        onExit: (_) => _onHover(false),
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          excludeFromSemantics: true,
          onTapDown: enabled ? _onTapDown : null,
          onTapUp: enabled ? (_) => _onTapEnd() : null,
          onTapCancel: enabled ? _onTapEnd : null,
          onTap: onTap == null ? null : _onTap,
          onLongPressStart: onLongPress == null ? null : _onLongPressStart,
          onLongPress: onLongPress,
          onLongPressEnd: onLongPress == null ? null : (_) => _onLongPressEnd(),
          onLongPressCancel: onLongPress == null ? null : _onLongPressEnd,
          child: visual,
        ),
      ),
    );
  }
}

/// The hit-area floor: lays the child out under the incoming constraints and measures
/// `max(child, floor)` on each axis, placing the child by [alignment] (pressable.md, Anatomy 2).
class _TapFloor extends SingleChildRenderObjectWidget {
  const _TapFloor({required this.floor, required this.alignment, this.textDirection, required super.child});

  final double floor;
  final AlignmentGeometry alignment;
  final TextDirection? textDirection;

  @override
  _RenderTapFloor createRenderObject(BuildContext context) =>
      _RenderTapFloor(floor, alignment, textDirection);

  @override
  void updateRenderObject(BuildContext context, _RenderTapFloor renderObject) {
    renderObject
      ..floor = floor
      ..alignment = alignment
      ..textDirection = textDirection;
  }
}

class _RenderTapFloor extends RenderShiftedBox {
  _RenderTapFloor(this._floor, this._alignment, this._textDirection) : super(null);

  double _floor;
  set floor(double value) {
    if (value == _floor) return;
    _floor = value;
    markNeedsLayout();
  }

  AlignmentGeometry _alignment;
  set alignment(AlignmentGeometry value) {
    if (value == _alignment) return;
    _alignment = value;
    markNeedsLayout();
  }

  TextDirection? _textDirection;
  set textDirection(TextDirection? value) {
    if (value == _textDirection) return;
    _textDirection = value;
    markNeedsLayout();
  }

  Size _floored(BoxConstraints constraints, Size child) =>
      constraints.constrain(Size(math.max(child.width, _floor), math.max(child.height, _floor)));

  @override
  double computeMinIntrinsicWidth(double height) =>
      math.max(child?.getMinIntrinsicWidth(height) ?? 0, _floor);

  @override
  double computeMaxIntrinsicWidth(double height) =>
      math.max(child?.getMaxIntrinsicWidth(height) ?? 0, _floor);

  @override
  double computeMinIntrinsicHeight(double width) =>
      math.max(child?.getMinIntrinsicHeight(width) ?? 0, _floor);

  @override
  double computeMaxIntrinsicHeight(double width) =>
      math.max(child?.getMaxIntrinsicHeight(width) ?? 0, _floor);

  @override
  Size computeDryLayout(BoxConstraints constraints) =>
      _floored(constraints, child?.getDryLayout(constraints) ?? Size.zero);

  @override
  double? computeDryBaseline(BoxConstraints constraints, TextBaseline baseline) {
    final RenderBox? child = this.child;
    if (child == null) return null;
    final double? childBaseline = child.getDryBaseline(constraints, baseline);
    if (childBaseline == null) return null;
    final Size childSize = child.getDryLayout(constraints);
    final Size size = _floored(constraints, childSize);
    return childBaseline + _alignment.resolve(_textDirection).alongOffset(size - childSize as Offset).dy;
  }

  @override
  void performLayout() {
    final RenderBox? child = this.child;
    if (child == null) {
      size = _floored(constraints, Size.zero);
      return;
    }
    child.layout(constraints, parentUsesSize: true);
    size = _floored(constraints, child.size);
    (child.parentData! as BoxParentData).offset = _alignment
        .resolve(_textDirection)
        .alongOffset(size - child.size as Offset);
  }
}
