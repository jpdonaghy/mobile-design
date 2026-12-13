import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'select_panel.dart' show AuraSelectOption;
import 'select_panel_logic.dart';

/// The trailing column takes at most this share of the row's content width, so at large text the
/// label keeps room to wrap. The spec gives no cap.
const double _trailingShare = 0.5;

bool _has(String? s) => s != null && s.trim().isNotEmpty;

/// One option row: text column, optional trailing column, the check's place, fill, press wash
/// and focus ring (select-panel.md, Anatomy: Option row; Sizes / Dimensions; States).
class SelectPanelRow<T extends Object> extends StatelessWidget {
  const SelectPanelRow({
    super.key,
    required this.option,
    required this.selected,
    required this.enabled,
    required this.focusNode,
    required this.tabStop,
    required this.onActivate,
    required this.onMove,
  });

  final AuraSelectOption<T> option;
  final bool selected;

  /// The option is enabled and the panel takes changes.
  final bool enabled;

  final FocusNode focusNode;

  /// The group's one Tab stop; every other row skips Tab.
  final bool tabStop;

  /// Tap, Enter and Space; null when [enabled] is false.
  final VoidCallback? onActivate;

  /// The arrow keys, while this row has focus.
  final ValueChanged<AuraGroupMove> onMove;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final typography = aura.typography;
    final List<String> support = selectSupport(option);
    final bool hasTrailing = _has(option.trailing) || _has(option.trailingLabel);
    // Rows with support or a trailing label sit at the top; title-only rows are centred.
    final bool top = support.isNotEmpty || _has(option.trailingLabel);
    final Color strong = enabled ? colors.ink.primary : colors.ink.quaternary;
    final TextStyle labelStyle = typography.label(color: strong);
    final TextStyle supportStyle = typography.bodySmall(color: colors.ink.secondary);

    final double side = spacing.s5;
    // Top-aligned, the check is centred on the label's first line: `s1/2` at 100% text, and
    // further down as the line grows with the text.
    final double firstLine = MediaQuery.textScalerOf(context).scale(labelStyle.fontSize!) * labelStyle.height!;
    final double drop = top ? math.max(0, (firstLine - side) / 2) : 0;

    // The check's place is kept on every row, so choosing a row moves nothing.
    final Widget check = Padding(
      padding: EdgeInsetsDirectional.only(top: drop),
      child: SizedBox.square(
        dimension: side,
        child: !selected
            ? null
            : AuraPart(
                id: 'check',
                child: AuraIcon(name: AuraIconName.check, size: side, color: strong),
              ),
      ),
    );

    final Widget text = AuraPart.around(
      id: 'text-column',
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          AuraPart(
            id: 'label',
            child: Text(option.label, style: labelStyle),
          ),
          // Each further line sits `listRowLineGap` under the one before it.
          for (int i = 0; i < support.length; i++) ...<Widget>[
            SizedBox(height: spacing.listRowLineGap),
            AuraPart(
              id: i == 0 && _has(option.description) ? 'description' : 'supporting-line',
              child: Text(support[i], style: supportStyle),
            ),
          ],
        ],
      ),
    );

    final Widget? trailing = !hasTrailing
        ? null
        : AuraPart.around(
            id: 'trailing-column',
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: <Widget>[
                if (_has(option.trailing))
                  AuraPart(
                    id: 'trailing',
                    child: Text(option.trailing!, style: labelStyle, textAlign: TextAlign.end),
                  ),
                if (_has(option.trailing) && _has(option.trailingLabel)) SizedBox(height: spacing.listRowLineGap),
                if (_has(option.trailingLabel))
                  AuraPart(
                    id: 'trailing-label',
                    child: Text(option.trailingLabel!, style: supportStyle, textAlign: TextAlign.end),
                  ),
              ],
            ),
          );

    // `s3` above and below, as every row with two lines has; a one line row is `rowH` tall.
    final Widget content = Padding(
      padding: EdgeInsetsDirectional.all(spacing.s3),
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints box) => Row(
          crossAxisAlignment: top ? CrossAxisAlignment.start : CrossAxisAlignment.center,
          children: <Widget>[
            Expanded(child: text),
            if (trailing != null) ...<Widget>[
              SizedBox(width: spacing.s3),
              ConstrainedBox(
                constraints: BoxConstraints(maxWidth: box.maxWidth * _trailingShare),
                child: trailing,
              ),
            ],
            SizedBox(width: spacing.s3),
            check,
          ],
        ),
      ),
    );

    // The row's box, the one the chosen fill has: the fill, the press wash and the focus ring all
    // stand on it (select-panel.md, Sizes / Dimensions: Row box, Fill, Focus ring).
    final BorderRadius boxCorners = BorderRadius.circular(AuraRowFocus.boxCornerOf(aura));
    final double boxSide = spacing.padScreen - spacing.s1;

    final EdgeInsetsDirectional box = EdgeInsetsDirectional.symmetric(horizontal: boxSide);

    // A fresh text style: nothing from the surroundings (a line limit, an ellipsis) reaches it.
    Widget surface(bool focusVisible) => DefaultTextStyle(
      style: labelStyle,
      child: AuraRowFocus(
        visible: focusVisible,
        box: box,
        borderRadius: boxCorners,
        // The tap area is the full row; the wash is only on the box.
        child: AuraPressable(
          focusable: false,
          onTap: onActivate,
          disabled: !enabled,
          treatment: AuraPressTreatment.tint,
          haptic: AuraPressHaptic.selection,
          borderRadius: boxCorners,
          washInset: box,
          enforceMinTapTarget: false,
          child: ConstrainedBox(
            constraints: BoxConstraints(minHeight: spacing.rowH),
            child: Padding(
              padding: box,
              child: AuraPart.around(
                id: 'fill',
                builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                  decoration: drawn && selected
                      ? BoxDecoration(color: colors.surfaces.surface2, borderRadius: boxCorners)
                      : const BoxDecoration(),
                  child: child,
                ),
                child: Align(alignment: AlignmentDirectional.centerStart, heightFactor: 1, child: content),
              ),
            ),
          ),
        ),
      ),
    );

    // One node per row: the row's own words, its checked state and the group it belongs to.
    return Semantics(
      container: true,
      excludeSemantics: true,
      label: selectRowSemantics(option),
      checked: selected,
      inMutuallyExclusiveGroup: true,
      enabled: enabled,
      focusable: enabled,
      onTap: onActivate,
      child: AuraPart.around(
        id: 'option-row',
        child: AuraGroupKeys(
          layout: AuraGroupLayout.column,
          onMove: onMove,
          child: AuraFocusable(
            focusNode: focusNode,
            enabled: enabled,
            skipTraversal: !tabStop,
            onActivate: onActivate,
            builder: (BuildContext context, bool focusVisible) => surface(focusVisible),
          ),
        ),
      ),
    );
  }
}
