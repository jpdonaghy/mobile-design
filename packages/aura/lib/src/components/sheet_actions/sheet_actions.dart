import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../button/button.dart';
import '../icon/icon.dart';
import '../motion_primitives/motion_primitives.dart';
import '../part/part.dart';

/// One button of a sheet's footer (sheet-actions.md, API).
@immutable
class AuraSheetAction {
  const AuraSheetAction({
    this.key,
    required this.label,
    required this.onPressed,
    this.icon,
    this.loading = false,
    this.semanticLabel,
  });

  /// Forwarded to the rendered button.
  final Key? key;

  /// The label, drawn as written.
  final String label;

  /// Null makes the action unavailable. Only a secondary may be: the primary is always enabled,
  /// so validate on commit and say what is wrong on the field or in `status`.
  final VoidCallback? onPressed;

  /// A trailing glyph, such as `plus` for a create action.
  final AuraIconName? icon;

  /// Progress while the committed action is in flight.
  final bool loading;

  /// Spoken in place of [label], when the label alone is a receipt rather than an action
  /// (the date sheet's "Oct 12 – Oct 14" is read as "Use Oct 12 – Oct 14").
  final String? semanticLabel;
}

/// How the status line reads (sheet-actions.md, Variants: + `status`).
enum AuraSheetStatusTone {
  /// `ink.secondary`: a count or a requirement.
  neutral,

  /// `negative.color`, on one line: what is wrong.
  negative,
}

/// The buttons at the bottom of a sheet: the main one on top, an optional quiet one under it,
/// both the full width, with an optional status line and a row of the caller's above them
/// (sheet-actions.md).
///
/// The sheet owns the outer insets and the line above. Give [stepTransition] when the sheet
/// changes step in place, so the secondary fades with the step and the footer grows and shrinks
/// under the primary as it comes and goes.
class AuraSheetActions extends StatelessWidget {
  const AuraSheetActions({
    super.key,
    this.primary,
    this.secondary,
    this.status,
    this.statusTone = AuraSheetStatusTone.neutral,
    this.reserveStatus = false,
    this.detail,
    this.stepTransition,
  }) : assert(primary != null || secondary != null, 'AuraSheetActions needs a primary or a secondary.');

  /// The flow's outcome: a brand button on top.
  final AuraSheetAction? primary;

  /// The quiet alternative (Back, Not now): a ghost button under the primary.
  final AuraSheetAction? secondary;

  /// A caption above everything else, announced when it changes.
  final String? status;

  /// Neutral, or negative for a message that says what is wrong.
  final AuraSheetStatusTone statusTone;

  /// Keeps the status line's one line of room while it has no words, so the buttons do not jump
  /// when a message comes.
  final bool reserveStatus;

  /// One row of the caller's between the status and the buttons.
  final Widget? detail;

  /// The step controller of a sheet that changes in place.
  final AuraStepTransitionController? stepTransition;

  @override
  Widget build(BuildContext context) {
    final AuraSheetAction? main = primary, quiet = secondary;
    assert(main == null || main.onPressed != null, 'The primary is never disabled: validate on commit.');
    final aura = context.aura;
    final double gap = aura.spacing.s2;
    final AuraStepTransitionController? steps = stepTransition;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final String words = status ?? '';
    final Widget? row = detail;

    // The secondary, with its gap under the primary, belongs to the step when there is one.
    Widget? slot = quiet == null
        ? null
        : Padding(
            padding: EdgeInsets.only(top: main == null ? 0 : gap),
            child: AuraPart(
              id: 'secondary',
              child: _button(quiet, variant: AuraButtonVariant.ghost, animateLabel: false),
            ),
          );
    if (slot != null && steps != null) {
      // It fades with the step, and is inert and unheard while the step changes
      // (sheet-actions.md, Motion).
      slot = ListenableBuilder(
        listenable: steps,
        child: slot,
        builder: (BuildContext context, Widget? child) => IgnorePointer(
          ignoring: steps.isTransitioning,
          child: ExcludeSemantics(
            excluding: steps.isTransitioning,
            child: Opacity(opacity: steps.visibility, child: child),
          ),
        ),
      );
    }
    if (steps != null && !reduceMotion) {
      // Anchored at its top: the footer grows and shrinks under the primary, which stays put.
      slot = AnimatedSize(
        alignment: AlignmentDirectional.topStart,
        duration: aura.motion.durSlow,
        curve: aura.motion.assistantEaseInOut,
        clipBehavior: Clip.none,
        child: slot ?? const SizedBox.shrink(),
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        if (words.isNotEmpty || reserveStatus) ...<Widget>[
          AuraPart(id: 'status-line', child: _StatusLine(words: words, tone: statusTone)),
          SizedBox(height: gap),
        ],
        if (row != null) ...<Widget>[
          AuraPart.around(id: 'detail', child: row),
          SizedBox(height: gap),
        ],
        if (main != null)
          AuraPart(
            id: 'primary',
            // A step change swaps the carried action's label in place.
            child: _button(main, variant: AuraButtonVariant.primary, animateLabel: steps != null),
          ),
        ?slot,
      ],
    );
  }

  Widget _button(AuraSheetAction action, {required AuraButtonVariant variant, required bool animateLabel}) {
    final Widget button = AuraButton(
      key: action.key,
      label: action.label,
      variant: variant,
      icon: action.icon,
      loading: action.loading,
      full: true,
      animateLabelChanges: animateLabel,
      onPressed: action.onPressed,
    );
    final String? spoken = action.semanticLabel;
    if (spoken == null) return button;
    final VoidCallback? tap = action.loading ? null : action.onPressed;
    // The host words the action out loud; the button's own label is not read as well.
    return Semantics(
      container: true,
      button: true,
      enabled: tap != null,
      label: spoken,
      onTap: tap,
      excludeSemantics: true,
      child: button,
    );
  }
}

/// The caption over the actions: a live region, start aligned on the full width. A negative one
/// holds one line; a reserved one keeps that line while it is empty.
class _StatusLine extends StatelessWidget {
  const _StatusLine({required this.words, required this.tone});

  final String words;
  final AuraSheetStatusTone tone;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool negative = tone == AuraSheetStatusTone.negative;
    final TextStyle style = aura.typography.bodySmall(
      color: negative ? aura.colors.negative.color : aura.colors.ink.secondary,
    );
    // The node stays while the words come and go, so each new message is read out.
    return Semantics(
      container: true,
      liveRegion: true,
      child: Align(
        alignment: AlignmentDirectional.centerStart,
        child: Text(
          words,
          style: style,
          maxLines: negative ? 1 : null,
          overflow: negative ? TextOverflow.ellipsis : null,
          // One line tall with no words, as with them.
          strutStyle: StrutStyle.fromTextStyle(style, forceStrutHeight: true),
        ),
      ),
    );
  }
}
