import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../badge/badge.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../motion_primitives/motion_primitives.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The top of a sheet: an optional small label, a title, an optional subtitle and status, a
/// second action, and a round Close button that is always there (sheet-header.md).
///
/// It draws no padding of its own; the sheet supplies it. Null [onClose] keeps Close visible and
/// disabled.
class AuraSheetHeader extends StatelessWidget {
  const AuraSheetHeader({
    super.key,
    required this.title,
    required this.closeSemanticLabel,
    required this.onClose,
    this.kicker,
    this.kickerAccessory,
    this.subtitle,
    this.badgeLabel,
    this.badgeTone = AuraBadgeTone.neutral,
    this.action,
    this.stepTransition,
    this.autofocusClose = false,
  }) : assert(title != '', 'a sheet header needs a title'),
       assert(closeSemanticLabel != '', 'Close needs a spoken label'),
       assert(kickerAccessory == null || kicker != null, 'the accessory shares the kicker row');

  /// The sheet's title; wraps.
  final String title;

  /// Small label above the title.
  final String? kicker;

  /// Compact content sharing the kicker row. Needs [kicker].
  final Widget? kickerAccessory;

  /// Supporting line under the title.
  final String? subtitle;

  /// A worded status badge after the subtitle.
  final String? badgeLabel;
  final AuraBadgeTone badgeTone;

  /// A second action before Close, usually an [AuraSheetHeaderAction].
  final Widget? action;

  /// The step controller of a sheet that changes step in place.
  final AuraStepTransitionController? stepTransition;

  /// Spoken label of Close.
  final String closeSemanticLabel;

  /// Null keeps Close visible but disabled.
  final VoidCallback? onClose;

  /// Starts keyboard focus on Close.
  final bool autofocusClose;

  static bool _has(String? s) => s != null && s.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final spacing = context.aura.spacing;
    final bool hasBadge = _has(badgeLabel);
    final bool hasKicker = _has(kicker);
    final bool hasSubtitle = _has(subtitle);
    // A title alone centres against Close; anything richer sits at the top so Close is level
    // with the first line.
    final bool titleOnly = !hasKicker && !hasSubtitle && !hasBadge;

    final String spoken = <String>[
      if (hasKicker) kicker!,
      title,
      if (hasSubtitle) subtitle!,
      if (hasBadge) badgeLabel!,
    ].join(', ');

    Widget identity = _group(
      'identity',
      _Identity(
        title: title,
        kicker: hasKicker ? kicker : null,
        kickerAccessory: kickerAccessory,
        subtitle: hasSubtitle ? subtitle : null,
        badgeLabel: hasBadge ? badgeLabel : null,
        badgeTone: badgeTone,
      ),
    );
    final AuraStepTransitionController? step = stepTransition;
    if (step != null) {
      // How far the identity travels while a step changes (sheet-header.md, Motion).
      final double travel = context.aura.motion.stepTravel;
      identity = ListenableBuilder(
        listenable: step,
        child: identity,
        builder: (BuildContext context, Widget? child) => Opacity(
          opacity: step.visibility,
          child: Transform.translate(
            offset: Offset(0, travel * (1 - step.visibility) * (step.isLeaving ? -1 : 1)),
            child: child,
          ),
        ),
      );
    }
    // One heading stop; a live region only while it steps. Close stays its own stop.
    identity = Semantics(
      container: true,
      header: true,
      liveRegion: step != null,
      label: spoken,
      child: ExcludeSemantics(child: identity),
    );

    final Widget close = AuraPart(
      id: 'close',
      child: _Close(semanticLabel: closeSemanticLabel, onClose: onClose, autofocus: autofocusClose),
    );
    Widget trailing = Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        if (action != null) ...<Widget>[
          AuraPart(id: 'action', child: action!),
          SizedBox(width: spacing.s1),
        ],
        close,
      ],
    );
    // Close keeps its tap area round its circle; at the top, lift the pair so the circle meets
    // the row's top edge. Paint only: the row's layout stays.
    if (!titleOnly) {
      final double lift = (context.aura.affordance.standardTapTarget - _closeSide(spacing)) / 2;
      trailing = Transform.translate(offset: Offset(0, -lift), child: trailing);
    }

    return Row(
      crossAxisAlignment: titleOnly ? CrossAxisAlignment.center : CrossAxisAlignment.start,
      children: <Widget>[
        Expanded(child: identity),
        SizedBox(width: spacing.s2),
        trailing,
      ],
    );
  }
}

/// Close's circle: `s8` + `s1` (sheet-header.md, Sizes / Dimensions: Close).
double _closeSide(AuraSpacing s) => s.s8 + s.s1;

