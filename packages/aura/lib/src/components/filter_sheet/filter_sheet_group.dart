// The filter sheet's two kinds of group: options as checkbox rows, and one value in a select
// field that opens a menu under itself (filter-sheet.md, Anatomy 2; Sizes / Dimensions;
// Accessibility).
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../checkbox/checkbox.dart';
import '../field/field.dart';
import '../filter_bar/filter_bar.dart' show AuraFilterOption;
import '../part/part.dart';
import '../select_field/select_field.dart';
import '../select_menu/select_menu.dart';
import '../select_panel/select_panel.dart' show AuraSelectOption;

/// The line under every row but a group's last (filter-sheet.md, Sizes / Dimensions: Rows).
const double _lineWidth = 1;

/// A group's box, named for the gallery; it draws nothing of its own.
Widget _group(Widget child) => AuraPart.around(id: 'group', child: child);

/// Options to tick: the caption, then one contained checkbox row per option with a line under
/// every row but the last. A tap calls [onToggle] with the option's value; the caller changes
/// [selected].
class FilterSheetOptionsGroup<T> extends StatelessWidget {
  const FilterSheetOptionsGroup({
    super.key,
    required this.caption,
    required this.options,
    required this.selected,
    required this.onToggle,
  });

  final String caption;
  final List<AuraFilterOption<T>> options;
  final Set<T> selected;
  final ValueChanged<T> onToggle;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final List<Widget> rows = <Widget>[];
    for (int i = 0; i < options.length; i++) {
      final AuraFilterOption<T> option = options[i];
      rows.add(
        AuraPart(
          id: 'row',
          child: AuraCheckbox(
            label: option.label,
            checked: selected.contains(option.value),
            // The body pads the group, so the row brings no gutter of its own.
            contained: true,
            onChanged: (bool _) => onToggle(option.value),
          ),
        ),
      );
      if (i < options.length - 1) {
        rows.add(
          AuraPart(
            id: 'divider',
            child: SizedBox(
              height: _lineWidth,
              child: ColoredBox(color: aura.colors.hairlines.line),
            ),
          ),
        );
      }
    }

    // As people hear it: a container named by the caption, the rows inside (filter-sheet.md,
    // Accessibility).
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: caption,
      child: _group(
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            // The type and colour a Field draws its label in, so both kinds of group are labelled
            // alike. Silent: the group says it.
            ExcludeSemantics(
              child: AuraPart(
                id: 'caption',
                child: Text(caption, style: aura.typography.labelSmall(color: aura.colors.ink.primary)),
              ),
            ),
            SizedBox(height: aura.spacing.s1),
            ...rows,
          ],
        ),
      ),
    );
  }
}

/// One value: a Field labelled with the caption, holding a select field that opens the select
/// menu under itself. A pick calls [onChanged]; the caller changes [value]. The field's arrow
/// points up while its menu is open, which is the one thing the sheet keeps. The field, which
/// says its label, stands for the group: there is no container to say the caption twice.
class FilterSheetValueGroup<T extends Object> extends StatefulWidget {
  const FilterSheetValueGroup({
    super.key,
    required this.caption,
    required this.options,
    required this.value,
    required this.placeholder,
    required this.onChanged,
  });

  final String caption;
  final List<AuraSelectOption<T>> options;
  final T? value;
  final String placeholder;
  final ValueChanged<T> onChanged;

  @override
  State<FilterSheetValueGroup<T>> createState() => _FilterSheetValueGroupState<T>();
}

class _FilterSheetValueGroupState<T extends Object> extends State<FilterSheetValueGroup<T>> {
  bool _open = false;

  /// Opens the menu from [field], a context inside the Field, so it hangs from the Field's box.
  Future<void> _choose(BuildContext field) async {
    if (_open) return;
    setState(() => _open = true);
    final T? picked = await showAuraSelectMenu<T>(
      context: field,
      options: widget.options,
      value: widget.value,
      semanticLabel: widget.caption,
    );
    if (mounted) setState(() => _open = false);
    // Null: closed with nothing new picked.
    if (picked != null) widget.onChanged(picked);
  }

  @override
  Widget build(BuildContext context) {
    AuraSelectOption<T>? chosen;
    for (final AuraSelectOption<T> option in widget.options) {
      if (option.value == widget.value) chosen = option;
    }
    return _group(
      AuraPart(
        id: 'field',
        child: AuraField(
          label: widget.caption,
          collapseEmptyFoot: true,
          child: Builder(
            builder: (BuildContext field) => AuraSelectField<T>(
              placeholder: widget.placeholder,
              selectedOption: chosen,
              expanded: _open,
              onPressed: () => _choose(field),
            ),
          ),
        ),
      ),
    );
  }
}
