import 'package:flutter/scheduler.dart';
import 'package:flutter/semantics.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../search_field/search_field.dart';
import '../section_header/section_header.dart';
import 'select_arrows.dart';
import 'select_panel_logic.dart';
import 'select_panel_row.dart';

export 'select_sheet.dart' show auraSelectLayer, showAuraSelect;

/// One option of a pick-one list: the select panel lists them, the select field shows the chosen
/// one (select-panel.md and select-field.md, API).
@immutable
class AuraSelectOption<T extends Object> {
  const AuraSelectOption({
    required this.value,
    required this.label,
    this.description,
    this.supportingLines = const <String>[],
    this.trailing,
    this.trailingLabel,
    this.searchTerms = const <String>[],
    this.semanticLabel,
    this.sectionLabel,
    this.enabled = true,
  });

  /// The identity handed to `onChanged`.
  final T value;

  /// The option, drawn as written. Keep it short.
  final String label;

  /// A fact the choice needs, under the label; searched.
  final String? description;

  /// Further lines under the description; blank ones are skipped. Not searched.
  final List<String> supportingLines;

  /// A value at the row's end, such as "16 hours".
  final String? trailing;

  /// A small line under [trailing], such as "Available".
  final String? trailingLabel;

  /// More words a search matches.
  final List<String> searchTerms;

  /// Spoken in place of [label]; also what the select field speaks.
  final String? semanticLabel;

  /// The section the option belongs to; a heading shows where it changes. Group options by
  /// section in the list.
  final String? sectionLabel;

  /// False: shown, but cannot be picked.
  final bool enabled;
}

/// The words of a panel's search field and of its empty result, all localised by the caller.
@immutable
class AuraSelectSearchCopy {
  const AuraSelectSearchCopy({
    required this.placeholder,
    required this.semanticLabel,
    required this.clearSemanticLabel,
    required this.emptyResultsLabel,
  });

  /// The field's visible hint.
  final String placeholder;

  /// The field's spoken name.
  final String semanticLabel;

  /// The clear button's spoken name.
  final String clearSemanticLabel;

  /// Shown, and announced, when the search matches nothing.
  final String emptyResultsLabel;
}

/// How a select sheet or layer commits a pick (select-panel.md, Variants).
enum AuraSelectCommitMode {
  /// A tap on another option commits it and closes; a tap on the chosen one closes with no
  /// change. No footer.
  immediate,

  /// Taps change a draft; Apply in the footer commits it and closes.
  explicit,
}

/// A list of options where people pick one, ready to place in any sheet (select-panel.md).
///
/// Controlled: the caller owns [value]. A tap on another enabled option calls [onChanged] with
/// its value; a tap on the chosen one calls [onReselect]. The arrow keys move to the next or
/// previous enabled option, wrapping, pick it and focus it; the group is one Tab stop. Above 10
/// options, given [search], a search field narrows the list. The panel is a column as tall as
/// its rows: the sheet around it scrolls. Open it with [showAuraSelect], or as a sheet stack's
/// layer with [auraSelectLayer].
class AuraSelectPanel<T extends Object> extends StatefulWidget {
  AuraSelectPanel({
    super.key,
    required this.options,
    this.value,
    this.onChanged,
    this.onReselect,
    this.search,
    this.semanticLabel,
  }) : assert(options.isNotEmpty, 'A select panel needs at least one option.'),
       assert(
         options.map((AuraSelectOption<T> o) => o.value).toSet().length == options.length,
         'Option values must be unique.',
       ),
       assert(
         value == null || options.any((AuraSelectOption<T> o) => o.value == value),
         'The value must name an option.',
       );

  /// In source order.
  final List<AuraSelectOption<T>> options;

  /// The chosen value; null: unanswered.
  final T? value;

  /// Receives the chosen value. Null: every row is unavailable.
  final ValueChanged<T>? onChanged;

  /// The chosen option was chosen again.
  final VoidCallback? onReselect;

  /// The search field's words; it shows above 10 options.
  final AuraSelectSearchCopy? search;

  /// The group's spoken name.
  final String? semanticLabel;

  @override
  State<AuraSelectPanel<T>> createState() => _AuraSelectPanelState<T>();
}

class _AuraSelectPanelState<T extends Object> extends State<AuraSelectPanel<T>> {
  final TextEditingController _query = TextEditingController();
  final Map<T, FocusNode> _nodes = <T, FocusNode>{};

  bool get _searchShown =>
      selectShowsSearch(optionCount: widget.options.length, hasCopy: widget.search != null);

  @override
  void initState() {
    super.initState();
    // The controller, not the field's callback: a query set in code filters too.
    _query.addListener(_onQuery);
  }

