import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import 'badge_format.dart';
import 'badge_pulse.dart';

/// The outline's border (badge.md, Sizes / Dimensions: Border).
const double _borderWidth = 1;

/// The label's line box is forced to its font size (badge.md, Sizes / Dimensions).
const double _labelLineHeight = 1;

/// Counts above this read `9+` (badge.md, Layout & behaviour).
const int _countCap = 9;

/// The seven tones (badge.md, Variants).
enum AuraBadgeTone { success, warning, danger, info, neutral, brand, accent }

/// The four looks (badge.md, Variants).
enum AuraBadgeVariant {
  /// Tone fill under tone ink. The default.
  soft,

  /// Tone fill under brand ink.
  solid,

  /// A 1px tone edge, no fill.
  outline,

  /// Only the dot.
  dot,
}

/// The sizes (badge.md, Sizes / Dimensions). `xs` is dot-only: a labelled `xs` badge takes `sm`.
enum AuraBadgeSize { xs, sm, md, lg }

/// A small status pill that labels a row or value in one or two words (badge.md).
///
/// Inert: it takes no press, no hover and no focus.
class AuraBadge extends StatelessWidget {
  const AuraBadge({
    super.key,
    required this.label,
    this.tone = AuraBadgeTone.neutral,
    this.variant = AuraBadgeVariant.soft,
    this.size = AuraBadgeSize.sm,
    this.icon,
    this.iconFilled = false,
    this.dot = false,
    this.pulse = false,
    this.semanticLabel,
  }) : _label = null,
       _impressions = false;

  /// A count: the number, or `9+` above nine.
  const AuraBadge.count({
    super.key,
    required int count,
    this.tone = AuraBadgeTone.neutral,
    this.variant = AuraBadgeVariant.soft,
    this.size = AuraBadgeSize.sm,
  }) : assert(count >= 0, 'a badge count is never negative'),
       label = count > _countCap ? '$_countCap+' : '$count',
       _label = null,
       icon = null,
       iconFilled = false,
       dot = false,
       pulse = false,
       semanticLabel = null,
       _impressions = false;

  /// How many people reacted: a heart (solid when [mine]) and a compact count.
  const AuraBadge.impressions({
    super.key,
    required int count,
    required bool mine,
    required String this.semanticLabel,
    this.size = AuraBadgeSize.sm,
  }) : assert(count >= 0, 'a badge count is never negative'),
       label = '',
       _label = count,
       tone = AuraBadgeTone.neutral,
       variant = AuraBadgeVariant.soft,
       icon = AuraIconName.heart,
       iconFilled = mine,
       dot = false,
       pulse = false,
       _impressions = true;

  /// Visible text. Empty for a dot-only badge.
  final String label;
  final AuraBadgeTone tone;
  final AuraBadgeVariant variant;
  final AuraBadgeSize size;

  /// Leading glyph.
  final AuraIconName? icon;

  /// The solid glyph of [icon].
  final bool iconFilled;

  /// A leading status dot.
  final bool dot;

  /// Pulses the dot; no effect without one.
  final bool pulse;

  /// Spoken in place of [label].
  final String? semanticLabel;

  final int? _label;
  final bool _impressions;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final _Ink ink = _Ink.of(context, tone, variant, impressions: _impressions);
    final String text = _impressions
        ? formatBadgeCount(_label!, locale: Localizations.maybeLocaleOf(context))
        : label;
    final String spoken = semanticLabel ?? text;

    final bool large = size == AuraBadgeSize.md;
    final double dotSize = large ? spacing.badgeDotLarge : spacing.badgeDot;
    final double pulseBox = large ? spacing.badgePulseExtentLarge : spacing.badgePulseExtent;

    if (variant == AuraBadgeVariant.dot) {
      return Semantics(
        container: true,
        excludeSemantics: true,
        label: spoken,
        child: BadgeDot(
          diameter: dotSize,
          pulseExtent: pulseBox,
          color: ink.dot,
          pulse: pulse,
          boxed: true,
        ),
      );
    }

    // A labelled `xs` takes `sm` metrics.
    final AuraBadgeSize metrics = size == AuraBadgeSize.xs ? AuraBadgeSize.sm : size;
    final (double padX, double padY) = switch (metrics) {
      AuraBadgeSize.md => (spacing.badgePadMdX, spacing.badgePadMdY),
      AuraBadgeSize.lg => (spacing.badgePadLgX, spacing.badgePadLgY),
      _ => (spacing.s2, spacing.badgePadSmY),
    };
    final TextStyle role = aura.typography.badge;
    final double iconSize = role.fontSize! + spacing.badgePadSmY;
    final Color iconTint = _impressions ? aura.colors.reaction.heart : ink.foreground;

