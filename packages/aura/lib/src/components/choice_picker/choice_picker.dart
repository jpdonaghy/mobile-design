import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../selection_mark/selection_mark.dart';

/// The gap between a label and its `sub` line (choice-picker.md, Sizes).
const double _subGap = 2;

/// Rows rest on a 1 px edge; a chosen row's edge is 2 (choice-picker.md, Variants).
const double _restBorder = 1;
const double _selectedBorder = 2;

/// The two looks of a choice picker (choice-picker.md, Variants).
enum AuraChoicePickerVariant {
  /// Each row a card, with a gap between rows.
  rows,

  /// Flat rows split by a hairline.
  contained,
}

/// One row of an [AuraChoicePicker] (choice-picker.md, API).
@immutable
class AuraChoiceOption<T> {
  const AuraChoiceOption({
    required this.id,
    required this.label,
    this.sub,
    this.trailing,
    this.content,
    this.contentContainerless = false,
  });

  final T id;

  /// The choice, drawn as written.
  final String label;

  /// One short clarifying line under the label.
  final String? sub;

  /// A pre-formatted value at the row's end, such as `$3,737`.
  final String? trailing;

  /// Interactive content shown below the row; it is its own hit target and semantic node.
  final Widget? content;

  /// Draws [content] with no surface of its own, inset to line up under the label.
  final bool contentContainerless;
}

/// Rows of options where people pick one, each with a circle that fills when chosen
/// (choice-picker.md).
///
/// The row changes at once; the circle's dot grows in and out, as every radio's does. Where
/// [allowEmptySelection] is set, tapping the chosen row calls [onClearSelection] instead of
/// [onChange].
class AuraChoicePicker<T> extends StatefulWidget {
  const AuraChoicePicker({
    super.key,
    required this.options,
    required this.value,
    required this.onChange,
    this.dense = false,
    this.variant = AuraChoicePickerVariant.rows,
    this.allowEmptySelection = false,
    this.onClearSelection,
    this.choiceSetHasSupportingText = false,
  }) : assert(
         !allowEmptySelection || onClearSelection != null,
         'onClearSelection is required when allowEmptySelection is true',
       );

  final List<AuraChoiceOption<T>> options;

  /// The chosen id; a nullable [T] when empty is allowed.
  final T value;

  final ValueChanged<T> onChange;
  final bool dense;
  final AuraChoicePickerVariant variant;
  final bool allowEmptySelection;
  final VoidCallback? onClearSelection;

  /// Keeps the strong label when a filtered subset has no `sub` of its own.
  final bool choiceSetHasSupportingText;

  @override
  State<AuraChoicePicker<T>> createState() => _AuraChoicePickerState<T>();
}

class _AuraChoicePickerState<T> extends State<AuraChoicePicker<T>> {
  final List<FocusNode> _nodes = <FocusNode>[];

  @override
  void dispose() {
    for (final FocusNode n in _nodes) {
      n.dispose();
    }
    super.dispose();
  }

  void _syncNodes() {
    while (_nodes.length < widget.options.length) {
      _nodes.add(FocusNode(debugLabel: 'choice-picker row ${_nodes.length}'));
    }
    while (_nodes.length > widget.options.length) {
      _nodes.removeLast().dispose();
    }
  }

  void _tap(int i) {
    if (widget.options[i].id == widget.value && widget.allowEmptySelection) {
      widget.onClearSelection!();
    } else {
      widget.onChange(widget.options[i].id);
    }
  }

  // The arrows choose as they move and go round at the ends; Home and End go to the ends.
  void _move(int index, AuraGroupMove move) {
    final int? next = auraGroupTarget(from: index, move: move, count: widget.options.length, wrap: true);
    if (next != null) {
      widget.onChange(widget.options[next].id);
      _nodes[next].requestFocus();
    }
  }

  @override
  Widget build(BuildContext context) {
    _syncNodes();
    final List<AuraChoiceOption<T>> options = widget.options;
    final bool dense = widget.dense;
    final AuraChoicePickerVariant variant = widget.variant;
    final T value = widget.value;
    // Roving tab stop: the chosen row, else the first.
    final int chosen = options.indexWhere((AuraChoiceOption<T> o) => o.id == value);
    final int stop = chosen >= 0 ? chosen : 0;
    final bool strongLabels = widget.choiceSetHasSupportingText || options.any((o) => o.sub != null);
    final bool rows = variant == AuraChoicePickerVariant.rows;
    final double gap = rows ? context.aura.spacing.s2 : 0;
    return FocusTraversalGroup(
      child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        for (int i = 0; i < options.length; i++) ...<Widget>[
          if (i > 0 && gap > 0) SizedBox(height: gap),
          // A state the gallery holds shows on the Tab stop alone, never on every row.
          AuraShownState.only(
            context,
            shown: i == stop,
            child: _Row<T>(
            option: options[i],
            selected: options[i].id == value,
            last: i == options.length - 1,
            strongLabel: strongLabels,
            dense: dense,
            variant: variant,
            focusNode: _nodes[i],
            skipTraversal: i != stop,
            onMove: (AuraGroupMove move) => _move(i, move),
            onTap: () => _tap(i),
          ),
          ),
        ],
      ],
    ),
    );
  }
}

class _Row<T> extends StatelessWidget {
  const _Row({
    required this.option,
    required this.selected,
    required this.last,
    required this.strongLabel,
    required this.dense,
    required this.variant,
    required this.onTap,
    required this.focusNode,
    required this.skipTraversal,
    required this.onMove,
  });