  @override
  void didUpdateWidget(AuraSelectPanel<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    // A search field that goes takes its query with it.
    if (!_searchShown && _query.text.isNotEmpty) _query.clear();
    final Set<T> values = <T>{for (final AuraSelectOption<T> o in widget.options) o.value};
    final List<T> gone = <T>[
      for (final T v in _nodes.keys)
        if (!values.contains(v)) v,
    ];
    if (gone.isEmpty) return;
    final List<FocusNode> stale = <FocusNode>[for (final T v in gone) _nodes.remove(v)!];
    // Their rows leave in this frame; the nodes go once they have.
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      for (final FocusNode n in stale) {
        n.dispose();
      }
    });
  }

  @override
  void dispose() {
    _query
      ..removeListener(_onQuery)
      ..dispose();
    for (final FocusNode n in _nodes.values) {
      n.dispose();
    }
    super.dispose();
  }

  void _onQuery() {
    if (mounted) setState(() {});
  }

  FocusNode _node(T value) => _nodes[value] ??= FocusNode(debugLabel: 'AuraSelectPanel row');

  KeyEventResult _onKey(
    KeyEvent event, {
    required int index,
    required List<AuraSelectOption<T>> visible,
    required List<bool> enabled,
  }) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final LogicalKeyboardKey key = event.logicalKey;
    final int? step = key == LogicalKeyboardKey.arrowDown || key == LogicalKeyboardKey.arrowRight
        ? 1
        : key == LogicalKeyboardKey.arrowUp || key == LogicalKeyboardKey.arrowLeft
        ? -1
        : null;
    if (step == null) return KeyEventResult.ignored;
    final int? next = selectNeighbour(enabled, index, step);
    if (next == null) return KeyEventResult.handled;
    if (!SelectArrowsMoveFocusOnly.of(context)) widget.onChanged?.call(visible[next].value);
    final FocusNode node = _node(visible[next].value)..requestFocus();
    // In a long list the row comes into view, at the edge it moved toward.
    final BuildContext? row = node.context;
    if (row != null) {
      final aura = context.aura;
      final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
      Scrollable.ensureVisible(
        row,
        duration: still ? Duration.zero : aura.motion.durBase,
        curve: aura.motion.standard,
        alignmentPolicy: next > index
            ? ScrollPositionAlignmentPolicy.keepVisibleAtEnd
            : ScrollPositionAlignmentPolicy.keepVisibleAtStart,
      );
    }
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final AuraSelectSearchCopy? copy = _searchShown ? widget.search : null;
    final List<AuraSelectOption<T>> visible = copy == null
        ? widget.options
        : filterSelectOptions<T>(widget.options, _query.text);
    final bool takesChanges = widget.onChanged != null;
    final List<bool> enabled = <bool>[for (final AuraSelectOption<T> o in visible) takesChanges && o.enabled];
    final int selected = visible.indexWhere((AuraSelectOption<T> o) => o.value == widget.value);
    final int? stop = selectTabStop(enabled, selected);
    // A state the gallery holds shows on the Tab stop alone, not on every row and the field.
    // Every row gets the same wrapper, so a row keeps its state as the stop moves.
    Widget hold(Widget child, {required bool shown}) =>
        AuraShownState.only(context, shown: shown, child: child);

    final List<Widget> children = <Widget>[
      if (copy != null) ...<Widget>[
        Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
          child: AuraPart(
            id: 'search-field',
            child: hold(
              AuraSearchField(
                controller: _query,
                semanticLabel: copy.semanticLabel,
                placeholder: copy.placeholder,
                clearSemanticLabel: copy.clearSemanticLabel,
              ),
              shown: false,
            ),
          ),
        ),
        SizedBox(height: spacing.s2),
      ],
    ];

    if (visible.isEmpty) {
      children.add(
        Semantics(
          container: true,
          liveRegion: true,
          child: Padding(
            padding: EdgeInsets.all(spacing.padScreen),
            child: AuraPart(
              id: 'empty-results-message',
              child: Text(
                copy!.emptyResultsLabel,
                textAlign: TextAlign.center,
                style: aura.typography.body(color: aura.colors.ink.secondary),
              ),
            ),
          ),
        ),
      );
    } else {
      final List<Widget> rows = <Widget>[];
      int index = 0;
      for (final SelectEntry<T> entry in selectEntries<T>(visible)) {
        switch (entry) {
          case SelectHeading<T>(:final String label):
            rows.add(_Heading(label: label));
          case SelectRow<T>(:final AuraSelectOption<T> option):
            final int i = index++;
            final bool on = enabled[i];
            final bool isSelected = i == selected;
            final VoidCallback? activate = !on
                ? null
                : isSelected
                ? () => widget.onReselect?.call()
                : () => widget.onChanged!(option.value);
            final Widget row = SelectPanelRow<T>(
              option: option,
              selected: isSelected,
              enabled: on,
              focusNode: _node(option.value),
              tabStop: i == stop,
              onActivate: activate,
              onKey: (KeyEvent e) => _onKey(e, index: i, visible: visible, enabled: enabled),
            );
            // Keyed by value, so a row keeps its state as a search narrows the list.
            rows.add(KeyedSubtree(key: ValueKey<T>(option.value), child: hold(row, shown: i == stop)));
        }
      }
      children.add(
        FocusTraversalGroup(
          child: Semantics(
            container: true,
            explicitChildNodes: true,
            role: SemanticsRole.radioGroup,
            label: widget.semanticLabel,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: rows,
            ),
          ),
        ),
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: children,
    );
  }
}

/// A section heading: `s4` above, the gutter at the sides, `s1` below (select-panel.md,
/// Anatomy 2; Sizes / Dimensions: Section header).
class _Heading extends StatelessWidget {
  const _Heading({required this.label});

  final String label;

  @override
  Widget build(BuildContext context) {
    final spacing = context.aura.spacing;
    return Padding(
      padding: EdgeInsetsDirectional.fromSTEB(spacing.padScreen, spacing.s4, spacing.padScreen, spacing.s1),
      child: AuraPart(
        id: 'section-header',
        child: Semantics(
          container: true,
          header: true,
          // The gap above is this widget's, so the named piece is the label's line alone.
          child: AuraSubsectionHeader(label: label, leadingGap: 0),
        ),
      ),
    );
  }
}
