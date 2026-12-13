import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../filter_bar/filter_bar.dart' show AuraFilterOption;
import '../select_panel/select_panel.dart' show AuraSelectOption;
import '../sheet/sheet.dart';
import '../sheet/sheet_route.dart';
import '../sheet_header/sheet_header.dart';
import 'filter_sheet_footer.dart';
import 'filter_sheet_group.dart';

/// The fewest and the most groups a sheet holds (filter-sheet.md, Layout & behaviour).
const int _fewestGroups = 1;
const int _mostGroups = 3;

/// The fewest and the most values a one value group offers: its menu's (select-menu.md, Layout &
/// behaviour).
const int _fewestValues = 2;
const int _mostValues = 8;

/// One kind of filter in an [AuraFilterSheet], under its caption (filter-sheet.md, Variants).
///
/// Two forms, by what it is given: [AuraFilterGroup.options], options to tick, drawn as checkbox
/// rows whatever their number; and [AuraFilterGroup.value], one value picked from a short menu
/// that drops under its field, such as the sort order. Both are controlled: the caller keeps what
/// is on and rebuilds the sheet.
sealed class AuraFilterGroup {
  const AuraFilterGroup._(this.caption);

  /// Options to tick, several at once. A tap on a row calls [onToggle] with its value at once;
  /// the caller changes [selected]. Values are unique within the group.
  static AuraFilterGroup options<T>({
    required String caption,
    required List<AuraFilterOption<T>> options,
    required Set<T> selected,
    required ValueChanged<T> onToggle,
  }) {
    assert(
      options.map((AuraFilterOption<T> o) => o.value).toSet().length == options.length,
      'Option values must be unique within a group.',
    );
    return _OptionsGroup<T>(caption: caption, options: options, selected: selected, onToggle: onToggle);
  }

  /// One value of two to eight, picked from a menu under the field. A pick calls [onChanged] at
  /// once; the caller changes [value]. Null [value] shows [placeholder].
  static AuraFilterGroup value<T extends Object>({
    required String caption,
    required List<AuraSelectOption<T>> options,
    required T? value,
    required String placeholder,
    required ValueChanged<T> onChanged,
  }) {
    assert(
      options.length >= _fewestValues && options.length <= _mostValues,
      'A one value group offers $_fewestValues to $_mostValues values, not ${options.length}.',
    );
    assert(
      options.map((AuraSelectOption<T> o) => o.value).toSet().length == options.length,
      'Option values must be unique within a group.',
    );
    assert(
      value == null || options.any((AuraSelectOption<T> o) => o.value == value),
      'The value must name an option.',
    );
    return _ValueGroup<T>(
      caption: caption,
      options: options,
      value: value,
      placeholder: placeholder,
      onChanged: onChanged,
    );
  }

  /// The group's label: drawn above it, and the name it is spoken by.
  final String caption;

  Widget _build();
}

final class _OptionsGroup<T> extends AuraFilterGroup {
  const _OptionsGroup({
    required String caption,
    required this.options,
    required this.selected,
    required this.onToggle,
  }) : super._(caption);

  final List<AuraFilterOption<T>> options;
  final Set<T> selected;
  final ValueChanged<T> onToggle;

  @override
  Widget _build() =>
      FilterSheetOptionsGroup<T>(caption: caption, options: options, selected: selected, onToggle: onToggle);
}

final class _ValueGroup<T extends Object> extends AuraFilterGroup {
  const _ValueGroup({
    required String caption,
    required this.options,
    required this.value,
    required this.placeholder,
    required this.onChanged,
  }) : super._(caption);

  final List<AuraSelectOption<T>> options;
  final T? value;
  final String placeholder;
  final ValueChanged<T> onChanged;

  @override
  Widget _build() => FilterSheetValueGroup<T>(
    caption: caption,
    options: options,
    value: value,
    placeholder: placeholder,
    onChanged: onChanged,
  );
}

/// The sheet behind the Filters button: one to three groups of filters, a count of results, and
/// Reset (filter-sheet.md).
///
/// Live and controlled. It holds no draft: every tick and every pick goes to the caller at once,
/// and the list behind follows. It shows what it is given; open it with [showAuraFilterSheet],
/// which rebuilds it whenever the caller's filters change. Close and the results button both
/// close it and leave the filters as they are. Reset calls [onReset] and the sheet stays open.
/// Drawn in place, nothing closes it.
class AuraFilterSheet extends StatelessWidget {
  const AuraFilterSheet({
    super.key,
    required this.title,
    required this.closeSemanticLabel,
    required this.groups,
    required this.resultsLabel,
    required this.resetLabel,
    this.onReset,
  }) : assert(
         groups.length >= _fewestGroups && groups.length <= _mostGroups,
         'A filter sheet holds one to three groups. Past three, use a full page.',
       );

  /// The pinned title: "Filters", or what is filtered.
  final String title;

  /// Close's spoken name.
  final String closeSemanticLabel;

  /// One to three groups, in the order shown.
  final List<AuraFilterGroup> groups;

  /// The results button's label, which the caller writes from the filters: "Show 33 requests",
  /// or "No matches". The button stays enabled either way: it closes the sheet.
  final String resultsLabel;

  /// Reset's label: "Reset filters".
  final String resetLabel;

  /// Puts every group back to its starting values. Null: nothing to reset, and Reset shows its
  /// disabled look.
  final VoidCallback? onReset;

  /// Closes the sheet the way Back would; drawn in place, there is nothing to close.
  void _close(BuildContext context) {
    if (SheetRouteScope.maybeOf(context) != null) Navigator.maybePop(context);
  }

  @override
  Widget build(BuildContext context) {
    final spacing = context.aura.spacing;
    final int last = groups.length - 1;
    return AuraSheet(
      fitContent: true,
      // The groups pad themselves: `s2` above the first, `s5` between and under the last.
      flushBody: true,
      head: AuraSheetHeader(
        title: title,
        closeSemanticLabel: closeSemanticLabel,
        onClose: () => _close(context),
      ),
      body: <Widget>[
        for (int i = 0; i <= last; i++)
          Padding(
            padding: EdgeInsetsDirectional.fromSTEB(
              spacing.padScreen,
              i == 0 ? spacing.s2 : spacing.s5,
              spacing.padScreen,
              i == last ? spacing.s5 : 0,
            ),
            child: groups[i]._build(),
          ),
      ],
      footer: FilterSheetFooter(
        resetLabel: resetLabel,
        onReset: onReset,
        resultsLabel: resultsLabel,
        onResults: () => _close(context),
      ),
    );
  }
}

/// Opens the [AuraFilterSheet] that [builder] returns and completes when it closes
/// (filter-sheet.md, API).
///
/// [builder] runs again each time [listenable] notifies, so the sheet shows the caller's filters
/// as they are now. The barrier is the sheet's and is named [barrierLabel]. The results button,
/// Close, Esc, Back, a tap on the scrim and a pull down all close it and leave the filters as they
/// are; Esc closes an open menu first. [useRootNavigator] null takes the `AuraOverlayScope`
/// above, and with none opens on the root navigator.
Future<void> showAuraFilterSheet({
  required BuildContext context,
  required WidgetBuilder builder,
  Listenable? listenable,
  required String barrierLabel,
  bool? useRootNavigator,
}) => showAuraSheet<void>(
  context,
  barrierLabel: barrierLabel,
  useRootNavigator: useRootNavigator,
  builder: (BuildContext context) {
    final Listenable? filters = listenable;
    if (filters == null) return builder(context);
    return ListenableBuilder(
      listenable: filters,
      builder: (BuildContext context, Widget? _) => builder(context),
    );
  },
);
