import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../glass/glass.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'switch_glass.dart';
import 'switch_track.dart';

/// The indicator's drop when supporting text shows (switch.md, Sizes / Dimensions: `s1/2`).
const double _indicatorDrop = 2;

/// How the label is set (switch.md, Variants).
enum AuraSwitchLabelRole {
  /// `body` 16/24 · 400.
  body,

  /// `label` 16/24 · 500: a parent setting that anchors dependent controls.
  section,
}

/// A settings row with a label and an on or off switch that takes effect at once (switch.md).
///
/// Controlled: the caller owns [value] and the row never flips itself. The whole row is the tap
/// target. Null [onChanged] makes it unavailable; [loading] blocks input too but keeps the
/// switch's value, geometry and on or off colours.
class AuraSwitch extends StatelessWidget {
  const AuraSwitch({
    super.key,
    required this.label,
    required this.value,
    this.onChanged,
    this.supportingText,
    this.semanticLabel,
    this.labelRole = AuraSwitchLabelRole.body,
    this.loading = false,
    this.loadingSemanticLabel,
  }) : assert(
         !loading || (loadingSemanticLabel != null && loadingSemanticLabel != ''),
         'loadingSemanticLabel must be non-blank while loading',
       );

  /// The setting's name, drawn as written.
  final String label;

  final bool value;

  /// Receives the next state at once. Null: unavailable.
  final ValueChanged<bool>? onChanged;

  /// A wrapping explanation under the label; trimmed, and ignored when empty.
  final String? supportingText;

  /// Spoken in place of [label].
  final String? semanticLabel;

  final AuraSwitchLabelRole labelRole;

  /// Blocks activation and keeps value and geometry; only the label dims.
  final bool loading;

  /// Spoken as the value while [loading]. Required, non-blank, then.
  final String? loadingSemanticLabel;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final String? support = supportingText?.trim();
    final bool hasSupport = support != null && support.isNotEmpty;
    final ValueChanged<bool>? change = loading ? null : onChanged;
    final bool enabled = change != null;
    final VoidCallback? toggle = enabled ? () => change(!value) : null;
    final bool unavailable = onChanged == null && !loading;
    final SwitchLook look = SwitchLook.resolve(aura, on: value, disabled: unavailable);
    final TextStyle role = labelRole == AuraSwitchLabelRole.section
        ? aura.typography.label
        : aura.typography.body;

    final Widget labelColumn = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        AuraPart(
          id: 'label',
          child: Text(label, style: role(color: enabled ? colors.ink.primary : colors.ink.quaternary)),
        ),
        if (hasSupport) ...<Widget>[
          SizedBox(height: spacing.listRowLineGap),
          AuraPart(
            id: 'supporting-text',
            child: Text(support, style: aura.typography.bodySmall(color: colors.ink.secondary)),
          ),
        ],
      ],
    );

    // In lens glass the thumb is a lens that opens under a hold and glides (switch.md, Glass).
    // Disabled, loading and reduced motion draw the flat switch.
    final bool still =
        (MediaQuery.maybeDisableAnimationsOf(context) ?? false) ||
        View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;
    final bool lens = enabled && !still && AuraGlass.of(context).lenses;
    final Widget track = Padding(
      padding: EdgeInsetsDirectional.only(top: hasSupport ? spacing.s3 + _indicatorDrop : 0),
      child: lens
          ? SwitchGlassTrack(value: value, onChanged: change)
          : SwitchTrack(value: value, look: look, loading: loading),
    );

    final Widget row = Row(
      crossAxisAlignment: hasSupport ? CrossAxisAlignment.start : CrossAxisAlignment.center,
      children: <Widget>[
        // The 12 above and below is room for the words only (switch.md, Sizes / Dimensions).
        Expanded(
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: spacing.s3),
            child: labelColumn,
          ),
        ),
        SizedBox(width: spacing.s3),
        track,
      ],
    );

    // One toggled node for the whole row; everything inside is silent.
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: <String>[semanticLabel ?? label, ?(hasSupport ? support : null)].join(', '),
      value: loading ? loadingSemanticLabel : null,
      toggled: value,
      enabled: enabled,
      focusable: enabled,
      onTap: toggle,
      child: AuraPart.around(
        id: 'row',
        child: AuraPressable(
          onTap: toggle,
          disabled: !enabled,
          treatment: AuraPressTreatment.tint,
          haptic: AuraPressHaptic.selection,
          enforceMinTapTarget: false,
          focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
              AuraRowFocus(visible: focusVisible, child: _RowBox(child: child)),
          child: Padding(
            padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
            child: row,
          ),
        ),
      ),
    );
  }
}

/// The row's height: at least `rowH` tall, content centred.
class _RowBox extends StatelessWidget {
  const _RowBox({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    return ConstrainedBox(
      constraints: BoxConstraints(minHeight: context.aura.spacing.rowH),
      child: Align(alignment: AlignmentDirectional.centerStart, heightFactor: 1, child: child),
    );
  }
}
