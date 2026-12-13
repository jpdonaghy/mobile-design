// The section header's own action triggers: the inline text action and the icon-only action,
// which is also the three-dot button that opens the sheet (section-header.md, Actions).
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The text action's trailing icon (section-header.md, Actions: Visuals).
const double _trailingGlyph = 18;

/// The disabled outline (section-header.md, States: Action disabled).
const double _borderWidth = 1;

/// The colours and the press of an unavailable trigger: a `surface2` fill inside a 1 px `line`
/// border, drawn by the pressable with its corners (section-header.md, States).
({AuraPressTreatment treatment, Color? fill, BoxBorder? border}) _look(
  AuraColors colors, {
  required bool off,
}) => off
    ? (
        treatment: AuraPressTreatment.darken,
        fill: colors.surfaces.surface2,
        border: Border.all(color: colors.hairlines.line, width: _borderWidth),
      )
    : (treatment: AuraPressTreatment.tint, fill: null, border: null);

/// One action shown as its label in `wayfinding.link`, with an optional trailing icon, in at
/// least a 44 x 44 hit area (section-header.md, Actions: Text action).
///
/// [centred] sets it in the middle of its hit area; otherwise it sits on the hit area's bottom
/// with no bottom padding, so its text lines up with a baseline beside it.
class SectionHeaderTextAction extends StatelessWidget {
  const SectionHeaderTextAction({
    super.key,
    required this.label,
    required this.semanticLabel,
    required this.trailingIcon,
    required this.onPressed,
    required this.centred,
  });

  final String label;
  final String? semanticLabel;
  final AuraIconName? trailingIcon;
  final VoidCallback? onPressed;
  final bool centred;

  @override
  Widget build(BuildContext context) {
    assert(
      semanticLabel == null || semanticLabel!.contains(label),
      'a text action\'s spoken name must contain its visible label',
    );
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool off = onPressed == null;
    final Color ink = off ? colors.ink.quaternary : colors.wayfinding.link;
    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    final look = _look(colors, off: off);

    final Widget content = Padding(
      padding: EdgeInsetsDirectional.fromSTEB(spacing.s2, spacing.s1, spacing.s2, centred ? spacing.s1 : 0),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Flexible(
            child: AuraPart(
              id: 'action-label',
              // A fresh style: nothing from the surroundings changes the one ellipsized line.
              child: DefaultTextStyle(
                style: aura.typography.label(color: ink),
                maxLines: 1,
                softWrap: false,
                overflow: TextOverflow.ellipsis,
                // Sitting on a baseline, the last line's descent leading goes, so the text box's
                // bottom is the hit area's.
                textHeightBehavior: TextHeightBehavior(applyHeightToLastDescent: centred),
                child: Text(label),
              ),
            ),
          ),
          if (trailingIcon != null) ...<Widget>[
            SizedBox(width: spacing.s1),
            AuraPart(
              id: 'trailing-icon',
              child: AuraIcon(name: trailingIcon!, size: _trailingGlyph, color: ink),
            ),
          ],
        ],
      ),
    );

    return AuraPart.around(
      id: 'action-slot',
      child: AuraPressable(
        onTap: onPressed,
        disabled: off,
        treatment: look.treatment,
        borderRadius: corners,
        fillColor: look.fill,
        pressedFillColor: look.fill,
        border: look.border,
        contentColor: ink,
        semanticLabel: semanticLabel ?? label,
        tapTarget: AuraTapTarget.minimum,
        minTapTargetAlignment: centred ? Alignment.center : Alignment.bottomCenter,
        // The pressable's node carries the name, so the text is not read twice.
        child: ExcludeSemantics(child: content),
      ),
    );
  }
}

/// One action shown as a 20 px glyph in `ink.primary`, in a 28 x 28 box with a round press wash,
/// in a 44 x 44 hit area (section-header.md, Actions: Icon-only action; Sheet).
///
/// [centred] as for [SectionHeaderTextAction]: otherwise the glyph sits on the hit area's bottom
/// and its box drops its bottom inset.
class SectionHeaderIconAction extends StatelessWidget {
  const SectionHeaderIconAction({
    super.key,
    required this.icon,
    required this.semanticLabel,
    required this.onPressed,
    required this.centred,
    this.focusNode,
  });

  final AuraIconName icon;
  final String semanticLabel;
  final VoidCallback? onPressed;
  final bool centred;

  /// Lets the caller bring focus back here, as the sheet does when it closes.
  final FocusNode? focusNode;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool off = onPressed == null;
    final Color ink = off ? colors.ink.quaternary : colors.ink.primary;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final double pad = spacing.s1;
    final look = _look(colors, off: off);

    return AuraPart.around(
      id: 'action-slot',
      child: AuraPressable(
        focusNode: focusNode,
        onTap: onPressed,
        disabled: off,
        treatment: look.treatment,
        borderRadius: corners,
        fillColor: look.fill,
        pressedFillColor: look.fill,
        border: look.border,
        contentColor: ink,
        semanticLabel: semanticLabel,
        tapTarget: AuraTapTarget.minimum,
        minTapTargetAlignment: centred ? Alignment.center : Alignment.bottomCenter,
        child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(pad, pad, pad, centred ? pad : 0),
          child: AuraPart(
            id: 'action-icon',
            child: AuraIcon(name: icon, size: spacing.s5, color: ink),
          ),
        ),
      ),
    );
  }
}
