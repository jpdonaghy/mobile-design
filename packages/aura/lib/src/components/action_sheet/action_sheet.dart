import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import '../sheet/sheet.dart';
import '../sheet_header/sheet_header.dart';
import 'action_sheet_row.dart';

export 'action_sheet_row.dart';

/// An action sheet's rows between inset hairlines (action-sheet.md). It draws no surface and knows
/// no route, so it stands in any sheet's body, which is then flush (`AuraSheet.flushBody`); it
/// dismisses nothing itself: [onSelected] says what was picked. [showAuraActionSheet] opens it in
/// a sheet of its own.
class AuraActionSheet<T> extends StatelessWidget {
  const AuraActionSheet({super.key, required this.items, this.onSelected});

  final List<AuraActionSheetItem<T>> items;
  final ValueChanged<AuraActionSheetItem<T>>? onSelected;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;

    // A state the gallery holds shows on the first row that answers, never on every row.
    final int held = items.indexWhere((AuraActionSheetItem<T> item) => item.enabled);

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (int i = 0; i < items.length; i++) ...<Widget>[
          if (i > 0)
            Padding(
              padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
              child: AuraPart(
                id: 'divider',
                child: ColoredBox(
                  color: aura.colors.hairlines.line,
                  child: const SizedBox(height: _hairline),
                ),
              ),
            ),
          AuraShownState.only(
            context,
            shown: i == held,
            child: AuraActionSheetRow(
              label: items[i].label,
              semanticLabel: items[i].semanticLabel,
              subtitle: items[i].subtitle,
              icon: items[i].icon,
              iconColor: items[i].iconColor,
              trailingIcon: items[i].trailingIcon,
              destructive: items[i].destructive,
              enabled: items[i].enabled,
              onTap: items[i].enabled ? () => onSelected?.call(items[i]) : null,
            ),
          ),
        ],
      ],
    );
  }
}

/// The divider's thickness (action-sheet.md, The sheet: Row dividers, 1 px).
const double _hairline = 1;

/// Opens a sheet of actions and completes with the picked item's `id`, or null when the person
/// closes it: Close, a tap on the barrier, the drag down, Esc or Back (action-sheet.md, Layout &
/// behaviour).
///
/// It is a sheet with a list: fitted to its content, its head an [AuraSheetHeader] with [title]
/// and Close, its flush body the rows. The barrier, the drag, the keyboard and the glass form are
/// the sheet's. [useRootNavigator] null takes the overlay scope above, and with none the root.
Future<T?> showAuraActionSheet<T>(
  BuildContext context, {
  required List<AuraActionSheetItem<T>> items,
  required String title,
  required String closeSemanticLabel,
  required String barrierLabel,
  bool isDismissible = true,
  bool enableDrag = true,
  bool? useRootNavigator,
}) => showAuraSheet<T>(
  context,
  barrierLabel: barrierLabel,
  useRootNavigator: useRootNavigator,
  isDismissible: isDismissible,
  enableDrag: enableDrag,
  builder: (BuildContext context) => AuraSheet(
    fitContent: true,
    flushBody: true,
    head: AuraSheetHeader(
      title: title,
      closeSemanticLabel: closeSemanticLabel,
      // The way out Back takes, so whatever guards the pop holds for Close too.
      onClose: () => Navigator.maybePop(context),
    ),
    body: <Widget>[
      AuraActionSheet<T>(
        items: items,
        onSelected: (AuraActionSheetItem<T> item) => Navigator.pop<T>(context, item.id),
      ),
    ],
  ),
);
