import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../chip/chip.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import 'filter_bar_fit.dart';
import 'filter_bar_items.dart';
import 'filter_bar_row.dart';

/// One option a filter bar keeps on the page (filter-bar.md, API).
@immutable
class AuraFilterOption<T> {
  const AuraFilterOption({required this.value, required this.label, this.icon});

  /// What [AuraFilterBar.onToggle] is called with. Unique in a bar.
  final T value;

  /// The chip's text, drawn as written.
  final String label;

  /// The glyph at the chip's logical start.
  final AuraIconName? icon;
}

/// A filter added from the sheet: a chip people can remove (filter-bar.md, API).
@immutable
class AuraAppliedFilter {
  const AuraAppliedFilter({required this.label, required this.removeSemanticLabel, required this.onRemove});

  /// The chip's text, drawn as written.
  final String label;

  /// The chip's spoken name: the label, then what the tap does ("Time off, remove filter").
  final String removeSemanticLabel;

  /// Called by a tap anywhere on the chip, and by Enter, Space, Backspace and Delete on it. The
  /// bar does not remove it: the caller drops it.
  final VoidCallback onRemove;
}

/// The row of filters over a list: options to turn on and off, or the filters added from a
/// sheet, with a line under it that counts the results (filter-bar.md).
///
/// The form follows from what it is given: [options] alone, [applied] alone, or both. It holds no
/// state: the caller keeps [selected] and [applied] and rebuilds it. It fills the width it is
/// given, which must be bounded, and pads itself with the screen gutter. Options that do not fit
/// on [maxRows] rows are tucked away behind the Filters button when there is a sheet to open
/// ([onFilters]); the ones that are on always show.
class AuraFilterBar<T extends Object> extends StatefulWidget {
  const AuraFilterBar({
    super.key,
    this.options = const [],
    this.selected = const {},
    this.onToggle,
    this.caption,
    this.semanticLabel,
    this.applied,
    this.filtersLabel,
    this.onFilters,
    this.filtersSemanticLabelBuilder,
    this.filtersCount,
    this.emptyLabel,
    this.moreLabelBuilder,
    this.status,
    this.clearLabel,
    this.onClear,
    this.maxRows = 2,
  }) : assert(maxRows >= 1, 'maxRows is at least 1 (filter-bar.md, Layout & behaviour).'),
       assert(
         caption != null || semanticLabel != null,
         'The row is a group with a name: a caption or a semanticLabel.',
       ),
       assert(onClear == null || clearLabel != null, 'Clear needs its word: clearLabel.'),
       assert(
         onFilters == null || (filtersLabel != null && filtersSemanticLabelBuilder != null),
         'The Filters button needs filtersLabel and filtersSemanticLabelBuilder.',
       ),
       assert(filtersCount == null || filtersCount >= 0);

  /// The options that stay on the page.
  final List<AuraFilterOption<T>> options;

  /// The options that are on.
  final Set<T> selected;

  /// Called with the value of the option that was tapped.
  final ValueChanged<T>? onToggle;

  /// Names the set of options ("Filter by type"); only with options. It is the group's spoken
  /// name when [semanticLabel] is null.
  final String? caption;

  /// The group's spoken name. Null: the caption.
  final String? semanticLabel;

  /// The filters added from the sheet. Null: this screen has none to add. Given, even empty, the
  /// Filters button leads the row.
  final List<AuraAppliedFilter>? applied;

  /// The Filters button's word.
  final String? filtersLabel;

  /// Opens the sheet. Only the Filters button does. Null: no options are ever tucked away.
  final VoidCallback? onFilters;

  /// The Filters button's spoken name for a count: "Filters, 1 applied".
  final String Function(int count)? filtersSemanticLabelBuilder;

  /// The count on the Filters button. Null: the options that are on plus the applied chips.
  final int? filtersCount;

  /// Beside the Filters button when nothing is applied: "No filters applied".
  final String? emptyLabel;

  /// The more text for a number of options tucked away: "16 more options", "1 more option".
  final String Function(int hidden)? moreLabelBuilder;

