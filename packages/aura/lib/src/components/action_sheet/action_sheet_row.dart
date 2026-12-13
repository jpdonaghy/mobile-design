import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/row_focus.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The leading swatch circle: `s7` + `s1` (action-sheet.md, Sizes / Dimensions: Leading swatch).
double _swatchSide(AuraSpacing s) => s.s7 + s.s1;

/// The leading glyph (action-sheet.md, Sizes / Dimensions: Leading glyph, `s5`).
double _leadingGlyph(AuraSpacing s) => s.s5;

/// The glyph in the swatch and the trailing glyph (action-sheet.md: Leading swatch, Trailing
/// glyph, 18, `listRowIcon`).
double _glyph(AuraSpacing s) => s.listRowIcon;

/// From the leading glyph or swatch to the text: `s3 + s1/2` (action-sheet.md, Sizes /
/// Dimensions: Gap leading to text).
double _leadingGap(AuraSpacing s) => s.s3 + s.s1 / 2;

/// The label's line height, which the first-line glyphs centre on (action-sheet.md: `label` 16/24).
const double _labelLine = 24;

/// One action in a sheet: what the person sees and what comes back when they pick it
/// (action-sheet.md, API).
@immutable
class AuraActionSheetItem<T> {
  const AuraActionSheetItem({
    required this.id,
    required this.label,
    this.semanticLabel,
    this.subtitle,
    this.icon,
    this.iconColor,
    this.trailingIcon,
    this.destructive = false,
    this.enabled = true,
  });

  /// Returned when selected.
  final T id;
  final String label;

  /// The spoken name, when it should differ from [label].
  final String? semanticLabel;

  /// A second line. Use sparingly.
  final String? subtitle;

  /// The leading glyph.
  final AuraIconName? icon;

  /// The leading swatch colour: a plain disc, with [icon] on top when there is one.
  final Color? iconColor;

  /// A glyph at the end, such as `send` for "open in browser". Not a chevron.
  final AuraIconName? trailingIcon;

  /// The negative tone. The wording must say it too.
  final bool destructive;

  /// False dims the row and takes no press.
  final bool enabled;
}

/// One row of an action sheet: `[leading] [label / subtitle] [trailing]`, with a press wash across
/// the full width (action-sheet.md, Anatomy: Row).
class AuraActionSheetRow extends StatelessWidget {
  const AuraActionSheetRow({
    super.key,
    required this.label,
    this.semanticLabel,
    this.subtitle,
    this.icon,
    this.iconColor,
    this.trailingIcon,
    this.destructive = false,
    this.enabled = true,
    this.onTap,
  }) : assert(!enabled || onTap != null, 'An enabled row needs a handler.');

  final String label;
  final String? semanticLabel;
  final String? subtitle;
  final AuraIconName? icon;
  final Color? iconColor;
  final AuraIconName? trailingIcon;
  final bool destructive;
  final bool enabled;

  /// Required unless [enabled] is false.
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final Color labelInk = !enabled
        ? colors.ink.quaternary
        : destructive
        ? colors.negative.color
        : colors.ink.primary;
    final Color glyphInk = !enabled
        ? colors.ink.quaternary
        : destructive
        ? colors.negative.color
        : colors.ink.tertiary;
    final Color subtitleInk = enabled ? colors.ink.secondary : colors.ink.quaternary;
    final Color trailingInk = colors.ink.quaternary;

    // The label's line box at the current text size; glyphs centre on it.
    final double scaledLine = MediaQuery.textScalerOf(context).scale(_labelLine);
    final double line = math.max(scaledLine, _leadingGlyph(spacing));
    final double trailingLine = math.max(scaledLine, _glyph(spacing));
    final bool swatch = iconColor != null;

    Widget? leading;
    if (swatch) {
      final double side = _swatchSide(spacing);
      leading = AuraPart(
        id: 'leading',
        child: Container(
          width: side,
          height: side,
          decoration: BoxDecoration(
            color: enabled ? iconColor : colors.ink.quaternary,
            shape: BoxShape.circle,
          ),
          alignment: Alignment.center,
          child: icon == null ? null : AuraIcon(name: icon!, size: _glyph(spacing), color: labelInk),
        ),
      );
    } else if (icon != null) {
      leading = AuraPart(
        id: 'leading',
        child: SizedBox(
          width: _leadingGlyph(spacing),
          height: line,
          child: Center(
            child: AuraIcon(name: icon!, size: _leadingGlyph(spacing), color: glyphInk),
          ),
        ),
      );
    }

    final Widget text = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        AuraPart(
          id: 'label',
          child: Text(label, style: aura.typography.label(color: labelInk)),
        ),
        if (subtitle != null) ...<Widget>[
          SizedBox(height: spacing.listRowLineGap),
          AuraPart(
            id: 'subtitle',
            child: Text(subtitle!, style: aura.typography.bodySmall(color: subtitleInk)),
          ),
        ],
      ],
    );

    // The content stands `s1` inside the dividers, which keep `padScreen` (action-sheet.md, Row:
    // Content padding).
    final Widget content = Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen + spacing.s1, vertical: spacing.s3),
      child: Row(
        crossAxisAlignment: swatch ? CrossAxisAlignment.center : CrossAxisAlignment.start,
        children: <Widget>[
          if (leading != null) ...<Widget>[leading, SizedBox(width: _leadingGap(spacing))],
          Expanded(child: text),
          if (trailingIcon != null) ...<Widget>[
            SizedBox(width: spacing.s2),
            AuraPart(
              id: 'trailing',
              child: SizedBox(
                width: _glyph(spacing),
                height: trailingLine,
                child: Center(
                  child: AuraIcon(name: trailingIcon!, size: _glyph(spacing), color: trailingInk),
                ),
              ),
            ),
          ],
        ],
      ),
    );

    final VoidCallback? action = enabled ? onTap : null;
    return AuraPart.around(
      id: 'row',
      child: AuraPressable(
        onTap: action,
        disabled: !enabled,
        treatment: AuraPressTreatment.tint,
        contentColor: labelInk,
        semanticLabel: semanticLabel ?? label,
        // The row is at least `rowH` tall and full width, so it already clears 44.
        enforceMinTapTarget: false,
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
            AuraRowFocus(visible: focusVisible, child: child),
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: spacing.rowH),
          // The pressable's node carries the label and the hint, so the text is not read twice.
          child: Semantics(
            hint: subtitle,
            child: ExcludeSemantics(child: content),
          ),
        ),
      ),
    );
  }
}
