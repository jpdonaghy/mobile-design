import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../banner/banner.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../glass/glass.dart';
import '../icon/icon.dart';
import '../overlay_scope/overlay_scope.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../spinner/spinner.dart';
import 'toast_host.dart';

/// The tone glyph's box (toast.md, Sizes / Dimensions: Glyph).
const double _glyph = 20;

/// The spinner's stroke (toast.md, Sizes / Dimensions: Glyph).
const double _spinnerStroke = 2;

/// The pill's border and the action pill's border (toast.md, Sizes / Dimensions).
const double _borderWidth = 1;

/// The pill's border is `ink.onInverse` at this alpha (toast.md, Sizes / Dimensions: Border).
const double _borderAlpha = 0.08;

/// The action pill's border is `ink.onInverse` at this alpha (toast.md, Sizes / Dimensions).
const double _actionBorderAlpha = 0.4;

/// The content crossfade (toast.md, Motion: Morph).
const Duration _morph = Duration(milliseconds: 200);

/// In glass, the share of `surfaces.inverse` laid over what is behind the pill (toast.md, Glass:
/// `pill-surface`).
const double _glassFrost = 0.7;

/// Which edge a toast enters from and stacks against (toast.md, Variants: Placement).
enum AuraToastPlacement {
  /// Explicit opt-in: anchored under the top safe area.
  top,

  /// The default: anchored above the keyboard, the safe area and any bottom surface.
  bottom,
}

/// Why a toast went away. Each request resolves exactly once (toast.md, Dismissal).
enum AuraToastDismissReason {
  /// Its hold ran out.
  timeout,

  /// Swiped toward its edge.
  swipe,

  /// The close X.
  close,

  /// The action was tapped.
  action,

  /// [AuraToastHandle.dismiss], on screen, queued or never mounted.
  programmatic,

  /// The overlay it lived in was torn down.
  overlayDisposed,
}

/// Shows a toast in the overlay [AuraOverlayScope] picks (the root overlay unless a local scope
/// is above [context]) and returns its handle (toast.md, API).
///
/// It joins the overlay's one shared stack: at most three on screen across both placements, the
/// rest waiting in order. It holds for [duration] (5 s, or 8 s with an action), or until
/// dismissed when [persistent] or [working]. A persistent toast shows a close X, named by
/// [closeSemanticLabel]. [onDismissed] runs once, after [AuraToastHandle.dismissed] completes.
AuraToastHandle showAuraToast(
  BuildContext context, {
  required String message,
  AuraBannerTone tone = AuraBannerTone.neutral,
  AuraIconName? icon,
  bool hideIcon = false,
  bool working = false,
  String? actionLabel,
  VoidCallback? onAction,
  Duration? duration,
  bool persistent = false,
  AuraToastPlacement placement = AuraToastPlacement.bottom,
  double edgeInset = 0,
  VoidCallback? onTap,
  String? semanticLabel,
  String? closeSemanticLabel,
  ValueChanged<AuraToastDismissReason>? onDismissed,
}) => _present(
  Overlay.of(context, rootOverlay: AuraOverlayScope.rootOverlay(context)),
  ToastContent(
    message: message,
    tone: tone,
    icon: icon,
    hideIcon: hideIcon,
    working: working,
    actionLabel: actionLabel,
    onAction: onAction,
    onTap: onTap,
    semanticLabel: semanticLabel,
    persistent: persistent,
    duration: duration,
    closeSemanticLabel: closeSemanticLabel,
  ),
  placement: placement,
  edgeInset: edgeInset,
  onDismissed: onDismissed,
);

/// [showAuraToast] for callers above the navigator's overlay, such as app-wide listeners: the
/// toast goes into [overlay], and reduced motion is read from the overlay's own media settings.
AuraToastHandle showAuraToastOnOverlay(
  OverlayState overlay, {
  required String message,
  AuraBannerTone tone = AuraBannerTone.neutral,
  AuraIconName? icon,
  bool working = false,
  String? actionLabel,
  VoidCallback? onAction,
  Duration? duration,
  bool persistent = false,
  AuraToastPlacement placement = AuraToastPlacement.bottom,
  double edgeInset = 0,
  VoidCallback? onTap,
  String? semanticLabel,
  String? closeSemanticLabel,
  ValueChanged<AuraToastDismissReason>? onDismissed,
}) => _present(
  overlay,
  ToastContent(
    message: message,
    tone: tone,
    icon: icon,
    working: working,
    actionLabel: actionLabel,
    onAction: onAction,
    onTap: onTap,
    semanticLabel: semanticLabel,
    persistent: persistent,
    duration: duration,
    closeSemanticLabel: closeSemanticLabel,
  ),
  placement: placement,
  edgeInset: edgeInset,
  onDismissed: onDismissed,
);