  /// The status line: "33 requests · 1 filter on".
  final String? status;

  /// Clear's word.
  final String? clearLabel;

  /// Called by Clear, which shows when the count is above 0. The bar clears nothing itself.
  final VoidCallback? onClear;

  /// The rows the options may take before they are tucked away.
  final int maxRows;

  @override
  State<AuraFilterBar<T>> createState() => _AuraFilterBarState<T>();
}

class _AuraFilterBarState<T extends Object> extends State<AuraFilterBar<T>> {
  final FocusNode _filtersNode = FocusNode(debugLabel: 'Filters');
  final Map<T, FocusNode> _optionNodes = <T, FocusNode>{};
  final Map<Object, FocusNode> _appliedNodes = <Object, FocusNode>{};

  /// The option, or the applied chip and its place, that has focus now. When it leaves the row,
  /// focus goes on to what takes its place (filter-bar.md, Layout & behaviour).
  T? _focusedOption;
  (Object, int)? _focusedApplied;

  @override
  void dispose() {
    _filtersNode.dispose();
    for (final FocusNode node in _optionNodes.values) {
      node.dispose();
    }
    for (final FocusNode node in _appliedNodes.values) {
      node.dispose();
    }
    super.dispose();
  }

  FocusNode _optionNode(T value) => _optionNodes.putIfAbsent(value, () => FocusNode(debugLabel: 'Option'));

  FocusNode _appliedNode(Object key) =>
      _appliedNodes.putIfAbsent(key, () => FocusNode(debugLabel: 'Applied'));

  /// The applied chips' keys: the label, and which of that label it is.
  List<Object> _appliedKeys(List<AuraAppliedFilter> applied) {
    final Map<String, int> seen = <String, int>{};
    return <Object>[
      for (final AuraAppliedFilter a in applied)
        ('applied', a.label, seen[a.label] = (seen[a.label] ?? -1) + 1),
    ];
  }

  int get _count {
    final AuraFilterBar<T> w = widget;
    final int? given = w.filtersCount;
    if (given != null) return given;
    var on = 0;
    for (final AuraFilterOption<T> o in w.options) {
      if (w.selected.contains(o.value)) on += 1;
    }
    return on + (w.applied?.length ?? 0);
  }

  bool _debugValid() {
    final AuraFilterBar<T> w = widget;
    final bool hasOptions = w.options.isNotEmpty;
    assert(!hasOptions || w.onToggle != null, 'Options need onToggle.');
    assert(
      (hasOptions && w.applied == null) || w.onFilters != null,
      'A bar with no options, or with applied, has a Filters button: it needs onFilters.',
    );
    assert(
      !hasOptions || w.onFilters == null || w.moreLabelBuilder != null,
      'Options that collapse need moreLabelBuilder.',
    );
    assert(hasOptions || w.emptyLabel != null, 'A bar with no options needs emptyLabel.');
    assert(w.caption == null || hasOptions, 'A caption names the options: only with options.');
    assert(
      w.options.map((AuraFilterOption<T> o) => o.value).toSet().length == w.options.length,
      'Option values are unique.',
    );
    return true;
  }

  void _toggle(T value) => widget.onToggle?.call(value);

  void _onOptionFocus(T value, bool focused) {
    if (focused) {
      _focusedOption = value;
      _focusedApplied = null;
    } else if (_focusedOption == value) {
      _focusedOption = null;
    }
  }

  void _onAppliedFocus(Object key, int index, bool focused) {
    if (focused) {
      _focusedApplied = (key, index);
      _focusedOption = null;
    } else if (_focusedApplied?.$1 == key) {
      _focusedApplied = null;
    }
  }

