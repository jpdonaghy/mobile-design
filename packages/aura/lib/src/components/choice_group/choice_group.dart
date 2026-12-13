import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../selection_mark/selection_mark.dart';
import '../selection_option/selection_option.dart';

/// The gap under the label, and the radio's drop when supporting text shows (choice-group.md:
/// `s1/2`).
const double _supportGap = 2;

/// The hairline between rows (choice-group.md, Sizes / Dimensions).
const double _hairline = 1;

/// A list of three to six answers where exactly one is picked (choice-group.md).
///
/// Controlled: the caller owns [value]. Picking an answer calls [onChanged] with its identity;
/// tapping the picked one again does nothing unless [allowEmptySelection]. Arrow keys move to the
/// next enabled answer, pick it and focus it; Tab leaves the group. Null [onChanged], or a
/// surrounding Field that waits on an earlier answer, makes the whole group unavailable.
class AuraChoiceGroup<T extends Object> extends StatefulWidget {
  AuraChoiceGroup({
    super.key,
    required this.options,
    this.value,
    this.onChanged,
    this.allowEmptySelection = false,
    this.semanticLabel,
    this.contained = false,
  }) : assert(options.length >= 3 && options.length <= 6, 'A choice group has three to six options.'),
       assert(
         options.map((AuraSelectionOption<T> o) => o.value).toSet().length == options.length,
         'Option values must be unique.',
       ),
       assert(
         value == null || options.any((AuraSelectionOption<T> o) => o.value == value),
         'The value must match an option.',
       );

  final List<AuraSelectionOption<T>> options;

  /// The picked identity; null: unanswered.
  final T? value;

  /// Receives the identity, or null when cleared. Null: unavailable.
  final ValueChanged<T?>? onChanged;

  /// Tapping the picked row clears it.
  final bool allowEmptySelection;

  /// Spoken as the group's name; the surrounding Field's label otherwise.
  final String? semanticLabel;

  /// Drops the rows' side padding: the enclosing Field supplies the gutter.
  final bool contained;

  @override
  State<AuraChoiceGroup<T>> createState() => _AuraChoiceGroupState<T>();
}

class _AuraChoiceGroupState<T extends Object> extends State<AuraChoiceGroup<T>> {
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
      _nodes.add(FocusNode(debugLabel: 'choice-group row ${_nodes.length}'));
    }
    while (_nodes.length > widget.options.length) {
      _nodes.removeLast().dispose();
    }
  }

  bool _rowEnabled(int i, bool groupEnabled) => groupEnabled && widget.options[i].enabled;

  // Moves by [step] over enabled rows, wrapping; null when there is nowhere else to go.
  int? _neighbour(int from, int step, bool groupEnabled) {
    final int n = widget.options.length;
    for (int k = 1; k < n; k++) {
      final int i = (from + step * k) % n;
      if (_rowEnabled(i, groupEnabled)) return i;
    }
    return null;
  }

  KeyEventResult _onKey(int index, bool groupEnabled, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final LogicalKeyboardKey key = event.logicalKey;
    final int? step = key == LogicalKeyboardKey.arrowDown || key == LogicalKeyboardKey.arrowRight
        ? 1
        : key == LogicalKeyboardKey.arrowUp || key == LogicalKeyboardKey.arrowLeft
        ? -1
        : null;
    if (step == null) return KeyEventResult.ignored;
    final int? next = _neighbour(index, step, groupEnabled);
    if (next != null) {
      widget.onChanged?.call(widget.options[next].value);
      _nodes[next].requestFocus();
    }
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) {
    _syncNodes();
    final aura = context.aura;
    final AuraFieldScope? scope = AuraFieldScope.maybeOf(context);
    final bool groupEnabled = widget.onChanged != null && !(scope?.dependentPending ?? false);
    final bool error = scope?.hasError ?? false;
    final List<AuraSelectionOption<T>> options = widget.options;
    final int selected = options.indexWhere((AuraSelectionOption<T> o) => o.value == widget.value);
    // Roving tab stop: the picked enabled row, else the first enabled one.
    int stop = selected >= 0 && _rowEnabled(selected, groupEnabled) ? selected : -1;
    if (stop < 0) {
      stop = List<int>.generate(
        options.length,
        (int i) => i,
      ).firstWhere((int i) => _rowEnabled(i, groupEnabled), orElse: () => -1);
    }

    final List<Widget> rows = <Widget>[];
    for (int i = 0; i < options.length; i++) {
      final AuraSelectionOption<T> option = options[i];
      final bool enabled = _rowEnabled(i, groupEnabled);
      final bool isSelected = i == selected;
      final VoidCallback? activate = !enabled
          ? null
          : isSelected
          ? (widget.allowEmptySelection ? () => widget.onChanged!(null) : () {})
          : () => widget.onChanged!(option.value);
      rows.add(
        // A state the gallery holds shows on the Tab stop alone, never on every row.
        AuraShownState.only(
          context,
          shown: i == stop,
          child: _ChoiceRow(
            option: option,
            selected: isSelected,
            enabled: enabled,
            error: error,
            contained: widget.contained,
            focusNode: _nodes[i],
            skipTraversal: i != stop,
            onActivate: activate,
            onKey: (KeyEvent e) => _onKey(i, groupEnabled, e),
          ),
        ),
      );
      if (i < options.length - 1) {
        rows.add(
          AuraPart(
            id: 'hairline',
            child: ExcludeSemantics(
              child: SizedBox(
                height: _hairline,
                width: double.infinity,
                child: ColoredBox(color: aura.colors.hairlines.line),
              ),
            ),
          ),
        );
      }
    }

    return FocusTraversalGroup(
      child: Semantics(
        container: true,
        role: SemanticsRole.radioGroup,
        label: widget.semanticLabel ?? scope?.label,
        child: AuraPart.around(
          id: 'group',
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            mainAxisSize: MainAxisSize.min,
            children: rows,
          ),
        ),
      ),
    );
  }
}