AuraToastHandle _present(
  OverlayState overlay,
  ToastContent content, {
  required AuraToastPlacement placement,
  required double edgeInset,
  required ValueChanged<AuraToastDismissReason>? onDismissed,
}) {
  assert(edgeInset.isFinite && edgeInset >= 0, 'edgeInset is finite and not negative');
  assert(content.problem == null, content.problem);
  final ToastRequest request = ToastRequest(
    content: content,
    placement: placement,
    edgeInset: edgeInset,
    onDismissed: onDismissed,
  );
  ToastHost.of(overlay).show(request);
  return AuraToastHandle._(request);
}

/// One toast request, from the moment it is asked for until it has gone (toast.md, API).
class AuraToastHandle {
  AuraToastHandle._(this._request);

  final ToastRequest _request;

  /// Queued, or on screen and not leaving.
  bool get isActive => _request.isActive;

  /// Completes once, with the reason the toast went away.
  Future<AuraToastDismissReason> get dismissed => _request.dismissed;

  /// Takes the toast away, or out of the queue: [AuraToastDismissReason.programmatic].
  void dismiss() => _request.dismiss(AuraToastDismissReason.programmatic);

  /// Morphs the toast in place and restarts its hold. Omitted fields stay. A `clear*` flag
  /// removes a field and cannot be given with that field's new value. The result is checked
  /// whole, by the same rules as [showAuraToast]; an invalid update changes nothing. Leaving
  /// [working] without giving [persistent] again drops persistence. A toast that is no longer
  /// active ignores updates.
  void update({
    String? message,
    AuraBannerTone? tone,
    AuraIconName? icon,
    bool clearIcon = false,
    bool? working,
    String? actionLabel,
    VoidCallback? onAction,
    bool clearAction = false,
    VoidCallback? onTap,
    String? semanticLabel,
    bool clearActivation = false,
    bool? persistent,
    Duration? duration,
    String? closeSemanticLabel,
    bool clearCloseSemanticLabel = false,
  }) {
    if (!_request.isActive) return;
    final String? conflict = clearIcon && icon != null
        ? 'clearIcon cannot be given with icon'
        : clearAction && (actionLabel != null || onAction != null)
        ? 'clearAction cannot be given with actionLabel or onAction'
        : clearActivation && (onTap != null || semanticLabel != null)
        ? 'clearActivation cannot be given with onTap or semanticLabel'
        : clearCloseSemanticLabel && closeSemanticLabel != null
        ? 'clearCloseSemanticLabel cannot be given with closeSemanticLabel'
        : null;
    final ToastContent now = _request.content;
    final ToastContent next = ToastContent(
      message: message ?? now.message,
      tone: tone ?? now.tone,
      icon: clearIcon ? null : icon ?? now.icon,
      hideIcon: now.hideIcon,
      working: working ?? now.working,
      actionLabel: clearAction ? null : actionLabel ?? now.actionLabel,
      onAction: clearAction ? null : onAction ?? now.onAction,
      onTap: clearActivation ? null : onTap ?? now.onTap,
      semanticLabel: clearActivation ? null : semanticLabel ?? now.semanticLabel,
      persistent: persistent ?? (now.working && working == false ? false : now.persistent),
      duration: duration ?? now.duration,
      closeSemanticLabel: clearCloseSemanticLabel ? null : closeSemanticLabel ?? now.closeSemanticLabel,
    );
    final String? problem = conflict ?? next.problem;
    if (problem != null) {
      assert(false, problem);
      return;
    }
    _request.update(next);
  }
}

/// Draws one toast: the dark pill, its glyph or spinner, the message, and optionally an action
/// pill and a close X (toast.md, API: `AuraToast` (renderer)).
///
/// It does no placing, timing or dismissing; [showAuraToast] does. A change of content
/// cross-fades in place over [morphDuration] while the pill stays and its height eases. The
/// colours are the same in light and dark: the pill is always dark. In `material: glass`, over a
/// page declared behind it, the pill is a pane of dark glass and what is on it is unchanged.
class AuraToast extends StatelessWidget {
  const AuraToast({
    super.key,
    required this.message,
    this.tone = AuraBannerTone.neutral,
    this.icon,
    this.hideIcon = false,
    this.working = false,
    this.actionLabel,
    this.onAction,
    this.morphDuration = _morph,
    this.showClose = false,
    this.closeSemanticLabel,
    this.onClose,
    this.onTap,
    this.semanticLabel,
  }) : assert((actionLabel == null) == (onAction == null), 'actionLabel and onAction are given together'),
       assert(onTap == null || actionLabel == null, 'onTap and the action are exclusive'),
       assert(onTap == null || (semanticLabel != null && semanticLabel != ''), 'onTap needs a semanticLabel'),
       assert(
         !showClose || (closeSemanticLabel != null && closeSemanticLabel != ''),
         'showClose needs a closeSemanticLabel',
       );