  /// Run while the row is built: when what has focus is no longer in it, focus goes to what takes
  /// its place, once the new row is in the tree. An option hands on to the next option in view,
  /// then the first applied chip, then the Filters button; an applied chip to the one now in its
  /// place, then the Filters button.
  void _followFocus(FilterBarFit fit, List<Object> appliedKeys) {
    final List<AuraFilterOption<T>> options = widget.options;
    FocusNode? target;
    var inside = false;
    final T? option = _focusedOption;
    if (option != null) {
      final int index = options.indexWhere((AuraFilterOption<T> o) => o.value == option);
      if (index < 0 || !fit.shown.contains(index)) {
        _focusedOption = null;
        final int next = fit.shown.firstWhere((int i) => i > index, orElse: () => -1);
        if (next >= 0) {
          target = _optionNode(options[next].value);
        } else if (appliedKeys.isNotEmpty) {
          target = _appliedNode(appliedKeys.first);
          inside = true;
        } else if (fit.filters) {
          target = _filtersNode;
        }
      }
    }
    final (Object, int)? applied = _focusedApplied;
    if (applied != null && !appliedKeys.contains(applied.$1)) {
      _focusedApplied = null;
      if (applied.$2 < appliedKeys.length) {
        target = _appliedNode(appliedKeys[applied.$2]);
        inside = true;
      } else if (fit.filters) {
        target = _filtersNode;
        inside = false;
      }
    }
    final FocusNode? to = target;
    if (to == null) return;
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (!mounted) return;
      // An applied chip's own node is inside the wrapper the bar keeps for it.
      final FocusNode? node = inside ? to.traversalDescendants.firstOrNull : to;
      node?.requestFocus();
    }, debugLabel: 'AuraFilterBar.followFocus');
  }

  @override
  Widget build(BuildContext context) {
    assert(_debugValid());
    final aura = context.aura;
    final spacing = aura.spacing;
    final AuraFilterBar<T> w = widget;
    final List<AuraFilterOption<T>> options = w.options;
    final List<AuraAppliedFilter> applied = w.applied ?? const <AuraAppliedFilter>[];
    final List<Object> appliedKeys = _appliedKeys(applied);
    final int count = _count;
    final VoidCallback? onFilters = w.onFilters;
    final bool lead = onFilters != null && (options.isEmpty || w.applied != null);
    final Set<int> on = <int>{
      for (int i = 0; i < options.length; i++)
        if (w.selected.contains(options[i].value)) i,
    };
    // The most options that can be tucked away: those that are off.
    final int mostHidden = onFilters == null || w.moreLabelBuilder == null ? 0 : options.length - on.length;

    Widget filtersButton({required bool real}) => FilterBarFiltersButton(
      label: w.filtersLabel!,
      count: count,
      semanticLabel: w.filtersSemanticLabelBuilder!(count),
      onTap: onFilters!,
      focusNode: real ? _filtersNode : null,
    );

    Widget option(int i, {required bool real}) {
      final AuraFilterOption<T> o = options[i];
      return AuraPart(
        id: 'option',
        child: FilterBarOptionChip(
          label: o.label,
          icon: o.icon,
          on: on.contains(i),
          onTap: () => _toggle(o.value),
          focusNode: real ? _optionNode(o.value) : null,
          onFocusChange: real ? (bool focused) => _onOptionFocus(o.value, focused) : null,
        ),
      );
    }

    Widget appliedChip(int j, {required bool real}) {
      final AuraAppliedFilter a = applied[j];
      final Widget chip = AuraChip(
        label: a.label,
        onDismiss: a.onRemove,
        dismissSemanticLabel: a.removeSemanticLabel,
      );
      final Object key = appliedKeys[j];
      return AuraPart(
        id: 'applied',
        child: real
            // The chip focuses itself; the bar only listens, and keeps a handle to hand focus to.
            ? Focus(
                focusNode: _appliedNode(key),
                canRequestFocus: false,
                skipTraversal: true,
                includeSemantics: false,
                onFocusChange: (bool focused) => _onAppliedFocus(key, j, focused),
                child: chip,
              )
            : chip,
      );
    }

    final List<Widget> standIns = <Widget>[
      if (onFilters != null)
        KeyedSubtree(key: const ValueKey<Object>(('filters',)), child: filtersButton(real: false)),
      for (int i = 0; i < options.length; i++)
        KeyedSubtree(key: ValueKey<Object>(('option', options[i].value)), child: option(i, real: false)),
      for (int j = 0; j < applied.length; j++)
        KeyedSubtree(key: ValueKey<Object>(appliedKeys[j]), child: appliedChip(j, real: false)),
      for (int h = 1; h <= mostHidden; h++)
        KeyedSubtree(
          key: ValueKey<Object>(('more', h)),
          child: FilterBarText(part: 'more', text: w.moreLabelBuilder!(h)),
        ),
    ];

    FilterBarFit fit(List<double> widths, double width) {
      var k = 0;
      final double? filters = onFilters != null ? widths[k++] : null;
      final List<double> optionWidths = widths.sublist(k, k += options.length);
      final List<double> appliedWidths = widths.sublist(k, k += applied.length);
      final List<double> moreWidths = widths.sublist(k);
      return fitFilterBar(
        width: width,
        gap: spacing.s2,
        options: optionWidths,
        on: on,
        applied: appliedWidths,
        filters: filters,
        filtersLead: lead,
        more: (int hidden) =>
            moreWidths.isEmpty ? 0 : moreWidths[(hidden - 1).clamp(0, moreWidths.length - 1)],
        maxRows: w.maxRows,
      );
    }

    Widget row(BuildContext context, FilterBarFit fit) {
      _followFocus(fit, appliedKeys);
      final String Function(int hidden)? more = w.moreLabelBuilder;
      final String? empty = w.emptyLabel;
      return Wrap(
        spacing: spacing.s2,
        // Tap areas touch, so rows of 32 pills in 44 tall areas are `s3` apart (decision
        // `chip-row-gap`).
        runSpacing: 0,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: <Widget>[
          if (fit.filters && onFilters != null)
            KeyedSubtree(key: const ValueKey<Object>(('filters',)), child: filtersButton(real: true)),
          for (final int i in fit.shown)
            KeyedSubtree(key: ValueKey<Object>(('option', options[i].value)), child: option(i, real: true)),
          for (int j = 0; j < applied.length; j++)
            KeyedSubtree(key: ValueKey<Object>(appliedKeys[j]), child: appliedChip(j, real: true)),
          if (fit.hidden > 0 && more != null)
            KeyedSubtree(
              key: const ValueKey<Object>(('more',)),
              child: FilterBarText(part: 'more', text: more(fit.hidden)),
            ),
          if (options.isEmpty && applied.isEmpty && empty != null)
            KeyedSubtree(
              key: const ValueKey<Object>(('empty',)),
              child: FilterBarText(part: 'empty', text: empty),
            ),
        ],
      );
    }

    final String? caption = w.caption;
    final VoidCallback? onClear = w.onClear;
    final bool clear = onClear != null && count > 0;
    return FocusTraversalGroup(
      child: AuraPart.around(
        id: 'outer-padding',
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              if (caption != null) ...<Widget>[
                AuraPart(
                  id: 'caption',
                  // The caption is the group's name; it is not read a second time.
                  child: ExcludeSemantics(
                    child: Text(
                      caption,
                      // Proportional figures: a caption is words, and tabular figures widen its spaces.
                      style: aura.typography
                          .metadataStrong(color: aura.colors.ink.secondary)
                          .copyWith(fontFeatures: const <FontFeature>[]),
                      maxLines: 1,
                      softWrap: false,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ),
                SizedBox(height: spacing.s1),
              ],
              Semantics(
                container: true,
                explicitChildNodes: true,
                label: w.semanticLabel ?? caption,
                child: FilterBarRow(standIns: standIns, fit: fit, builder: row),
              ),
              if (w.status != null || clear)
                Padding(
                  padding: EdgeInsetsDirectional.only(top: spacing.s1, bottom: spacing.s2),
                  child: FilterBarStatusLine(
                    status: w.status,
                    clear: clear ? FilterBarClear(label: w.clearLabel!, onPressed: onClear) : null,
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
