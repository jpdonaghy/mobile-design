import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../checkbox/checkbox.dart';
import '../field/field.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import '../selection_option/selection_option.dart';

/// The hairline under every row but the last (checkbox-group.md, Variants).
const double _hairline = 1;

/// Two to six checkboxes where people pick several, up to [maxSelections]
/// (checkbox-group.md).
///
/// Controlled: the caller owns [selectedValues]. At the bound the unselected rows are unavailable
/// and [maximumReachedAnnouncement] shows below, as a live region.
class AuraCheckboxGroup<T extends Object> extends StatelessWidget {
  AuraCheckboxGroup({
    super.key,
    required this.options,
    required this.selectedValues,
    required this.maxSelections,
    required this.maximumReachedAnnouncement,
    this.onChanged,
    this.semanticLabel,
  }) : assert(options.length >= 2 && options.length <= 6, 'two to six options'),
       assert(
         options.map((AuraSelectionOption<T> o) => o.value).toSet().length == options.length,
         'unique values',
       ),
       assert(maxSelections >= 1 && maxSelections <= options.length, 'maxSelections within the option count'),
       assert(selectedValues.length <= maxSelections, 'selection within the bound'),
       assert(
         selectedValues.every((T v) => options.any((AuraSelectionOption<T> o) => o.value == v)),
         'every selected value is an option',
       );

  final List<AuraSelectionOption<T>> options;
  final Set<T> selectedValues;

  /// Inclusive bound.
  final int maxSelections;

  /// The visible and spoken message once the bound is reached.
  final String maximumReachedAnnouncement;

  /// Receives an unmodifiable set in source order. Null: the whole group is unavailable.
  final ValueChanged<Set<T>>? onChanged;

  /// Spoken group label; defaults to the surrounding Field's label.
  final String? semanticLabel;

  /// The next selection after toggling [value], in source order (not tap order).
  Set<T> next(T value, bool on) => Set<T>.unmodifiable(<T>[
    for (final AuraSelectionOption<T> o in options)
      if (o.value == value ? on : selectedValues.contains(o.value)) o.value,
  ]);

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final String? label = semanticLabel ?? AuraFieldScope.maybeOf(context)?.label;
    final bool atBound = selectedValues.length >= maxSelections;

    bool usableAt(int i) =>
        onChanged != null &&
        options[i].enabled &&
        (selectedValues.contains(options[i].value) || !atBound);
    // A state the gallery holds shows on the first row that answers, never on every row.
    int held = -1;
    for (int i = 0; i < options.length && held < 0; i++) {
      if (usableAt(i)) held = i;
    }

    final List<Widget> rows = <Widget>[];
    for (int i = 0; i < options.length; i++) {
      final AuraSelectionOption<T> o = options[i];
      final bool selected = selectedValues.contains(o.value);
      final bool usable = usableAt(i);
      rows.add(
        AuraShownState.only(
          context,
          shown: i == held,
          child: AuraCheckbox(
            label: o.label,
            supportingText: o.supportingText,
            semanticLabel: o.semanticLabel,
            checked: selected,
            onChanged: usable ? (bool on) => onChanged!(next(o.value, on)) : null,
          ),
        ),
      );
      if (i < options.length - 1) {
        rows.add(
          AuraPart(
            id: 'hairline',
            child: SizedBox(
              height: _hairline,
              child: ColoredBox(color: aura.colors.hairlines.line),
            ),
          ),
        );
      }
    }

    return Semantics(
      container: true,
      label: label,
      child: FocusTraversalGroup(
        child: AuraPart.around(
          id: 'group',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              AuraPart.around(
                id: 'rows',
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  mainAxisSize: MainAxisSize.min,
                  children: rows,
                ),
              ),
              if (atBound)
                Semantics(
                  liveRegion: true,
                  container: true,
                  child: Padding(
                    padding: EdgeInsetsDirectional.only(
                      start: spacing.padScreen,
                      end: spacing.padScreen,
                      top: spacing.s1,
                    ),
                    child: AuraPart(
                      id: 'message',
                      child: Text(
                        maximumReachedAnnouncement,
                        style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
