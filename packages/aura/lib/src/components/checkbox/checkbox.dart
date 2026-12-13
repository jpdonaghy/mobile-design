import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../selection_mark/selection_mark.dart';

/// The gap under the label, and the indicator's drop when supporting text shows
/// (checkbox.md, Sizes / Dimensions: `s1/2`).
const double _supportGap = 2;

/// One checkbox row with a wrapping label; the whole row toggles it (checkbox.md).
///
/// Controlled: the caller owns [checked] and the row never flips itself. Null [onChanged], or a
/// surrounding Field that waits on an earlier answer, makes it unavailable. A surrounding Field
/// with error text draws the unchecked border as an error.
class AuraCheckbox extends StatelessWidget {
  const AuraCheckbox({
    super.key,
    required this.label,
    required this.checked,
    this.onChanged,
    this.supportingText,
    this.semanticLabel,
    this.contained = false,
  });

  /// The option's name, drawn as written.
  final String label;

  final bool checked;

  /// Receives the next state. Null: unavailable.
  final ValueChanged<bool>? onChanged;

  /// A wrapping explanation under the label; trimmed, and ignored when empty.
  final String? supportingText;

  /// Spoken in place of [label].
  final String? semanticLabel;

  /// Drops the row's side padding: the enclosing container supplies the gutter.
  final bool contained;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final AuraFieldScope? scope = AuraFieldScope.maybeOf(context);
    final String? support = supportingText?.trim();
    final bool hasSupport = support != null && support.isNotEmpty;
    final bool enabled = onChanged != null && !(scope?.dependentPending ?? false);
    final VoidCallback? toggle = enabled ? () => onChanged!(!checked) : null;
    final Color labelInk = enabled ? colors.ink.primary : colors.ink.quaternary;

    final Widget text = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        AuraPart(id: 'label', child: Text(label, style: aura.typography.label(color: labelInk))),
        if (hasSupport) ...<Widget>[
          const SizedBox(height: _supportGap),
          AuraPart(
            id: 'supporting-text',
            child: Text(support, style: aura.typography.bodySmall(color: colors.ink.secondary)),
          ),
        ],
      ],
    );

    final Widget row = Row(
      crossAxisAlignment: hasSupport ? CrossAxisAlignment.start : CrossAxisAlignment.center,
      children: <Widget>[
        Padding(
          padding: EdgeInsetsDirectional.only(top: hasSupport ? _supportGap : 0),
          child: AuraSelectionMark.box(
            value: checked ? AuraSelectionMarkValue.on : AuraSelectionMarkValue.off,
            enabled: enabled,
            error: scope?.hasError ?? false,
          ),
        ),
        SizedBox(width: spacing.s3),
        Expanded(child: text),
      ],
    );

    // One node for the whole row; the supporting text is its hint.
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: semanticLabel ?? label,
      hint: hasSupport ? support : null,
      checked: checked,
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
              AuraRowFocus(visible: focusVisible, contained: contained, child: _RowBox(child: child)),
          child: Padding(
            padding: EdgeInsetsDirectional.symmetric(
              horizontal: contained ? 0 : spacing.padScreen,
              vertical: spacing.s2,
            ),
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
