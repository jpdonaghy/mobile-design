import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/gestures.dart' show DragStartBehavior;
import 'package:flutter/physics.dart' show SpringSimulation;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../glass/glass.dart' show AuraGlass;
import '../part/part.dart';
import 'slide_confirm_glass.dart';
import 'slide_confirm_pieces.dart';

/// The track's height; also the label's room on each side (slide-confirm.md, Sizes / Dimensions).
const double _trackHeight = 60;

/// The thumb's diameter (Sizes / Dimensions).
const double _thumb = 50;

/// The thumb's inset from the track's start and top: `(60 - 50) / 2` (Sizes / Dimensions).
const double _inset = (_trackHeight - _thumb) / 2;

/// Letting go at or past this share of the travel confirms (Sizes / Dimensions: Commit threshold).
const double _threshold = 0.78;

/// The label has faded out by this share of the travel (States: Dragging).
const double _labelGoneAt = 0.6;

/// The gap from the track to the record caption (Sizes / Dimensions).
const double _captionGap = 9;

/// The gap from the warning to the track (Sizes / Dimensions: Warning).
const double _warningGap = 10;

/// How the slide is tinted (slide-confirm.md, Variants).
enum AuraSlideConfirmTone {
  /// The brand colours: a serious action that records something.
  brand,

  /// The negative colours: an action that removes something for good.
  danger,
}

/// Where the confirmed action stands. The caller owns it and moves it on only when the action has
/// truly settled (slide-confirm.md, Variants and phases).
enum AuraPunchCommitPhase {
  /// Waiting for the slide.
  ready,

  /// The action is being sent.
  submitting,

  /// The action was sent; the record is being read back.
  refreshing,

  /// The action is recorded.
  success,

  /// The action did not go through.
  failure,
}

/// What a slide confirm says and does (slide-confirm.md, API).
@immutable
class AuraSlideConfirmModel<T> {
  const AuraSlideConfirmModel({
    required this.value,
    required this.slideLabel,
    required this.recordLabel,
    required this.semanticLabel,
    this.phase = AuraPunchCommitPhase.ready,
    this.processingLabel,
    this.confirmationLabel,
    this.warningLabel,
    this.tone = AuraSlideConfirmTone.brand,
  });

  /// The action. A new value resets the control.
  final T value;

  /// The prompt in the track ("Slide to clock out").
  final String slideLabel;

  /// The caption under the track ("Records 5:02 PM").
  final String recordLabel;

  /// What screen readers announce for the control.
  final String semanticLabel;

  final AuraPunchCommitPhase phase;

  /// The track's text while processing; null keeps [slideLabel].
  final String? processingLabel;

  /// The caption on success ("Recorded 5:02 PM"); null keeps [recordLabel].
  final String? confirmationLabel;

  /// An advisory strip above the track; null shows none.
  final String? warningLabel;

  final AuraSlideConfirmTone tone;
}

/// Confirms a serious action when people slide a handle across (slide-confirm.md).
///
/// Dragging the thumb past 78% of the way and letting go calls [onConfirm] once with
/// `model.value`; letting go sooner snaps it back. The control is then spent until the caller
/// moves `model.phase` on: processing parks the thumb at the end with a spinner, success turns it
/// green, failure sends it home. A fresh `ready` phase or a new `model.value` resets it. Screen
/// readers, and the keyboard, get one button that does the whole slide. Null [onConfirm]
/// disables it.
class AuraSlideConfirm<T> extends StatefulWidget {
  const AuraSlideConfirm({super.key, required this.model, required this.onConfirm});

  final AuraSlideConfirmModel<T> model;

  /// Called once on commit with `model.value`. Null: disabled.
  final ValueChanged<T>? onConfirm;

  @override
  State<AuraSlideConfirm<T>> createState() => _SlideConfirmState<T>();
}

bool _processing(AuraPunchCommitPhase phase) =>
    phase == AuraPunchCommitPhase.submitting || phase == AuraPunchCommitPhase.refreshing;

