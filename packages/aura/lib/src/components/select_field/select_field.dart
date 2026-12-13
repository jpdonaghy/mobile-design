import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../badge/badge.dart';
import '../field/field.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../select_panel/select_panel.dart';
import '../spinner/spinner.dart';

/// The spinner's side and stroke (select-field.md, Sizes / Dimensions: Spinner).
const double _spinnerSize = 16;
const double _spinnerStroke = 2;

/// Picks named in the multi summary before the rest are counted (select-field.md, Sizes).
const int _shownPicks = 2;

/// The closed form of a pick-one question inside an [AuraField]: the chosen value, or a hint,
/// with an arrow at the end (select-field.md).
///
/// It has no box of its own: the Field draws the enclosure and lights its border while this
/// holds focus. A tap, or Enter or Space, calls [onPressed], which opens the list (see
/// `showAuraSelect`); the field holds no open or closed look of its own. It reads the Field
/// through [AuraFieldScope]: the label is its spoken name and the error, or the required word,
/// its hint. It works without a Field too.
class AuraSelectField<T extends Object> extends StatelessWidget {
  const AuraSelectField({
    super.key,
    required this.placeholder,
    this.selectedOption,
    this.onPressed,
    this.loading = false,
    this.loadingLabel,
    this.expanded,
  }) : assert(
         !loading || (loadingLabel != null && loadingLabel != ''),
         'A loading select field needs a non-blank loadingLabel.',
       ),
       selectedLabels = const <String>[],
       moreLabelBuilder = null,
       countSemanticLabelBuilder = null,
       separator = ', ';

  /// The multi form: the picks' labels as a one-line summary, then how many are picked
  /// (select-field.md, Variants). The field holds no picks and opens nothing itself.
  const AuraSelectField.multi({
    super.key,
    required this.placeholder,
    required this.selectedLabels,
    required String Function(int more) this.moreLabelBuilder,
    required String Function(int count) this.countSemanticLabelBuilder,
    this.separator = ', ',
    this.onPressed,
    this.loading = false,
    this.loadingLabel,
    this.expanded,
  }) : selectedOption = null,
       assert(
         !loading || (loadingLabel != null && loadingLabel != ''),
         'A loading select field needs a non-blank loadingLabel.',
       );

  /// Shown, in the ink of a value, while nothing is selected. Drawn as written.
  final String placeholder;

  /// The current choice; only its label and spoken label are used.
  final AuraSelectOption<T>? selectedOption;

  /// Multi form: the labels of the picks, in the list's order. Empty: nothing picked.
  final List<String> selectedLabels;

  /// Multi form: what follows the second pick ("+1"). Null in the single form.
  final String Function(int more)? moreLabelBuilder;

  /// Multi form: spoken before the summary ("3 selected").
  final String Function(int count)? countSemanticLabelBuilder;

  /// Multi form: joins the labels.
  final String separator;

  bool get _multi => moreLabelBuilder != null;

  /// Opens the list. Null: unavailable.
  final VoidCallback? onPressed;

  /// Shows the spinner in place of the arrow and takes no input.
  final bool loading;

  /// What is spoken in place of the value while [loading].
  final String? loadingLabel;

  /// Whether the list this field opens is showing: the arrow points up while true, and the
  /// state is spoken. Null: not said.
  final bool? expanded;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final AuraFieldScope? field = AuraFieldScope.maybeOf(context);
    final bool unavailable = onPressed == null || loading || (field?.dependentPending ?? false);
    final VoidCallback? action = unavailable ? null : onPressed;

    final Color ink = unavailable ? colors.ink.quaternary : colors.ink.primary;
    final Color arrow = unavailable ? colors.ink.quaternary : colors.ink.tertiary;
    final TextStyle style = aura.typography.label(color: ink);
    final int picks = selectedLabels.length;
    final String shown = !_multi
        ? (selectedOption?.label ?? placeholder)
        : picks == 0
        ? placeholder
        : <String>[
            ...selectedLabels.take(_shownPicks),
            if (picks > _shownPicks) moreLabelBuilder!(picks - _shownPicks),
          ].join(separator);

    // The arrow sits in a box one text line tall (scaled with the text), top-aligned with the
    // value's first line.
    final double line = MediaQuery.textScalerOf(context).scale(style.fontSize!) * style.height!;
    final double glyph = aura.spacing.s5;
    final double nudge = aura.spacing.s1 / 2;

    final Widget end = loading
        ? AuraPart(
            id: 'spinner',
            child: AuraSpinner(size: _spinnerSize, stroke: _spinnerStroke, color: colors.brand.primary),
          )
        : AuraPart(
            id: 'chevron',
            child: AuraIcon(name: expanded == true ? AuraIconName.chevronUp : AuraIconName.chevronDown, size: glyph, color: arrow),
          );
    final double endSide = loading ? _spinnerSize : glyph;

    final Widget row = Row(
      crossAxisAlignment: _multi ? CrossAxisAlignment.center : CrossAxisAlignment.start,
      children: <Widget>[
        Expanded(
          child: AuraPart(
            id: 'value-text',
            child: _multi
                ? Text(shown, style: style, maxLines: 1, overflow: TextOverflow.ellipsis, softWrap: false)
                : Text(shown, style: style),
          ),
        ),
        SizedBox(width: aura.spacing.s2),
        if (_multi && picks > 0) ...<Widget>[
          // The exact number, never the badge's `9+` form.
          AuraPart(
            id: 'count',
            child: AuraBadge(
              label: '$picks',
              tone: AuraBadgeTone.brand,
              variant: AuraBadgeVariant.solid,
              size: AuraBadgeSize.md,
            ),
          ),
          SizedBox(width: aura.spacing.s2),
        ],
        SizedBox(
          width: glyph,
          height: line,
          child: Align(
            alignment: AlignmentDirectional.topCenter,
            child: Padding(
              padding: EdgeInsets.only(top: (line - endSide) / 2 + (loading ? 0 : nudge)),
              child: end,
            ),
          ),
        ),
      ],
    );

    final BorderRadius corners = BorderRadius.circular(aura.radii.sm);
    return AuraPart.around(
      id: 'hit-area',
      child: AuraPressable(
        onTap: action,
        disabled: action == null,
        borderRadius: corners,
        contentColor: ink,
        // The Field's border shows the focus; the field draws no ring of its own.
        focusBuilder: (BuildContext context, bool focusVisible, Widget child) => child,
        // The label, the value and the hint merge into the one node the pressable makes.
        semanticLabel: field?.label,
        child: Semantics(
          value: loading
              ? loadingLabel
              : _multi
              ? (picks == 0 ? shown : '${countSemanticLabelBuilder!(picks)}, $shown')
              : (selectedOption?.semanticLabel ?? shown),
          hint: field?.errorText ?? field?.requiredLabel,
          expanded: loading ? null : expanded,
          excludeSemantics: true,
          child: row,
        ),
      ),
    );
  }
}
