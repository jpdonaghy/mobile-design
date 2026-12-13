import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../banner/banner.dart';
import '../chip/chip.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../search_field/search_field.dart';
import '../sheet/sheet.dart';
import '../sheet/sheet_route.dart';
import '../sheet_actions/sheet_actions.dart';
import '../sheet_header/sheet_header.dart';
import 'multi_select_all.dart';
import 'multi_select_logic.dart';
import 'multi_select_option.dart';
import 'multi_select_row.dart';

export 'multi_select_option.dart';

/// The applied divider's line (multi-select-sheet.md, Sizes / Dimensions: Applied divider).
const double _appliedLineWidth = 1;

/// The keys of the body's items that are not rows, of a type no option value shares.
enum _Slot { selectAll, empty, appliedDivider }

/// A sheet for picking several options from a long list, saved with Apply or dropped with Cancel
/// (multi-select-sheet.md).
///
/// It holds a draft: nothing counts until the commit button is pressed, and Cancel or Close drop
/// the changes. A long list that opens with picks lists them first, above a divider, in an order
/// fixed for as long as it is open. Search and filter chips show once there are more than
/// [searchThreshold] options and a search or a filter to show. [onCommit] is an optional async
/// gate: while it runs the sheet cannot be changed or dismissed; a failure keeps it open with a
/// banner. Open it with [showAuraMultiSelect], which completes with the picked values in source
/// order, or null. Drawn in place, it commits through the gate and closes nothing.
class AuraMultiSelectSheet<T> extends StatefulWidget {
  const AuraMultiSelectSheet({
    super.key,
    this.kicker,
    required this.title,
    this.subtitle,
    required this.closeSemanticLabel,
    required this.options,
    required this.initialValues,
    required this.selectedCountLabelBuilder,
    required this.commitLabelBuilder,
    required this.cancelLabel,
    this.emptySelectionHint,
    required this.selectAllLabel,
    this.selectAllResultsLabelBuilder,
    required this.clearLabel,
    required this.selectedSemanticLabel,
    required this.notSelectedSemanticLabel,
    required this.emptyResultsLabel,
    this.onCommit,
    this.onCommittingChanged,
    this.searchPlaceholder,
    this.searchSemanticLabel,
    this.clearSearchSemanticLabel,
    this.filters = const <Never>[],
    this.searchThreshold = 10,
  }) : assert(searchThreshold >= 0, 'searchThreshold counts options'),
       assert(
         searchPlaceholder == null ||
             (searchSemanticLabel != null &&
                 clearSearchSemanticLabel != null &&
                 selectAllResultsLabelBuilder != null),
         'a search needs searchSemanticLabel, clearSearchSemanticLabel and selectAllResultsLabelBuilder',
       );

  /// Small label above the title: the place this list belongs to.
  final String? kicker;

  /// The pinned title.
  final String title;

  /// Instructional context under the title.
  final String? subtitle;

  /// Close's spoken label.
  final String closeSemanticLabel;

  /// The rows, in source order; non-empty, values unique.
  final List<AuraMultiSelectOption<T>> options;

  /// The committed values, copied into the draft.
  final List<T> initialValues;

  /// The count beside Select all from the number picked in all, such as "3 selected".
  final String Function(int count) selectedCountLabelBuilder;

  /// The commit button's label from the number picked, such as "Apply (3)".
  final String Function(int count) commitLabelBuilder;

  /// The second button, under the commit button: it closes the sheet and drops the draft.
  final String cancelLabel;

  /// Shown above the buttons while nothing is picked, such as "Nothing selected. Apply clears
  /// this one."; null shows nothing.
  final String? emptySelectionHint;

  /// The Select all checkbox's label.
  final String selectAllLabel;

  /// Its label while a query is typed, from the number of rows in view, such as "Select all 4
  /// results"; required with a search.
  final String Function(int count)? selectAllResultsLabelBuilder;

  /// The Clear button's label.
  final String clearLabel;