class _SlideConfirmState<T> extends State<AuraSlideConfirm<T>> with SingleTickerProviderStateMixin {
  /// The thumb's place along its travel, 0 at the start and 1 at the end. Built already
  /// processing (or settled), it starts at the end.
  late final AnimationController _travel = AnimationController(
    vsync: this,
    value: _processing(widget.model.phase) || widget.model.phase == AuraPunchCommitPhase.success ? 1 : 0,
  )..addStatusListener(_onStatus);

  /// Committed: input is ignored until a fresh `ready` phase or a new value.
  bool _submitted = false;

  /// A commit whose snap has not reached the end yet; [onConfirm] waits for it.
  bool _pending = false;

  bool _dragging = false;

  /// How far the thumb can travel: the track's width less 60. Set at layout.
  double _extent = 0;

  /// Drawn in glass on the last build (slide-confirm.md, Glass): the thumb glides on the glass
  /// spring and the slide is delivered as it reaches the end.
  bool _glass = false;

  /// In glass: the thumb is pressed, so its lens is open.
  bool _held = false;

  /// In glass: where the thumb last glided to, and whether the person sent it there. Such a
  /// glide opens the lens as it travels; one the phase asks for does not.
  double? _goal;
  bool _openGlide = false;

  bool get _enabled =>
      widget.onConfirm != null && widget.model.phase == AuraPunchCommitPhase.ready && !_submitted;

  @override
  void initState() {
    super.initState();
    _travel.addListener(_onTravel);
  }

  @override
  void didUpdateWidget(AuraSlideConfirm<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    final AuraSlideConfirmModel<T> was = oldWidget.model, now = widget.model;
    final bool reset =
        was.value != now.value ||
        (now.phase == AuraPunchCommitPhase.ready && was.phase != AuraPunchCommitPhase.ready);
    bool settle = reset || was.phase != now.phase;
    if (reset) {
      _submitted = false;
      _pending = false;
      _dragging = false;
    }
    if (_dragging && !_enabled) {
      _dragging = false;
      settle = true;
    }
    if (!_enabled) _held = false;
    if (settle) {
      _openGlide = false;
      _settle();
    }
  }

  @override
  void dispose() {
    _travel.dispose();
    super.dispose();
  }

  /// Moves the thumb where the phase puts it.
  void _settle() {
    final AuraPunchCommitPhase phase = widget.model.phase;
    final bool atEnd =
        _processing(phase) ||
        phase == AuraPunchCommitPhase.success ||
        (_submitted && phase == AuraPunchCommitPhase.ready);
    _moveTo(atEnd ? 1 : 0);
  }

  void _moveTo(double target) {
    if (target < 1) _pending = false;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (_glass && !still) {
      _glide(target);
      return;
    }
    _travel.animateTo(
      target,
      duration: still ? Duration.zero : slideConfirmSettle,
      curve: context.aura.motion.decelerate,
    );
  }

  /// In glass the thumb glides on the theme's slide spring (slide-confirm.md, Glass: Motion). The
  /// track's ends stop it: it does not overshoot past them.
  void _glide(double target) {
    _goal = target;
    if (_travel.value == target) {
      _travel.stop();
      return;
    }
    _travel.animateWith(
      SpringSimulation(
        slideConfirmSpring(context.aura.glass.springSlide),
        _travel.value,
        target,
        0,
        snapToEnd: true,
      ),
    );
  }

  /// In glass the spring settles only a while after the thumb has reached the end; the slide is
  /// delivered as it gets there, as the flat snap delivers at its end.
  void _onTravel() {
    if (_glass && _pending && _travel.value >= 1) _deliver();
  }

  /// The slide, completed: by a drag let go past the threshold, a screen reader's tap or Enter.
  void _commit() {
    if (!_enabled) return;
    setState(() {
      _submitted = true;
      _dragging = false;
      _openGlide = true;
    });
    _pending = true;
    _moveTo(1);
    // Already at the end (or no motion): no animation will report finishing.
    if (!_travel.isAnimating) _deliver();
  }

  void _onStatus(AnimationStatus status) {
    if (status == AnimationStatus.completed && _travel.value >= 1) _deliver();
  }

