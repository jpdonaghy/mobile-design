import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The label form's icons (text-button.md, Sizes / Dimensions).
const double _glyph = 18;

/// The default icon-only box and its glyph (text-button.md, Sizes / Dimensions).
const double _iconOnlyBox = 36;
const double _iconOnlyGlyph = 20;

/// A sized icon-only button's box is its glyph plus this on each axis: `s2`; with
/// `alignToBaseline` the height adds only `s1` (text-button.md, Sizes / Dimensions).
const double _sizedExtra = 8;
const double _sizedExtraBaseline = 4;

/// The disabled outline (text-button.md, States).
const double _borderWidth = 1;

/// The colour weight of a text button (text-button.md, Variants).
enum AuraTextButtonEmphasis {
  /// The primary affordance in guest space: `wayfinding.link`.
  brand,

  /// Quieter, keeping brand colour out of content: `ink.primary`.
  ink,

  /// Supporting header and action copy, in smaller type: `ink.secondary`.
  muted,

  /// Remove, discard or sign out only: `negative.color`.
  destructive,
}

/// A plain text action with no fill or border (text-button.md).
///
/// Colour applies to the label and icons together. Null [onPressed] makes it unavailable: it
/// keeps its layout and its tap floor, and is announced as a disabled button. Available, it is a
/// tab stop, and after a key it rings its own box, not the tap floor. The text button is
/// stateless; the caller owns what it does.
class AuraTextButton extends StatelessWidget {
  const AuraTextButton({
    super.key,
    required String this.label,
    this.emphasis = AuraTextButtonEmphasis.brand,
    this.leadingIcon,
    this.trailingIcon,
    this.underline = false,
    this.onPressed,
    this.alignToBaseline = false,
    this.tapTarget = AuraTapTarget.standard,
    this.beatBeforeTap = false,
  }) : icon = null,
       semanticsLabel = null,
       size = null;

  /// One glyph in a round box, with no visible label. [semanticsLabel] is what screen readers
  /// announce. [size] is the glyph's size; null is the default 36 box with a 20 glyph.
  const AuraTextButton.iconOnly({
    super.key,
    required AuraIconName this.icon,
    required String this.semanticsLabel,
    this.emphasis = AuraTextButtonEmphasis.ink,
    this.onPressed,
    this.alignToBaseline = false,
    this.tapTarget = AuraTapTarget.standard,
    this.beatBeforeTap = false,
    this.size,
  }) : label = null,
       leadingIcon = null,
       trailingIcon = null,
       underline = false;

  /// The action text, drawn as written. Null for an icon-only button.
  final String? label;

  /// An icon-only button's spoken name.
  final String? semanticsLabel;

  /// The only glyph of an icon-only button.
  final AuraIconName? icon;

  final AuraTextButtonEmphasis emphasis;

  /// An 18 px glyph before the label, at the logical start.
  final AuraIconName? leadingIcon;

  /// An 18 px glyph after the label, at the logical end.
  final AuraIconName? trailingIcon;

  /// Underlines the label in its colour. The label form only.
  final bool underline;

  /// Null: unavailable.
  final VoidCallback? onPressed;

  /// Pins the visual to the bottom of the hit area instead of centring it.
  final bool alignToBaseline;

  final AuraTapTarget tapTarget;

  /// Holds `motion.tapBeat` between the touch-down haptic and [onPressed].
  final bool beatBeforeTap;

  /// An icon-only button's glyph size.
  final double? size;

  bool get _iconOnly => label == null;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool unavailable = onPressed == null;
    final Color ink = unavailable
        ? colors.ink.quaternary
        : switch (emphasis) {
            AuraTextButtonEmphasis.brand => colors.wayfinding.link,
            AuraTextButtonEmphasis.ink => colors.ink.primary,
            AuraTextButtonEmphasis.muted => colors.ink.secondary,
            AuraTextButtonEmphasis.destructive => colors.negative.color,
          };
    final BorderRadius corners = BorderRadius.circular(_iconOnly ? aura.radii.pill : aura.radii.sm);

    final Widget content = _iconOnly
        ? _IconOnlyBox(icon: icon!, color: ink, size: size, alignToBaseline: alignToBaseline)
        : _LabelRow(
            label: label!,
            color: ink,
            muted: emphasis == AuraTextButtonEmphasis.muted,
            leadingIcon: leadingIcon,
            trailingIcon: trailingIcon,
            underline: underline,
            alignToBaseline: alignToBaseline,
          );