    final Widget pill = AuraPart.around(
      id: 'container',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: ink.fill,
                border: ink.border == null ? null : Border.all(color: ink.border!, width: _borderWidth),
                borderRadius: BorderRadius.circular(aura.radii.pill),
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: padX, vertical: padY),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            if (dot) ...<Widget>[
              BadgeDot(
                diameter: dotSize,
                pulseExtent: pulseBox,
                color: ink.dot,
                pulse: pulse,
                boxed: false,
              ),
              SizedBox(width: spacing.badgeGap),
            ],
            if (icon != null) ...<Widget>[
              // The glyph is taller than the 12 high line box; it spills into the padding so the
              // pill keeps its stated height (badge.md, Sizes / Dimensions).
              SizedBox(
                width: iconSize,
                height: MediaQuery.textScalerOf(context).scale(role.fontSize!),
                child: OverflowBox(
                  minHeight: iconSize,
                  maxHeight: iconSize,
                  child: AuraPart(
                    id: 'icon',
                    child: AuraIcon(name: icon!, size: iconSize, color: iconTint, filled: iconFilled),
                  ),
                ),
              ),
              if (text.isNotEmpty) SizedBox(width: spacing.s1),
            ],
            if (text.isNotEmpty)
              Flexible(
                child: AuraPart(
                  id: 'label',
                  child: _Label(text: text, style: role, color: ink.foreground),
                ),
              ),
          ],
        ),
      ),
    );

    return Semantics(
      container: true,
      excludeSemantics: true,
      label: spoken,
      child: _Eased(child: pill),
    );
  }
}

/// Eases the pill's width to a new label (badge.md, States: Label changes).
class _Eased extends StatelessWidget {
  const _Eased({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final motion = context.aura.motion;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    return AnimatedSize(
      duration: still ? Duration.zero : motion.durBase,
      curve: motion.standard,
      alignment: AlignmentDirectional.centerStart,
      child: child,
    );
  }
}

/// The label: one line, ellipsised, cross-fading when its text changes.
class _Label extends StatelessWidget {
  const _Label({required this.text, required this.style, required this.color});

  final String text;
  final TextStyle style;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final motion = context.aura.motion;
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    // Lining figures; tabular only when the label has no letters (badge.md, Sizes / Dimensions).
    final bool hasLetters = text.contains(RegExp(r'\p{L}', unicode: true));
    final TextStyle drawn = style.copyWith(
      color: color,
      height: _labelLineHeight,
      leadingDistribution: TextLeadingDistribution.even,
      fontFeatures: <FontFeature>[
        if (!hasLetters) const FontFeature.tabularFigures(),
        const FontFeature.liningFigures(),
      ],
    );
    return AnimatedSwitcher(
      duration: still ? Duration.zero : motion.durBase,
      switchInCurve: motion.standard,
      switchOutCurve: motion.standard,
      layoutBuilder: (Widget? current, List<Widget> previous) => Stack(
        alignment: AlignmentDirectional.centerStart,
        children: <Widget>[...previous, ?current],
      ),
      child: Text(
        text,
        key: ValueKey<String>(text),
        style: drawn,
        maxLines: 1,
        softWrap: false,
        overflow: TextOverflow.ellipsis,
        textHeightBehavior: const TextHeightBehavior(
          applyHeightToFirstAscent: true,
          applyHeightToLastDescent: true,
          leadingDistribution: TextLeadingDistribution.even,
        ),
      ),
    );
  }
}

/// The colours of one badge (badge.md, Variants).
class _Ink {
  const _Ink({required this.fill, required this.border, required this.foreground, required this.dot});

  final Color? fill;
  final Color? border;
  final Color foreground;
  final Color dot;

  static _Ink of(
    BuildContext context,
    AuraBadgeTone tone,
    AuraBadgeVariant variant, {
    required bool impressions,
  }) {
    final colors = context.aura.colors;
    // (color, soft, softForeground)
    final (Color color, Color soft, Color softInk) = switch (tone) {
      AuraBadgeTone.success => (colors.positive.color, colors.positive.soft, colors.positive.color),
      AuraBadgeTone.warning => (colors.warning.color, colors.warning.soft, colors.warning.color),
      AuraBadgeTone.danger => (colors.negative.color, colors.negative.soft, colors.negative.color),
      AuraBadgeTone.info => (colors.info.color, colors.info.soft, colors.info.color),
      AuraBadgeTone.neutral => (colors.ink.secondary, colors.neutral.soft, colors.ink.secondary),
      AuraBadgeTone.brand => (colors.brand.primary, colors.brand.soft, colors.brand.press),
      AuraBadgeTone.accent => (colors.brand.accent, colors.brand.accentSoft, colors.brand.accent),
    };
    return switch (variant) {
      // The impressions badge keeps the muted surface: the heart's contrast is stated on it
      // (badge.md, Variants).
      AuraBadgeVariant.soft => _Ink(
        fill: impressions ? colors.surfaces.surface2 : soft,
        border: null,
        foreground: softInk,
        dot: color,
      ),
      // The dot would vanish into a fill of its own colour, so it takes the label's ink.
      AuraBadgeVariant.solid => _Ink(
        fill: color,
        border: null,
        foreground: colors.brand.ink,
        dot: colors.brand.ink,
      ),
      AuraBadgeVariant.outline => _Ink(fill: null, border: color, foreground: color, dot: color),
      AuraBadgeVariant.dot => _Ink(fill: null, border: null, foreground: color, dot: color),
    };
  }
}