  /// Spoken after a picked row.
  final String selectedSemanticLabel;

  /// Spoken after a row that is not picked.
  final String notSelectedSemanticLabel;

  /// The banner shown when nothing matches.
  final String emptyResultsLabel;

  /// Decides whether the picked values may be saved; null saves at once.
  final Future<AuraMultiSelectCommitResult> Function(List<T> selection)? onCommit;

  /// True as [onCommit] starts, false as it ends, so the host can hold its own dismissal.
  final ValueChanged<bool>? onCommittingChanged;

  /// The search field's hint; null: no search.
  final String? searchPlaceholder;

  /// The search field's spoken name; required with a search.
  final String? searchSemanticLabel;

  /// The search clear button's spoken name; required with a search.
  final String? clearSearchSemanticLabel;

  /// Filters shown as chips; the first is active at the start, so give an "All" first.
  final List<AuraMultiSelectFilter<T>> filters;

  /// Search and filters show, and the options picked at the start are listed first, when there
  /// are more options than this.
  final int searchThreshold;

  @override
  State<AuraMultiSelectSheet<T>> createState() => _AuraMultiSelectSheetState<T>();
}

class _AuraMultiSelectSheetState<T> extends State<AuraMultiSelectSheet<T>> {
  late Set<T> _draft = multiSelectInitialDraft(widget.options, widget.initialValues);
  late MultiSelectOrder<T> _order = _orderNow();
  final TextEditingController _query = TextEditingController();
  int _filter = 0;
  bool _committing = false;
  AuraMultiSelectCommitResult? _failure;

  @override
  void initState() {
    super.initState();
    _check();
  }

  @override
  void didUpdateWidget(AuraMultiSelectSheet<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    _check();
    if (!identical(widget.options, oldWidget.options)) {
      final Set<T> known = <T>{for (final AuraMultiSelectOption<T> o in widget.options) o.value};
      _draft = _draft.intersection(known);
    }
    // Picks never reorder the rows; only a new list or threshold does.
    if (!identical(widget.options, oldWidget.options) ||
        widget.searchThreshold != oldWidget.searchThreshold) {
      _order = _orderNow();
    }
    if (_filter >= widget.filters.length) _filter = 0;
  }

  MultiSelectOrder<T> _orderNow() =>
      multiSelectOrder(widget.options, widget.initialValues, searchThreshold: widget.searchThreshold);

  void _check() {
    assert(widget.options.isNotEmpty, 'a multi-select sheet needs options');
    assert(multiSelectValuesUnique(widget.options), 'option values must be unique');
  }

  @override
  void dispose() {
    _query.dispose();
    super.dispose();
  }

  /// The sheet route this is open in, or null when it is drawn in place.
  SheetRoute<Object?>? get _route => SheetRouteScope.maybeOf(context);

  bool get _hasSearch => widget.searchPlaceholder != null;

  bool get _discovery => multiSelectShowsDiscovery(
    optionCount: widget.options.length,
    searchThreshold: widget.searchThreshold,
    hasSearch: _hasSearch,
    hasFilters: widget.filters.isNotEmpty,
  );

  /// The query in force: none while search is hidden.
  String get _activeQuery => _discovery && _hasSearch ? _query.text : '';

  MultiSelectView<T> get _view {
    final bool discovery = _discovery;
    return multiSelectView(
      _order,
      query: _activeQuery,
      filter: discovery && widget.filters.isNotEmpty ? widget.filters[_filter] : null,
    );
  }

  /// Any change to the draft or the view clears a commit failure.
  void _change(VoidCallback change) => setState(() {
    change();
    _failure = null;
  });

  void _close() {
    if (_route != null) Navigator.maybePop(context);
  }

  /// Holds the route while a commit runs: the barrier stops answering, and the pop guard below
  /// holds Back, Esc and the pull.
  void _holdRoute(bool hold) {
    final SheetRoute<Object?>? route = _route;
    route?.setBarrier(action: _barrierTap, enabled: !hold && route.isDismissible);
  }