  /// The text, drawn as written; it wraps and is never cut short.
  final String message;

  /// Picks the glyph and its colour.
  final AuraBannerTone tone;

  /// Replaces the tone's glyph; ignored while [working].
  final AuraIconName? icon;

  /// Drops the glyph and its gap; ignored while [working].
  final bool hideIcon;

  /// Shows a spinner in place of the glyph.
  final bool working;

  /// The label of the outlined pill at the end, given with [onAction].
  final String? actionLabel;
  final VoidCallback? onAction;

  /// How long a change of content cross-fades; zero swaps at once.
  final Duration morphDuration;

  /// Shows the close X, named by [closeSemanticLabel].
  final bool showClose;
  final String? closeSemanticLabel;
  final VoidCallback? onClose;

  /// Makes the glyph and message one button, named by [semanticLabel]. Not with an action.
  final VoidCallback? onTap;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final motion = aura.motion;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Duration morph = reduceMotion ? Duration.zero : morphDuration;
    final bool hasAction = actionLabel != null && onAction != null;
    final bool showGlyph = working || !hideIcon;
    final AuraIconName glyph = icon ?? _toneGlyph(tone);

    final Widget content = _Content(
      // A new look cross-fades; a new callback alone does not.
      key: ValueKey<Object>((message, tone, glyph, showGlyph, working, actionLabel, onTap != null, showClose)),
      message: message,
      tone: tone,
      glyph: glyph,
      showGlyph: showGlyph,
      working: working,
      actionLabel: hasAction ? actionLabel : null,
      onAction: onAction,
      onTap: onTap,
      semanticLabel: semanticLabel,
      closeFollows: showClose,
    );

    final Widget row = Row(
      children: <Widget>[
        Expanded(
          child: morph == Duration.zero
              ? content
              : AnimatedSwitcher(
                  duration: morph,
                  switchInCurve: motion.easeOut,
                  // Run backwards as the old content leaves; flipped, it eases in on the way out.
                  switchOutCurve: motion.accelerate.flipped,
                  layoutBuilder: (Widget? current, List<Widget> previous) => Stack(
                    alignment: AlignmentDirectional.centerStart,
                    children: <Widget>[
                      for (final Widget old in previous) _Settled(key: old.key, leaving: true, child: old),
                      if (current != null) _Settled(key: current.key, leaving: false, child: current),
                    ],
                  ),
                  child: content,
                ),
        ),
        if (showClose)
          Padding(
            padding: EdgeInsetsDirectional.only(
              start: spacing.s2,
              end: spacing.s4,
              top: spacing.s3,
              bottom: spacing.s3,
            ),
            child: _Close(label: closeSemanticLabel!, onTap: onClose),
          ),
      ],
    );

    // Glass only over a page declared behind the toast; every other answer draws the pill as in
    // flat (toast.md, Glass: Stands in).
    final bool glass = AuraGlass.of(context) == AuraGlassForm.full;

    return AuraPart.around(
      id: 'pill-surface',
      builder: (BuildContext context, bool drawn, Widget child) {
        if (glass && drawn) {
          // A pane in the pill's shape; it has its own rim and shadow, so neither the border nor
          // the level 2 shadow is drawn (toast.md, Glass).
          return AuraGlassPane(
            radius: aura.radii.lg,
            tint: colors.surfaces.inverse,
            surface: colors.surfaces.paper,
            frost: _glassFrost,
            // What changes on the pill (the spinner, a press, the morph) paints on its own, so
            // the glass is drawn again only when the toast moves or the page behind it changes.
            child: RepaintBoundary(child: child),
          );
        }
        return DecoratedBox(
          decoration: drawn
              ? BoxDecoration(
                  color: colors.surfaces.inverse,
                  border: Border.all(
                    color: colors.ink.onInverse.withValues(alpha: _borderAlpha),
                    width: _borderWidth,
                  ),
                  borderRadius: BorderRadius.circular(aura.radii.lg),
                  boxShadow: aura.shadows.level2,
                )
              : const BoxDecoration(),
          child: child,
        );
      },
      // The height eases when the new content is taller or shorter: it never jumps.
      child: morph == Duration.zero
          ? row
          : AnimatedSize(duration: morph, curve: motion.standard, child: row),
    );
  }
}