class _ChoiceRow<T extends Object> extends StatelessWidget {
  const _ChoiceRow({
    required this.option,
    required this.selected,
    required this.enabled,
    required this.error,
    required this.contained,
    required this.focusNode,
    required this.skipTraversal,
    required this.onActivate,
    required this.onKey,
  });

  final AuraSelectionOption<T> option;
  final bool selected;
  final bool enabled;
  final bool error;
  final bool contained;
  final FocusNode focusNode;
  final bool skipTraversal;
  final VoidCallback? onActivate;
  final KeyEventResult Function(KeyEvent) onKey;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final String? support = option.supportingText?.trim();
    final bool hasSupport = support != null && support.isNotEmpty;
    final Color labelInk = enabled ? colors.ink.primary : colors.ink.quaternary;

    final Widget text = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        AuraPart(
          id: 'label',
          child: Text(option.label, style: aura.typography.label(color: labelInk)),
        ),
        if (hasSupport) ...<Widget>[
          const SizedBox(height: _supportGap),
          AuraPart(
            id: 'supporting-text',
            child: Text(support, style: aura.typography.bodySmall(color: colors.ink.secondary)),
          ),
        ],
      ],
    );

    final Widget content = Row(
      crossAxisAlignment: hasSupport ? CrossAxisAlignment.start : CrossAxisAlignment.center,
      children: <Widget>[
        Padding(
          padding: EdgeInsetsDirectional.only(top: hasSupport ? _supportGap : 0),
          child: AuraSelectionMark.radio(selected: selected, enabled: enabled, error: error),
        ),
        SizedBox(width: spacing.s3),
        Expanded(child: text),
      ],
    );

    return Semantics(
      container: true,
      excludeSemantics: true,
      label: option.semanticLabel ?? option.label,
      hint: hasSupport ? support : null,
      checked: selected,
      inMutuallyExclusiveGroup: true,
      enabled: enabled,
      focusable: enabled,
      onTap: onActivate,
      child: AuraPart.around(
        id: 'row',
        child: AuraPressable(
          focusable: false,
          onTap: onActivate,
          disabled: !enabled,
          treatment: AuraPressTreatment.tint,
          haptic: AuraPressHaptic.selection,
          enforceMinTapTarget: false,
          child: Focus(
            canRequestFocus: false,
            skipTraversal: true,
            onKeyEvent: (FocusNode _, KeyEvent e) => onKey(e),
            child: AuraFocusable(
              focusNode: focusNode,
              skipTraversal: skipTraversal,
              enabled: enabled,
              onActivate: onActivate,
              builder: (BuildContext context, bool focusVisible) => AuraRowFocus(
                visible: focusVisible,
                contained: contained,
                child: ConstrainedBox(
                  constraints: BoxConstraints(minHeight: spacing.rowH),
                  child: Align(
                    alignment: AlignmentDirectional.centerStart,
                    heightFactor: 1,
                    child: Padding(
                      padding: EdgeInsetsDirectional.symmetric(
                        horizontal: contained ? 0 : spacing.padScreen,
                        vertical: spacing.s2,
                      ),
                      child: content,
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