  void _barrierTap() => Navigator.maybePop(context);

  Future<void> _commit() async {
    if (_committing) return;
    final List<T> selection = multiSelectSelection(widget.options, _draft);
    final Future<AuraMultiSelectCommitResult> Function(List<T>)? gate = widget.onCommit;
    if (gate == null) {
      if (_route != null) Navigator.of(context).pop(selection);
      return;
    }
    setState(() {
      _committing = true;
      _failure = null;
    });
    _holdRoute(true);
    widget.onCommittingChanged?.call(true);
    late final AuraMultiSelectCommitResult result;
    bool answered = false;
    try {
      result = await gate(selection);
      answered = true;
    } finally {
      widget.onCommittingChanged?.call(false);
      if (mounted) {
        _holdRoute(false);
        // Leaving, the button keeps its spinner as the sheet goes.
        if (!(answered && result.succeeded && _route != null)) {
          setState(() {
            _committing = false;
            if (answered && !result.succeeded) _failure = result;
          });
        }
      }
    }
    if (mounted && result.succeeded && _route != null) Navigator.of(context).pop(selection);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final bool discovery = _discovery;
    final bool live = !_committing;
    final MultiSelectView<T> view = _view;
    final List<AuraMultiSelectOption<T>> visible = view.rows;
    final AuraMultiSelectCommitResult? failure = _failure;

    // The gallery holds a state on the first row, the one a person would be on, never on all.
    final AuraShownState? held = AuraShownState.maybeOf(context);
    Widget calm(Widget child) => held == null ? child : AuraShownState(child: child);

    final Widget head = calm(
      AuraSheetHeader(
        kicker: widget.kicker,
        title: widget.title,
        subtitle: widget.subtitle,
        closeSemanticLabel: widget.closeSemanticLabel,
        onClose: live ? _close : null,
      ),
    );

    Widget? belowHead;
    if (discovery || failure != null) {
      belowHead = calm(
        Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (failure != null)
              AuraPart(
                id: 'failure-banner',
                child: AuraBanner(
                  title: failure.title!,
                  message: failure.message,
                  tone: AuraBannerTone.danger,
                ),
              ),
            if (failure != null && discovery) SizedBox(height: spacing.s3),
            if (discovery) _discoveryControls(spacing, live),
          ],
        ),
      );
    }

    final String query = _activeQuery.trim();
    // Clear shows only while it could unpick something; committing, it shows disabled.
    final bool canClear = multiSelectCanClear(widget.options, _draft);
    final Widget selectAll = calm(
      MultiSelectAllRow(
        label: query.isEmpty ? widget.selectAllLabel : widget.selectAllResultsLabelBuilder!(visible.length),
        countLabel: widget.selectedCountLabelBuilder(_draft.length),
        clearLabel: widget.clearLabel,
        mark: multiSelectAllMark(visible, _draft),
        onSelectAll: live && multiSelectAllAvailable(visible)
            ? () => _change(() => _draft = multiSelectApplyAll(visible, _draft))
            : null,
        showClear: canClear,
        onClear: live && canClear
            ? () => _change(() => _draft = multiSelectClear(widget.options, _draft))
            : null,
      ),
    );

    // The body after Select all: the applied rows, the divider while both groups show, the rest.
    final List<Object> items = <Object>[
      ...view.applied,
      if (view.divider) _Slot.appliedDivider,
      ...view.rest,
    ];
    final Map<Key, int> slots = <Key, int>{
      for (int i = 0; i < items.length; i++)
        if (items[i] is AuraMultiSelectOption<T>)
          ValueKey<T>((items[i] as AuraMultiSelectOption<T>).value): i + 1,
    };
    final AuraMultiSelectOption<T>? first = visible.isEmpty ? null : visible.first;

    final Widget body = SliverList.builder(
      itemCount: 1 + (visible.isEmpty ? 1 : items.length),
      findChildIndexCallback: (Key key) => slots[key],
      itemBuilder: (BuildContext context, int index) {
        if (index == 0) return KeyedSubtree(key: const ValueKey<_Slot>(_Slot.selectAll), child: selectAll);
        if (visible.isEmpty) {
          return KeyedSubtree(
            key: const ValueKey<_Slot>(_Slot.empty),
            child: calm(
              Padding(
                padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen),
                child: AuraPart(
                  id: 'empty-results',
                  child: AuraBanner(
                    title: widget.emptyResultsLabel,
                    tone: AuraBannerTone.neutral,
                    showIcon: false,
                  ),
                ),
              ),
            ),
          );
        }
        final Object item = items[index - 1];
        if (item is! AuraMultiSelectOption<T>) {
          return KeyedSubtree(key: const ValueKey<_Slot>(_Slot.appliedDivider), child: _appliedDivider());
        }
        final AuraMultiSelectOption<T> option = item;
        final bool selected = _draft.contains(option.value);
        final Widget row = MultiSelectRow<T>(
          option: option,
          selected: selected,
          interactive: live,
          semanticLabel: multiSelectRowLabel(
            option,
            selected: selected,
            selectedLabel: widget.selectedSemanticLabel,
            notSelectedLabel: widget.notSelectedSemanticLabel,
          ),
          onToggle: () => _change(() => _draft = multiSelectToggle(_draft, option.value)),
        );
        return KeyedSubtree(
          key: ValueKey<T>(option.value),
          child: held == null || !identical(option, first)
              ? calm(row)
              : AuraShownState(
                  pressed: held.pressed,
                  hovered: held.hovered,
                  focused: held.focused,
                  child: row,
                ),
        );
      },
    );

    final String hint = widget.emptySelectionHint ?? '';
    // The hint is the footer's status, read when the last pick goes; Cancel waits out a commit
    // (multi-select-sheet.md, Anatomy: Footer; Accessibility).
    final Widget footer = calm(
      AuraSheetActions(
        status: hint.trim().isNotEmpty && _draft.isEmpty ? hint : null,
        primary: AuraSheetAction(
          label: widget.commitLabelBuilder(_draft.length),
          loading: _committing,
          onPressed: _commit,
        ),
        secondary: AuraSheetAction(label: widget.cancelLabel, onPressed: live ? _close : null),
      ),
    );

    // As tall as the list needs up to full, and kept there while a search or filter shortens it,
    // so the search field stays put (multi-select-sheet.md, Sizes / Dimensions: Presentation).
    final Widget sheet = AuraSheet(
      fitContent: true,
      keepFitHeight: true,
      head: head,
      belowHead: belowHead,
      bodySliver: body,
      footer: footer,
    );
    // Back, Esc, the barrier and the pull all ask the route to pop; while committing, none may.
    return _route == null ? sheet : PopScope<Object?>(canPop: live, child: sheet);
  }

  /// The line between the applied rows and the rest, `s2` above and below
  /// (multi-select-sheet.md, Sizes / Dimensions: Applied divider).
  Widget _appliedDivider() {
    final aura = context.aura;
    final spacing = aura.spacing;
    return Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.padScreen, vertical: spacing.s2),
      child: AuraPart(
        id: 'applied-divider',
        child: SizedBox(
          height: _appliedLineWidth,
          child: ColoredBox(color: aura.colors.hairlines.lineStrong),
        ),
      ),
    );
  }

  /// The search field over the filter chips, `s3` apart (multi-select-sheet.md, Sizes / Dimensions).
  Widget _discoveryControls(AuraSpacing spacing, bool live) {
    final List<AuraMultiSelectFilter<T>> filters = widget.filters;
    final Widget? search = !_hasSearch
        ? null
        : AuraPart(
            id: 'search-field',
            child: AuraSearchField(
              controller: _query,
              semanticLabel: widget.searchSemanticLabel!,
              placeholder: widget.searchPlaceholder!,
              clearSemanticLabel: widget.clearSearchSemanticLabel!,
              onChanged: (String _) => _change(() {}),
            ),
          );
    final Widget? chips = filters.isEmpty
        ? null
        : AuraPart.around(
            id: 'filter-chips',
            // The chips' tap areas touch from row to row, which leaves the pills `s3` apart.
            child: Wrap(
              spacing: spacing.s2,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: <Widget>[
                for (int i = 0; i < filters.length; i++)
                  AuraPart(
                    id: 'filter-chip',
                    child: MultiSelectFilterChip(
                      label: filters[i].label,
                      active: i == _filter,
                      interactive: live,
                      onTap: () => _change(() => _filter = i),
                      chip: AuraChip(label: filters[i].label, active: i == _filter),
                    ),
                  ),
              ],
            ),
          );
    // Inert while committing: no touch, no focus.
    return IgnorePointer(
      ignoring: !live,
      child: ExcludeFocus(
        excluding: !live,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            ?search,
            if (search != null && chips != null) SizedBox(height: spacing.s3),
            ?chips,
          ],
        ),
      ),
    );
  }
}