/// The tone's default glyph (toast.md, Variants).
AuraIconName _toneGlyph(AuraBannerTone tone) => switch (tone) {
  AuraBannerTone.neutral => AuraIconName.bell,
  AuraBannerTone.info => AuraIconName.spark,
  AuraBannerTone.success => AuraIconName.check,
  AuraBannerTone.warning => AuraIconName.clock,
  AuraBannerTone.danger => AuraIconName.close,
  AuraBannerTone.brand => AuraIconName.sparkle,
};

/// The glyph colour: from the dark set, so it reads on the dark pill in both modes (toast.md,
/// Variants).
Color _toneColor(AuraOnInverseColors on, AuraBannerTone tone) => switch (tone) {
  AuraBannerTone.neutral => on.inkSecondary,
  AuraBannerTone.info => on.info,
  AuraBannerTone.success => on.positive,
  AuraBannerTone.warning => on.warning,
  AuraBannerTone.danger => on.negative,
  AuraBannerTone.brand => on.brand,
};

/// Content on its way out of a crossfade takes no touches and is not read (toast.md,
/// Accessibility). The same wrapper either way, so content keeps its state as it starts to leave.
class _Settled extends StatelessWidget {
  const _Settled({super.key, required this.leaving, required this.child});

  final bool leaving;
  final Widget child;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    ignoring: leaving,
    child: ExcludeSemantics(excluding: leaving, child: child),
  );
}

/// The part that cross-fades: the body (glyph and message) and the action pill.
class _Content extends StatelessWidget {
  const _Content({
    super.key,
    required this.message,
    required this.tone,
    required this.glyph,
    required this.showGlyph,
    required this.working,
    required this.actionLabel,
    required this.onAction,
    required this.onTap,
    required this.semanticLabel,
    required this.closeFollows,
  });

  final String message;
  final AuraBannerTone tone;
  final AuraIconName glyph;
  final bool showGlyph;
  final bool working;
  final String? actionLabel;
  final VoidCallback? onAction;
  final VoidCallback? onTap;
  final String? semanticLabel;

  /// The close X sits after this content, so the end padding is its.
  final bool closeFollows;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final bool hasAction = actionLabel != null;
    final bool last = !hasAction && !closeFollows;
    // With an action or a close the row is as tall as their 44 tap area plus the padding; the
    // body takes that height too, so its press covers the pill from edge to edge.
    final double rowMin = hasAction || closeFollows ? aura.affordance.touchTarget + 2 * spacing.s3 : 0;
    final TextStyle style = aura.typography.body(color: colors.ink.onInverse);
    // The glyph sits on the message's first line, however large the text.
    final double line = MediaQuery.textScalerOf(context).scale(style.fontSize!) * style.height!;

    final Widget? leading = !showGlyph
        ? null
        : AuraPart(
            id: 'leading-glyph',
            child: working
                ? AuraSpinner(size: spacing.s4, stroke: _spinnerStroke, color: colors.ink.onInverse)
                : AuraIcon(name: glyph, size: _glyph, color: _toneColor(colors.onInverse, tone)),
          );

    // Read once, as the message: the glyph and the drawn text are left out (toast.md,
    // Accessibility).
    final Widget text = Semantics(
      container: true,
      liveRegion: true,
      label: message,
      child: ExcludeSemantics(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            if (leading != null) ...<Widget>[
              SizedBox(height: line, child: Center(child: leading)),
              SizedBox(width: spacing.s3),
            ],
            Expanded(
              child: AuraPart(
                id: 'message',
                // A fresh style: no inherited line limit or ellipsis reaches the message.
                child: DefaultTextStyle(style: style, child: Text(message)),
              ),
            ),
          ],
        ),
      ),
    );

    Widget body = ConstrainedBox(
      constraints: BoxConstraints(minHeight: rowMin),
      child: Padding(
        padding: EdgeInsetsDirectional.only(
          start: spacing.s4,
          end: last ? spacing.s4 : 0,
          top: spacing.s3,
          bottom: spacing.s3,
        ),
        child: Align(alignment: AlignmentDirectional.centerStart, heightFactor: 1, child: text),
      ),
    );
    final VoidCallback? tap = onTap;
    if (tap != null) {
      final Radius corner = Radius.circular(aura.radii.lg);
      body = _InversePressable(
        onTap: tap,
        borderRadius: BorderRadiusDirectional.horizontal(start: corner, end: last ? corner : Radius.zero),
        semanticLabel: semanticLabel!,
        // The message keeps its own live-region node inside the button.
        readChild: true,
        tapTarget: AuraTapTarget.standard,
        // Inside the body's edge, so the whole ring lies on the pill.
        ringGap: -spacing.s1,
        child: body,
      );
    }

    return Row(
      children: <Widget>[
        Expanded(child: body),
        if (hasAction)
          Padding(
            padding: EdgeInsetsDirectional.only(
              start: spacing.s3,
              end: closeFollows ? 0 : spacing.s4,
              top: spacing.s3,
              bottom: spacing.s3,
            ),
            child: _ActionPill(label: actionLabel!, onTap: onAction!),
          ),
      ],
    );
  }
}

