// One option row of the multi-select sheet (multi-select-sheet.md, Sizes / Dimensions: Row and
// checkbox colors; Motion; Accessibility). Its checkbox is the shared selection mark.
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../selection_mark/selection_mark.dart';
import '../text_button/text_button.dart';
import 'multi_select_option.dart';

/// The row's bottom hairline (multi-select-sheet.md, Sizes / Dimensions: Row divider).
const double _dividerWidth = 1;

/// One option: a checkbox, its text, an optional trailing value; the whole row toggles it.
class MultiSelectRow<T> extends StatelessWidget {
  const MultiSelectRow({
    super.key,
    required this.option,
    required this.selected,
    required this.last,
    required this.interactive,
    required this.semanticLabel,
    required this.onToggle,
  });

  final AuraMultiSelectOption<T> option;
  final bool selected;

  /// The last row in view draws its divider transparent.
  final bool last;

  /// False while the sheet commits: the row is inert and out of the focus order.
  final bool interactive;

  final String semanticLabel;
  final VoidCallback onToggle;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool enabled = option.enabled;
    final bool live = enabled && interactive;
    final VoidCallback? toggle = live ? onToggle : null;
    final double hair = spacing.s1 / 2;

    // A picked row keeps its inks and has no fill: the checkbox says it.
    final Color ink = enabled ? colors.ink.primary : colors.ink.quaternary;
    final Color quiet = enabled ? colors.ink.secondary : colors.ink.quaternary;

    final String? description = _text(option.description);
    final List<String> lines = <String>[
      for (final String line in option.supportingLines)
        if (_text(line) != null) line,
    ];
    final String? trailing = _text(option.trailing);
    final String? trailingLabel = _text(option.trailingLabel);
    final bool more = description != null || lines.isNotEmpty;
    final TextStyle small = aura.typography.bodySmall(color: quiet);

    final Widget text = AuraPart.around(
      id: 'text-column',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          AuraPart(
            id: 'label',
            child: Text(option.label, style: aura.typography.label(color: ink)),
          ),
          if (description != null) ...<Widget>[
            SizedBox(height: hair),
            AuraPart(
              id: 'description',
              child: Text(description, style: small),
            ),
          ],
          for (final String line in lines) ...<Widget>[
            SizedBox(height: hair),
            AuraPart(
              id: 'supporting-line',
              child: Text(line, style: small),
            ),
          ],
        ],
      ),
    );

    // With lines under the label the box sits by the label, as a checkbox row's does; alone, it
    // centres on it. The trailing column always centres on the row.
    final Widget lead = Row(
      crossAxisAlignment: more ? CrossAxisAlignment.start : CrossAxisAlignment.center,
      children: <Widget>[
        Padding(
          padding: EdgeInsetsDirectional.only(top: more ? hair : 0),
          child: AuraSelectionMark.box(
            value: selected ? AuraSelectionMarkValue.on : AuraSelectionMarkValue.off,
            enabled: enabled,
            part: 'checkbox',
            glyphPart: 'check',
          ),
        ),
        SizedBox(width: spacing.s3),
        Expanded(child: text),
      ],
    );

    final Widget content = Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen, vertical: spacing.s2),
      child: Row(
        children: <Widget>[
          Expanded(child: lead),
          if (trailing != null) ...<Widget>[
            SizedBox(width: spacing.s3),
            AuraPart.around(
              id: 'trailing-column',
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                mainAxisSize: MainAxisSize.min,
                children: <Widget>[
                  AuraPart(
                    id: 'trailing',
                    child: Text(
                      trailing,
                      style: aura.typography.title(color: ink),
                      maxLines: 1,
                      softWrap: false,
                      textAlign: TextAlign.end,
                    ),
                  ),
                  if (trailingLabel != null) ...<Widget>[
                    SizedBox(height: hair),
                    AuraPart(
                      id: 'trailing-label',
                      child: Text(
                        trailingLabel,
                        style: small,
                        maxLines: 1,
                        softWrap: false,
                        textAlign: TextAlign.end,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ],
      ),
    );

    // One node for the whole row, read in full (multi-select-sheet.md, Accessibility).
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: semanticLabel,
      checked: selected,
      enabled: live,
      focusable: live,
      onTap: toggle,
      child: AuraPressable(
        onTap: toggle,
        disabled: !live,
        treatment: AuraPressTreatment.tint,
        haptic: AuraPressHaptic.selection,
        enforceMinTapTarget: false,
        // Full-width rows: the ring stands round the row's box (focus-and-keyboard.md, Rows).
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) =>
            AuraRowFocus(visible: focusVisible, child: child),
        child: _RowBox(last: last, child: content),
      ),
    );
  }
}

String? _text(String? s) => s == null || s.trim().isEmpty ? null : s;

/// The row: at least `rowH` tall, content centred, and the bottom hairline. It has no fill of its
/// own, picked or not.
class _RowBox extends StatelessWidget {
  const _RowBox({required this.last, required this.child});

  final bool last;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;

    return AuraPart.around(
      id: 'row',
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: aura.spacing.rowH),
        child: Stack(
          fit: StackFit.passthrough,
          children: <Widget>[
            Align(alignment: AlignmentDirectional.centerStart, heightFactor: 1, child: child),
            if (!last)
              PositionedDirectional(
                start: 0,
                end: 0,
                bottom: 0,
                height: _dividerWidth,
                child: AuraPart(
                  id: 'divider',
                  child: ColoredBox(color: colors.hairlines.line),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

/// Clear at the Select all row's end: a brand text button (multi-select-sheet.md, Sizes /
/// Dimensions: Clear).
class MultiSelectTextAction extends StatelessWidget {
  const MultiSelectTextAction({super.key, required this.label, required this.onPressed});

  final String label;

  /// Null: unavailable.
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) => AuraTextButton(label: label, onPressed: onPressed);
}

/// A filter chip that also takes keyboard focus: the chip draws the pill, and the press, the tap
/// area, the ring round the pill and the one button node are added here, as the chip adds them
/// to itself (chip.md, Accessibility; focus-and-keyboard.md, `AuraMultiSelect` filter chip).
class MultiSelectFilterChip extends StatelessWidget {
  const MultiSelectFilterChip({
    super.key,
    required this.chip,
    required this.label,
    required this.active,
    required this.onTap,
    required this.interactive,
  });

  /// The chip, display-only: its pill at its own size.
  final Widget chip;
  final String label;
  final bool active;
  final VoidCallback onTap;

  /// False while the sheet commits.
  final bool interactive;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    return AuraPressable(
      onTap: onTap,
      disabled: !interactive,
      treatment: AuraPressTreatment.tint,
      borderRadius: corners,
      contentColor: active ? colors.selection.onIndicator : colors.ink.secondary,
      // On the selection pair `ink.primary` is the fill's own colour (chip.md, States, Pressed).
      washColor: active ? colors.selection.onIndicator : null,
      tapTarget: AuraTapTarget.minimum,
      semanticLabel: label,
      child: Semantics(
        selected: active,
        child: ExcludeSemantics(child: chip),
      ),
    );
  }
}