    return AuraPart.around(
      id: 'hit-area',
      child: AuraPressable(
        onTap: onPressed,
        disabled: unavailable,
        // Unavailable is the one state with a fill and an outline; the others only wash.
        treatment: unavailable ? AuraPressTreatment.darken : AuraPressTreatment.tint,
        borderRadius: corners,
        fillColor: unavailable ? colors.surfaces.surface2 : null,
        pressedFillColor: unavailable ? colors.surfaces.surface2 : null,
        border: unavailable ? Border.all(color: colors.hairlines.line, width: _borderWidth) : null,
        contentColor: ink,
        haptic: AuraPressHaptic.selection,
        semanticLabel: label ?? semanticsLabel,
        // The pressable's node carries the one label; the visible text is not read twice.
        excludeChildSemantics: true,
        tapTarget: tapTarget,
        beatBeforeTap: beatBeforeTap,
        minTapTargetAlignment: alignToBaseline ? Alignment.bottomCenter : Alignment.center,
        // The canonical ring, in `priority.criticalFill` for a destructive action
        // (focus-and-keyboard.md, Canonical recipe), which the pressable cannot know.
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
          visible: focusVisible,
          borderRadius: corners,
          destructive: emphasis == AuraTextButtonEmphasis.destructive,
          child: child,
        ),
        child: content,
      ),
    );
  }
}

/// The labelled form: padded content with an optional icon at each end (text-button.md,
/// Anatomy 2 to 5).
class _LabelRow extends StatelessWidget {
  const _LabelRow({
    required this.label,
    required this.color,
    required this.muted,
    required this.leadingIcon,
    required this.trailingIcon,
    required this.underline,
    required this.alignToBaseline,
  });

  final String label;
  final Color color;
  final bool muted;
  final AuraIconName? leadingIcon;
  final AuraIconName? trailingIcon;
  final bool underline;
  final bool alignToBaseline;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final TextStyle role = muted ? aura.typography.labelSmall : aura.typography.label;
    final TextStyle style = role(color: color).copyWith(
      decoration: underline ? TextDecoration.underline : TextDecoration.none,
      decorationColor: color,
    );
    return AuraPart.around(
      id: 'padded-content',
      child: Padding(
        padding: EdgeInsetsDirectional.fromSTEB(
          spacing.s2,
          spacing.s1,
          spacing.s2,
          alignToBaseline ? 0 : spacing.s1,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.center,
          children: <Widget>[
            if (leadingIcon != null) ...<Widget>[
              AuraPart(
                id: 'leading-icon',
                child: AuraIcon(name: leadingIcon!, size: _glyph, color: color),
              ),
              SizedBox(width: spacing.s1),
            ],
            Flexible(
              child: AuraPart(
                id: 'label',
                child: Text(
                  label,
                  style: style,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  softWrap: false,
                  // Baseline-pinned: the last line's descent leading goes, so the text box's
                  // bottom is the glyph's bottom.
                  textHeightBehavior: TextHeightBehavior(applyHeightToLastDescent: !alignToBaseline),
                ),
              ),
            ),
            if (trailingIcon != null) ...<Widget>[
              SizedBox(width: spacing.s1),
              AuraPart(
                id: 'trailing-icon',
                child: AuraIcon(name: trailingIcon!, size: _glyph, color: color),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// The icon-only form: one glyph in a square box (text-button.md, Sizes / Dimensions).
class _IconOnlyBox extends StatelessWidget {
  const _IconOnlyBox({
    required this.icon,
    required this.color,
    required this.size,
    required this.alignToBaseline,
  });

  final AuraIconName icon;
  final Color color;
  final double? size;
  final bool alignToBaseline;

  @override
  Widget build(BuildContext context) {
    final double glyph = size ?? _iconOnlyGlyph;
    final double width = size == null ? _iconOnlyBox : glyph + _sizedExtra;
    final double height = size == null
        ? _iconOnlyBox
        : glyph + (alignToBaseline ? _sizedExtraBaseline : _sizedExtra);
    return AuraPart.around(
      id: 'padded-content',
      child: SizedBox(
        width: width,
        height: height,
        child: Align(
          // Pinned to the bottom, the sized glyph drops its bottom inset.
          alignment: alignToBaseline && size != null ? Alignment.bottomCenter : Alignment.center,
          child: AuraPart(
            id: 'icon',
            child: AuraIcon(name: icon, size: glyph, color: color),
          ),
        ),
      ),
    );
  }
}