/// Opens an [AuraMultiSelectSheet] and completes with the picked values in source order, or null
/// when it is dismissed (multi-select-sheet.md, API).
///
/// It opens as tall as its list needs, up to the sheet's full height, over a barrier named
/// [barrierLabel], and keeps that height while a search or filter shortens the list.
/// [useRootNavigator] null takes the `AuraOverlayScope` above, and with none opens on the root
/// navigator.
Future<List<T>?> showAuraMultiSelect<T>(
  BuildContext context, {
  required String barrierLabel,
  bool? useRootNavigator,
  String? kicker,
  required String title,
  String? subtitle,
  required String closeSemanticLabel,
  required List<AuraMultiSelectOption<T>> options,
  required List<T> initialValues,
  required String Function(int count) selectedCountLabelBuilder,
  required String Function(int count) commitLabelBuilder,
  required String cancelLabel,
  String? emptySelectionHint,
  required String selectAllLabel,
  String Function(int count)? selectAllResultsLabelBuilder,
  required String clearLabel,
  required String selectedSemanticLabel,
  required String notSelectedSemanticLabel,
  required String emptyResultsLabel,
  Future<AuraMultiSelectCommitResult> Function(List<T> selection)? onCommit,
  ValueChanged<bool>? onCommittingChanged,
  String? searchPlaceholder,
  String? searchSemanticLabel,
  String? clearSearchSemanticLabel,
  List<AuraMultiSelectFilter<T>> filters = const <Never>[],
  int searchThreshold = 10,
}) => showAuraSheet<List<T>>(
  context,
  barrierLabel: barrierLabel,
  useRootNavigator: useRootNavigator,
  builder: (BuildContext context) => AuraMultiSelectSheet<T>(
    kicker: kicker,
    title: title,
    subtitle: subtitle,
    closeSemanticLabel: closeSemanticLabel,
    options: options,
    initialValues: initialValues,
    selectedCountLabelBuilder: selectedCountLabelBuilder,
    commitLabelBuilder: commitLabelBuilder,
    cancelLabel: cancelLabel,
    emptySelectionHint: emptySelectionHint,
    selectAllLabel: selectAllLabel,
    selectAllResultsLabelBuilder: selectAllResultsLabelBuilder,
    clearLabel: clearLabel,
    selectedSemanticLabel: selectedSemanticLabel,
    notSelectedSemanticLabel: notSelectedSemanticLabel,
    emptyResultsLabel: emptyResultsLabel,
    onCommit: onCommit,
    onCommittingChanged: onCommittingChanged,
    searchPlaceholder: searchPlaceholder,
    searchSemanticLabel: searchSemanticLabel,
    clearSearchSemanticLabel: clearSearchSemanticLabel,
    filters: filters,
    searchThreshold: searchThreshold,
  ),
);