/// The second button of a sheet's head: the glyph alone in the place of a circle the size of
/// Close's, with no fill and no edge, level with Close (sheet-header.md, Sizes / Dimensions).
/// Null [onPressed] keeps it visible, with a quiet glyph.
class AuraSheetHeaderAction extends StatelessWidget {
  const AuraSheetHeaderAction({
    super.key,
    required this.icon,
    required this.semanticLabel,
    required this.onPressed,
  }) : assert(semanticLabel != '', 'the action needs a spoken label');

  final AuraIconName icon;
  final String semanticLabel;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) =>
      _HeadButton(icon: icon, semanticLabel: semanticLabel, onTap: onPressed, fill: null);
}

/// Close: a round icon-only button on `surfaces.surface2`, with no border, in a tap area of at
/// least 48 (sheet-header.md, Sizes / Dimensions; States).
class _Close extends StatelessWidget {
  const _Close({required this.semanticLabel, required this.onClose, required this.autofocus});

  final String semanticLabel;
  final VoidCallback? onClose;
  final bool autofocus;

  @override
  Widget build(BuildContext context) => _HeadButton(
    icon: AuraIconName.close,
    semanticLabel: semanticLabel,
    onTap: onClose,
    fill: context.aura.colors.surfaces.surface2,
    autofocus: autofocus,
  );
}

/// The round icon-only button both head buttons are. No button kind draws this look, so it
/// stands on the pressable, with the press, haptic and ring an icon-only button has. Unavailable
/// keeps the fill; only the glyph goes quiet.
class _HeadButton extends StatelessWidget {
  const _HeadButton({
    required this.icon,
    required this.semanticLabel,
    required this.onTap,
    required this.fill,
    this.autofocus = false,
  });

  final AuraIconName icon;
  final String semanticLabel;
  final VoidCallback? onTap;
  final Color? fill;
  final bool autofocus;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final motion = aura.motion;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final double side = _closeSide(aura.spacing);
    final BorderRadius round = BorderRadius.circular(aura.radii.pill);
    final Color ink = onTap == null ? colors.ink.quaternary : colors.ink.primary;

    return AuraPressable(
      onTap: onTap,
      disabled: onTap == null,
      autofocus: autofocus,
      treatment: AuraPressTreatment.compress,
      borderRadius: round,
      contentColor: ink,
      semanticLabel: semanticLabel,
      // The canonical ring round the circle, on the control clock, as an icon-only button's.
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
          AuraFocusRing(visible: focusVisible, borderRadius: round, fade: motion.durBase, child: child),
      // The pressable's node carries the label, so the glyph is not read.
      child: ExcludeSemantics(
        child: DecoratedBox(
          decoration: BoxDecoration(color: fill, shape: BoxShape.circle),
          child: SizedBox.square(
            dimension: side,
            child: Center(
              child: TweenAnimationBuilder<Color?>(
                tween: ColorTween(end: ink),
                duration: reduceMotion ? Duration.zero : motion.durBase,
                curve: motion.standard,
                builder: (BuildContext context, Color? shown, Widget? _) =>
                    AuraIcon(name: icon, size: aura.spacing.s5, color: shown),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The text column: kicker row, title, supporting row.
class _Identity extends StatelessWidget {
  const _Identity({
    required this.title,
    required this.kicker,
    required this.kickerAccessory,
    required this.subtitle,
    required this.badgeLabel,
    required this.badgeTone,
  });

  final String title;
  final String? kicker;
  final Widget? kickerAccessory;
  final String? subtitle;
  final String? badgeLabel;
  final AuraBadgeTone badgeTone;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final ink = aura.colors.ink;

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        if (kicker != null) ...<Widget>[
          _group(
            'kicker-row',
            Wrap(
              spacing: spacing.s3,
              runSpacing: spacing.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: <Widget>[
                AuraPart(
                  id: 'kicker',
                  child: Text(kicker!, style: aura.typography.kicker(color: ink.secondary)),
                ),
                if (kickerAccessory != null) AuraPart(id: 'kicker-accessory', child: kickerAccessory!),
              ],
            ),
          ),
          SizedBox(height: spacing.s1),
        ],
        AuraPart(
          id: 'title',
          child: Text(title, style: aura.typography.sheetTitle(color: ink.primary)),
        ),
        if (subtitle != null || badgeLabel != null) ...<Widget>[
          SizedBox(height: spacing.s1),
          _group(
            'supporting-row',
            Wrap(
              spacing: spacing.s2,
              runSpacing: spacing.s1,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: <Widget>[
                if (subtitle != null)
                  AuraPart(
                    id: 'subtitle',
                    child: Text(subtitle!, style: aura.typography.body(color: ink.secondary)),
                  ),
                if (badgeLabel != null)
                  AuraPart(
                    id: 'status-badge',
                    child: AuraBadge(label: badgeLabel!, tone: badgeTone, dot: true),
                  ),
              ],
            ),
          ),
        ],
      ],
    );
  }
}

/// A named piece that only groups others, so the parts inside it keep their own names.
Widget _group(String id, Widget child) =>
    AuraPart.around(id: id, child: child);