  /// At the completed snap, so the caller's transport begins at once.
  void _deliver() {
    if (!_pending) return;
    _pending = false;
    final ValueChanged<T>? confirm = widget.onConfirm;
    if (confirm == null) return;
    unawaited(HapticFeedback.mediumImpact());
    confirm(widget.model.value);
  }

  void _onDragStart(DragStartDetails details) {
    if (!_enabled) return;
    _travel.stop();
    setState(() {
      _dragging = true;
      _goal = null;
      _openGlide = false;
    });
  }

  void _onDragUpdate(DragUpdateDetails details) {
    if (!_dragging || _extent <= 0) return;
    // Along the reading direction: in right to left the thumb starts at the right.
    final double along = Directionality.of(context) == TextDirection.rtl
        ? -details.delta.dx
        : details.delta.dx;
    _travel.value = (_travel.value + along / _extent).clamp(0.0, 1.0);
  }

  // A cancelled drag is judged like a released one.
  void _onDragEnd([Object? _]) {
    if (!_dragging) return;
    setState(() => _dragging = false);
    if (_enabled && _travel.value >= _threshold) {
      _commit();
    } else {
      _settle();
    }
  }

  /// In glass a press opens the thumb before it moves.
  void _onPress(DragDownDetails details) {
    if (_enabled) setState(() => _held = true);
  }