  final AuraChoiceOption<T> option;
  final bool selected;
  final bool last;
  final bool strongLabel;
  final bool dense;
  final AuraChoicePickerVariant variant;
  final VoidCallback onTap;
  final FocusNode focusNode;
  final bool skipTraversal;
  final ValueChanged<AuraGroupMove> onMove;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool rows = variant == AuraChoicePickerVariant.rows;
    final BorderRadius? corners = rows ? BorderRadius.circular(aura.radii.md) : null;
    // Rows pad s3 - s1/2 by s4 - s1/2; contained s3 by s2; dense s2 (choice-picker.md, Sizes).
    final double padY = dense ? spacing.s2 : (rows ? spacing.s3 - spacing.s1 / 2 : spacing.s3);
    final double padX = rows ? spacing.s4 - spacing.s1 / 2 : spacing.s2;
    final double indicatorSize = AuraSelectionMark.sideOf(aura);
    final double minHeight = dense ? 48 : spacing.rowH; // 48: affordance.standardTapTarget
    final bool hasSub = option.sub != null && option.sub!.isNotEmpty;
    final bool hasTrailing = option.trailing != null && option.trailing!.isNotEmpty;

    final TextStyle labelRole = strongLabel ? aura.typography.label : aura.typography.body;
    final TextStyle labelStyle = labelRole(color: colors.ink.primary);

    // Title-only labels drop the first ascent and last descent so they centre optically.
    final Widget label = Text(
      option.label,
      style: labelStyle,
      textHeightBehavior: hasSub
          ? null
          : const TextHeightBehavior(applyHeightToFirstAscent: false, applyHeightToLastDescent: false),
    );

    final Widget textColumn = AuraPart(
      id: 'text-column',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          label,
          if (hasSub) ...<Widget>[
            const SizedBox(height: _subGap),
            Text(option.sub!, style: aura.typography.bodySmall(color: colors.ink.secondary)),
          ],
        ],
      ),
    );

    final Widget trigger = Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: padX, vertical: padY),
      child: Row(
        children: <Widget>[
          AuraPart(
            id: 'state-indicator',
            child: AuraSelectionMark.radio(selected: selected, part: null),
          ),
          SizedBox(width: spacing.s3),
          Expanded(child: textColumn),
          if (hasTrailing) ...<Widget>[
            SizedBox(width: spacing.s2),
            AuraPart(
              id: 'trailing-text',
              child: Text(
                option.trailing!,
                maxLines: 1,
                softWrap: false,
                style: aura.typography.metadata(color: colors.ink.primary),
              ),
            ),
          ],
        ],
      ),
    );

    final String spoken = <String>[
      option.label,
      if (hasSub) option.sub!,
      if (hasTrailing) option.trailing!,
    ].join(', ');

    final Widget pressable = AuraPressable(
      onTap: onTap,
      // The row is one stop of a group the arrow keys move through; focus is taken below.
      focusable: false,
      treatment: AuraPressTreatment.tint,
      borderRadius: corners,
      haptic: AuraPressHaptic.selection,
      // Every row is at least 48 tall already.
      enforceMinTapTarget: false,
      semanticLabel: spoken,
      // `selected` and the group join the pressable's node; the text is not read again.
      child: Semantics(
        selected: selected,
        inMutuallyExclusiveGroup: true,
        child: AuraGroupKeys(
          layout: AuraGroupLayout.column,
          onMove: onMove,
          child: AuraFocusable(
            focusNode: focusNode,
            skipTraversal: skipTraversal,
            onActivate: onTap,
            // Its own ring, round the row's edge: a row here is a card or a cell, with no box inside it.
            builder: (BuildContext context, bool focusVisible) => AuraFocusRing(
              visible: focusVisible,
              borderRadius: corners ?? BorderRadius.zero,
              child: ExcludeSemantics(
                child: ConstrainedBox(
                  constraints: BoxConstraints(minHeight: minHeight),
                  child: Align(alignment: AlignmentDirectional.centerStart, child: trigger),
                ),
              ),
            ),
          ),
        ),
      ),
    );

    Widget? embedded;
    if (option.content != null) {
      embedded = AuraPart(
        id: 'embedded-content',
        child: option.contentContainerless
            ? Padding(
                // Start inset: horizontal padding + indicator + gap (choice-picker.md, Sizes).
                padding: EdgeInsetsDirectional.only(
                  start: padX + indicatorSize + spacing.s3,
                  end: spacing.s4,
                  bottom: padY,
                ),
                child: option.content,
              )
            : Padding(
                padding: EdgeInsetsDirectional.only(start: spacing.s4, end: spacing.s4, bottom: padY),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: colors.surfaces.surface,
                    borderRadius: BorderRadius.circular(aura.radii.sm),
                    border: Border.all(color: colors.hairlines.line, width: _restBorder),
                  ),
                  child: Padding(
                    padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.s5, vertical: spacing.s3),
                    child: option.content,
                  ),
                ),
              ),
      );
    }

    return AuraPart.around(
      id: 'row-container',
      builder: (BuildContext context, bool drawn, Widget child) {
        if (!drawn) return DecoratedBox(decoration: const BoxDecoration(), child: child);
        if (rows) {
          return DecoratedBox(
            decoration: BoxDecoration(
              color: selected ? colors.neutral.soft : colors.surfaces.surface,
              borderRadius: corners,
              // Painted inside the box, so a chosen row's thicker edge moves nothing.
              border: Border.all(
                color: selected ? colors.selection.outline : colors.hairlines.line,
                width: selected ? _selectedBorder : _restBorder,
              ),
            ),
            child: child,
          );
        }
        return DecoratedBox(
          decoration: BoxDecoration(
            border: last
                ? null
                : Border(
                    bottom: BorderSide(color: colors.hairlines.line, width: _restBorder),
                  ),
          ),
          child: child,
        );
      },
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[pressable, ?embedded],
      ),
    );
  }
}