/// A press on the dark pill: `ink.onInverse` at the tint opacity, so it shows on the inverse bed
/// in both modes. Keyboard focus and Enter or Space as well, with the focus ring in
/// `ink.onInverse`: `wayfinding.focus` is the pill's own colour in light mode.
class _InversePressable extends StatelessWidget {
  const _InversePressable({
    required this.onTap,
    required this.borderRadius,
    required this.semanticLabel,
    required this.readChild,
    required this.tapTarget,
    this.ringGap,
    required this.child,
  });

  final VoidCallback onTap;
  final BorderRadiusGeometry borderRadius;
  final String semanticLabel;

  /// Whether the child's own semantics stay, as the message's live region does in the body.
  final bool readChild;
  final AuraTapTarget tapTarget;

  /// From the control's edge to the ring; null is the canonical 2 outside.
  final double? ringGap;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = aura.colors.ink.onInverse;
    return AuraPressable(
      onTap: onTap,
      treatment: AuraPressTreatment.darken,
      fillColor: ink.withValues(alpha: 0),
      pressedFillColor: ink.withValues(alpha: aura.affordance.tintOpacity),
      contentColor: ink,
      borderRadius: borderRadius,
      haptic: AuraPressHaptic.selection,
      tapTarget: tapTarget,
      semanticLabel: semanticLabel,
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
        visible: focusVisible,
        borderRadius: borderRadius,
        color: ink,
        gap: ringGap,
        fade: aura.motion.durBase,
        child: child,
      ),
      // The pressable's node carries the label.
      child: readChild ? child : ExcludeSemantics(child: child),
    );
  }
}

/// The outlined action pill: 40 drawn in a 44 tap area (toast.md, Sizes / Dimensions).
class _ActionPill extends StatelessWidget {
  const _ActionPill({required this.label, required this.onTap});

  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = aura.colors.ink.onInverse;
    final BorderRadius pill = BorderRadius.circular(aura.radii.pill);
    return _InversePressable(
      onTap: onTap,
      borderRadius: pill,
      semanticLabel: label,
      readChild: false,
      tapTarget: AuraTapTarget.minimum,
      child: AuraPart(
        id: 'action-pill',
        child: DecoratedBox(
          decoration: BoxDecoration(
            border: Border.all(color: ink.withValues(alpha: _actionBorderAlpha), width: _borderWidth),
            borderRadius: pill,
          ),
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: aura.spacing.s3, vertical: aura.spacing.s2),
            child: Text(label, style: aura.typography.label(color: ink), softWrap: false),
          ),
        ),
      ),
    );
  }
}

/// The close X: a 16 glyph in a 44 x 44 target that compresses when pressed (toast.md, States).
class _Close extends StatelessWidget {
  const _Close({required this.label, required this.onTap});

  final String label;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double target = aura.affordance.touchTarget;
    final BorderRadius circle = BorderRadius.circular(target / 2);
    final VoidCallback? tap = onTap;
    return AuraPressable(
      onTap: tap,
      treatment: AuraPressTreatment.compress,
      borderRadius: circle,
      contentColor: aura.colors.ink.onInverse,
      haptic: AuraPressHaptic.selection,
      tapTarget: AuraTapTarget.minimum,
      semanticLabel: label,
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
        visible: focusVisible,
        borderRadius: circle,
        color: aura.colors.ink.onInverse,
        fade: aura.motion.durBase,
        child: child,
      ),
      child: AuraPart(
        id: 'close',
        child: SizedBox.square(
          dimension: target,
          child: Center(
            child: AuraIcon(name: AuraIconName.close, size: aura.spacing.s4, color: aura.colors.ink.onInverse),
          ),
        ),
      ),
    );
  }
}