  /// In glass, let go: the lens glides where the release sends it, open, and closes there.
  void _onRelease([Object? _]) {
    if (_held) setState(() => _held = false);
    if (_dragging) _openGlide = true;
    _onDragEnd();
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final AuraSlideConfirmModel<T> model = widget.model;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final bool processing = _processing(model.phase);
    final bool success = model.phase == AuraPunchCommitPhase.success;
    final bool enabled = _enabled;
    final String? warning = model.warningLabel;

    final SlideConfirmLook look = SlideConfirmLook.resolve(
      aura.colors,
      danger: model.tone == AuraSlideConfirmTone.danger,
      success: success,
      // The phase speaks louder than a missing callback: processing and success keep their look.
      unavailable: widget.onConfirm == null && !processing && !success,
    );
    final SlideConfirmGlyph glyph = processing
        ? SlideConfirmGlyph.spinner
        : success
        ? SlideConfirmGlyph.check
        : SlideConfirmGlyph.chevron;
    final String label = processing || success ? model.processingLabel ?? model.slideLabel : model.slideLabel;
    final double radius = math.min(aura.radii.pill, _trackHeight / 2);
    final BorderRadius corners = BorderRadius.circular(radius);
    // Glass is a lens on the thumb (slide-confirm.md, Glass). Disabled, it does not open; under
    // reduced motion, or where glass stands in, the control is drawn and moves as in flat.
    final bool glass =
        widget.onConfirm != null &&
        !still &&
        AuraGlass.of(context).lenses &&
        !View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;
    _glass = glass;

    final Widget track = TweenAnimationBuilder<SlideConfirmLook>(
      tween: SlideConfirmLookTween(end: look),
      duration: still ? Duration.zero : slideConfirmSettle,
      curve: aura.motion.standard,
      builder: (BuildContext context, SlideConfirmLook shown, Widget? _) => SizedBox(
        height: _trackHeight,
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints constraints) {
            _extent = math.max(constraints.maxWidth - _trackHeight, 0);
            return AuraPart.around(
              id: 'track',
              builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                decoration: drawn
                    ? BoxDecoration(color: shown.track, borderRadius: corners)
                    : const BoxDecoration(),
                child: DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: drawn ? slideConfirmBorder(shown.border, corners) : const BoxDecoration(),
                  child: child,
                ),
              ),
              child: ClipRRect(
                borderRadius: corners,
                child: AnimatedBuilder(
                  animation: _travel,
                  builder: (BuildContext context, Widget? _) {
                    final double p = _travel.value;
                    final double opacity = success
                        ? 0
                        : processing
                        ? 1
                        : (1 - p / _labelGoneAt).clamp(0.0, 1.0);
                    return Stack(
                      children: <Widget>[
                        Positioned.fill(
                          child: Padding(
                            padding: const EdgeInsetsDirectional.symmetric(horizontal: _trackHeight),
                            child: AuraPart(
                              id: 'label',
                              child: Center(
                                child: SlideConfirmLabel(text: label, color: shown.label, opacity: opacity),
                              ),
                            ),
                          ),
                        ),
                        PositionedDirectional(
                          start: _inset + p * _extent,
                          top: _inset,
                          width: _thumb,
                          height: _thumb,
                          child: _handle(SlideConfirmThumb(look: shown, glyph: glyph)),
                        ),
                      ],
                    );
                  },
                ),
              ),
            );
          },
        ),
      ),
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (warning != null && warning.isNotEmpty) ...<Widget>[
          SlideConfirmWarning(text: warning),
          const SizedBox(height: _warningGap),
        ],
        // One button for screen readers, whose tap is the whole slide; the text inside is not
        // read again. The warning and the caption stay readable around it.
        Semantics(
          container: true,
          button: true,
          enabled: enabled,
          label: model.semanticLabel,
          onTap: enabled ? _commit : null,
          child: AuraFocusable(
            onActivate: enabled ? _commit : null,
            builder: (BuildContext context, bool focusVisible) => AuraFocusRing(
              visible: focusVisible,
              borderRadius: corners,
              destructive: model.tone == AuraSlideConfirmTone.danger,
              child: ExcludeSemantics(
                child: glass
                    ? _glassTrack(look, glyph, label, processing: processing, success: success)
                    : track,
              ),
            ),
          ),
        ),
        const SizedBox(height: _captionGap),
        Center(
          child: SlideConfirmCaption(
            text: success ? model.confirmationLabel ?? model.recordLabel : model.recordLabel,
          ),
        ),
      ],
    );
  }

  /// The track and thumb in glass: a lens field in the flat track's place and colours.
  Widget _glassTrack(
    SlideConfirmLook look,
    SlideConfirmGlyph glyph,
    String label, {
    required bool processing,
    required bool success,
  }) => TweenAnimationBuilder<SlideConfirmLook>(
    tween: SlideConfirmLookTween(end: look),
    duration: slideConfirmSettle,
    curve: context.aura.motion.standard,
    builder: (BuildContext context, SlideConfirmLook shown, Widget? _) => SlideConfirmGlassTrack(
      look: shown,
      glyph: glyph,
      label: label,
      labelOpacity: (double p) => success
          ? 0
          : processing
          ? 1
          : (1 - p / _labelGoneAt).clamp(0.0, 1.0),
      travel: _travel,
      goal: _openGlide ? _goal : null,
      held: _held,
      live: _enabled,
      height: _trackHeight,
      thumb: _thumb,
      onExtent: (double extent) => _extent = extent,
      handle: (Widget thumb) => _handle(thumb, glass: true),
    ),
  );

  /// The thumb is the only thing that drags; the track does not, and there is no larger target.
  /// In [glass] a press opens it first.
  Widget _handle(Widget thumb, {bool glass = false}) {
    // A drag under way keeps its handlers until it ends, even if the control turns off meanwhile.
    final bool live = _enabled || _dragging;
    return GestureDetector(
      excludeFromSemantics: true,
      // The first move counts in full, so the thumb stays under the finger from the start.
      dragStartBehavior: DragStartBehavior.down,
      onHorizontalDragDown: live && glass ? _onPress : null,
      onHorizontalDragStart: live ? _onDragStart : null,
      onHorizontalDragUpdate: live ? _onDragUpdate : null,
      onHorizontalDragEnd: live ? (glass ? _onRelease : _onDragEnd) : null,
      onHorizontalDragCancel: live ? (glass ? _onRelease : _onDragEnd) : null,
      child: MouseRegion(
        cursor: !live
            ? MouseCursor.defer
            : _dragging
            ? SystemMouseCursors.grabbing
            : SystemMouseCursors.grab,
        child: thumb,
      ),
    );
  }
}
