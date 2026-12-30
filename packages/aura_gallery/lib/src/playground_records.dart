part of 'playground.dart';

// Filters are per view. Selection is shared by actions on the same table.
// All transient state, including in-flight operations, ends with Preview.
typedef _Scope = ({List<String> groups, String group, List<String> options, String option});

class _Query {
  final text = TextEditingController();
  String filter = '';
  String refinement = '';
  DateTime? day;
  bool reverse = false;
  bool recovered = false;
  Timer? loading;
}

class _RecordState {
  final queries = <String, _Query>{};
  final selected = <String, Set<int>>{};
  final retried = <String>{};
  String? busy, failed;
  Timer? pending;
  AuraToastHandle? toast;
  int session = 0;
  void cancelAction({bool keepFailure = false}) {
    pending?.cancel();
    busy = null;
    if (!keepFailure) failed = null;
  }

  void reset() {
    session++;
    for (final query in queries.values) {
      query.loading?.cancel();
      query.text.dispose();
    }
    queries.clear();
    selected.clear();
    retried.clear();
    cancelAction();
    toast?.dismiss();
    toast = null;
  }
}

String _money(num amount) => '\$${amount.toStringAsFixed(2)}';
bool _matches(String value, String choices) => choices.split('|').any((s) => s.trim() == value);
bool _included(_Data n, _Data row) => includedRecord(n, row);

extension _Collections on _CanvasState {
  // Point to the open detail pane. A checkmark can imply a completed task.
  Widget _disclosure(BuildContext context, bool active) {
    final colors = context.aura.colors;
    return AuraIcon(
      name: active ? AuraIconName.arrowRight : AuraIconName.chevron,
      color: active ? colors.wayfinding.active : colors.ink.tertiary,
    );
  }

  Widget _rollup(BuildContext context, _Data n, _Data? parent) {
    final rows = _model.scopedRows(_doc, n['source'], n['relation'], parent).where((r) => _included(n, r));
    final factor = _rows(n['factorTable']).length;
    final String display;
    if (n['display'] == 'usd' || _moneyColumns.contains((n['source'], n['amountField']))) {
      final total = dollarTotal(
        rows,
        n['amountField'],
        rate: n['unitCost'],
        factor: factor,
        allowEmpty: true,
      );
      display = total.isEmpty ? '—' : '\$$total';
    } else {
      final sum = rows.fold<num>(
        0,
        (v, row) =>
            v +
            (n['amountField'] == '' ? 1 : (_number(row, n['amountField']) ?? 0)) +
            factor * (_number(row, n['unitCost']) ?? 0),
      );
      display = sum == sum.roundToDouble() ? sum.toStringAsFixed(0) : sum.toStringAsFixed(2);
    }
    final value = _suffix(display, n['unit']);
    if (n['style'] == 'line') {
      return AuraDefinitionRow(term: n['label'], value: value, last: true, contained: true);
    }
    final a = context.aura;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      spacing: a.spacing.s1,
      children: [
        Text(n['label'], style: a.typography.label(color: a.colors.ink.secondary)),
        Text(value, style: a.typography.tabular(a.typography.title).copyWith(color: a.colors.ink.primary)),
      ],
    );
  }

  // Named choices retain the designer's order, including empty groups.
  Iterable<String> _namedStates(_Data list, dynamic field) =>
      _states[(list['source'], field)] ?? const <String>{};

  // A segmented facet describes the scopes a search can use, including
  // scopes that currently have zero results.
  _Scope _scope(_Data? controls, _Query q, _Data list) {
    if (controls?['segmented'] != true || _optional(controls?['facet']) == null) {
      return (groups: const <String>[], group: q.filter, options: const <String>[], option: '');
    }
    final rows = _rows(list['source']);
    final field = controls!['facet'];
    final groups = {
      ..._namedStates(list, field),
      for (final r in rows)
        if (_cell(r, field).isNotEmpty) _cell(r, field),
    }.toList();
    final first = _optional(controls['firstGroup']);
    if (first != null && groups.remove(first)) groups.insert(0, first);
    final group = groups.contains(q.filter) ? q.filter : groups.firstOrNull ?? '';
    final more = controls['refineBy'];
    final options = {
      for (final r in rows)
        if (_cell(r, field) == group && _cell(r, more).isNotEmpty) _cell(r, more),
    }.toList();
    return (
      groups: groups,
      group: group,
      options: options,
      option: options.contains(q.refinement) ? q.refinement : options.firstOrNull ?? '',
    );
  }

  Widget _filters(BuildContext context, _Data n, _Query q, List<_Data> rows, _Data collection, _Scope scope) {
    final s = context.aura.spacing;
    final facet = n['facet'];
    final segmented = n['segmented'] == true && facet != '';
    final id = n['id'];
    final values = {
      ..._namedStates(collection, facet),
      for (final r in rows)
        if (_cell(r, facet).isNotEmpty) _cell(r, facet),
      if (q.filter.isNotEmpty) q.filter,
    };
    void refresh(VoidCallback change) => _update(() {
      change();
      q.day = null;
      _records.failed = null;
      // Only the side-by-side detail depends on this list's visibility.
      // A selection that survives filtering should remain open.
      final list = _picks[_baseId]?['@list'];
      if (_preview &&
          collection['beside'] == true &&
          _baseId == collection['target'] &&
          (list == null || list == collection['id'])) {
        final visible = _project(collection, n, q, rows, _scope(n, q, collection));
        if (!visible.any((r) => r['index'] == _picks[_baseId]?['index'])) _popPage();
      }
      // Preserve a selection that is reviewed across searches on a later screen.
      if (!_walk(_layers).any((n) => n['interaction'] == 'selected' && n['source'] == collection['source'])) {
        _records.selected.remove(collection['source']);
      }
    });
    void choose(String value) => refresh(() {
      q.filter = value;
      q.refinement = '';
    });
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: s.related,
      children: [
        if (n['searchable'] == true)
          AuraSearchField(
            controller: q.text,
            semanticLabel: n['label'],
            placeholder: n['label'],
            clearSemanticLabel: 'Clear search',
            onChanged: (_) => refresh(() {}),
          ),
        if (segmented && scope.groups.length >= 2 && scope.groups.length <= 3)
          AuraSegmentedControl(
            semanticLabel: n['label'],
            segments: [
              for (final group in scope.groups) AuraSegmentedControlSegment(id: group, label: group),
            ],
            value: scope.group,
            onChange: choose,
          ),
        if (segmented && scope.options.isNotEmpty)
          AuraField(
            label: n['refineLabel'],
            collapseEmptyFoot: true,
            child: AuraSelectField<String>(
              placeholder: n['refineLabel'],
              expanded: _values['choosing'] == id,
              loadingLabel: 'Loading',
              selectedOption: AuraSelectOption(value: scope.option, label: scope.option),
              onPressed: () async {
                if (!_preview || _values['choosing'] != null) return;
                _update(() => _values['choosing'] = id);
                final value = await showAuraSelect<String>(
                  context,
                  title: n['refineLabel'],
                  barrierLabel: 'Close list',
                  closeSemanticLabel: 'Close',
                  options: [
                    for (final option in scope.options) AuraSelectOption(value: option, label: option),
                  ],
                  commitMode: AuraSelectCommitMode.immediate,
                  initialValue: scope.option,
                );
                if (!mounted || !_preview || _values['choosing'] != id) return;
                _update(() => _values.remove('choosing'));
                if (value != null) refresh(() => q.refinement = value);
              },
            ),
          ),
        if (n['sortable'] == true || (facet != '' && (!segmented || scope.groups.length > 3)))
          Wrap(
            spacing: s.s2,
            runSpacing: s.s1,
            children: [
              if (n['sortable'] == true)
                AuraChip(
                  label: q.reverse != (collection['descending'] == true) ? 'Descending' : 'Ascending',
                  active: q.reverse,
                  onTap: () => refresh(() => q.reverse = !q.reverse),
                ),
              if (facet != '' && (!segmented || scope.groups.length > 3))
                for (final value in segmented ? scope.groups : ['', ...values])
                  AuraChip(
                    label: value.isEmpty ? n['allLabel'] : value,
                    active: scope.group == value,
                    onTap: () => choose(value),
                  ),
            ],
          ),
      ],
    );
  }

  List<_Data> _project(_Data n, _Data? filters, _Query q, List<_Data> input, _Scope scope) {
    final text = filters?['searchable'] == true ? q.text.text.trim().toLowerCase() : '';
    final search = filters?['searchField'];
    final facet = filters?['facet'];
    final by = n['sortBy'];
    final group = n['groupBy'];
    final table = (_doc['tables'] as List).cast<_Data>().where((t) => t['id'] == n['source']).firstOrNull;
    final fields = (table?['fields'] as List?)?.cast<_Data>() ?? [];
    final numeric = fields.any((f) => f['id'] == by && f['type'] == 'number');
    final result = input.where((r) {
      if (scope.group.isNotEmpty && _cell(r, facet) != scope.group) return false;
      if (scope.option.isNotEmpty && _cell(r, filters?['refineBy']) != scope.option) return false;
      if (text.isEmpty) return true;
      return fields.any(
        (f) =>
            (search == '' || search == f['id']) &&
            (_readout(r, f['id']).toLowerCase().contains(text) ||
                (f['type'] == 'date' && _cell(r, f['id']).contains(text))),
      );
    }).toList();
    if (group != '' || by != '' || q.reverse) {
      // Keep groups in authored order (e.g. Monday through Sunday), even
      // when a search hides the first record of a group. Sort within groups.
      final groups = <String, int>{};
      for (final row in input) {
        groups.putIfAbsent(_cell(row, group), () => groups.length);
      }
      result.sort((a, b) {
        final category = groups[_cell(a, group)]!.compareTo(groups[_cell(b, group)]!);
        if (category != 0) return category;
        var cmp = numeric
            ? (_number(a, by) ?? 0).compareTo(_number(b, by) ?? 0)
            : _cell(a, by).toLowerCase().compareTo(_cell(b, by).toLowerCase());
        if (cmp == 0) cmp = (a['index'] as int).compareTo(b['index']);
        return q.reverse != (n['descending'] == true) ? -cmp : cmp;
      });
    }
    return result;
  }

  _Data? _choiceList(_Data? page) {
    if (page == null) return null;
    return _children(page)
        .where((n) => n['type'] == 'collection' && n['interaction'] == 'multiple')
        .singleOrNull;
  }

  List<String> _names(_Data list, Iterable<int> indices) {
    final rows = {for (final r in _rows(list['source'])) r['index']: r};
    return [for (final index in indices) _readout(rows[index], list['nameColumn'] ?? '')];
  }

  String _shortNames(List<String> names) {
    if (names.length == 1) return names.first;
    final first = names.map((v) => v.split(' ').first).toList();
    if (first.length == 2) return first.join(' and ');
    return '${first[0]}, ${first[1]} and ${first.length - 2} more';
  }

  String _buttonTitle(_Data item, String title) {
    if (item['whenChosen'] != 'some') return title;
    final list = _choiceList(_node(_baseId));
    if (list == null) return title;
    final indices = _records.selected[list['source']] ?? const <int>{};
    final names = _names(list, indices);
    final label = names.length > 1 ? _optional(item['manyLabel']) ?? title : title;
    return label
        .replaceAll('{first}', names.firstOrNull?.split(' ').first ?? '…')
        .replaceAll('{count}', names.length.toString());
  }

  bool _showButton(_Data page, _Data n, _Data? parent) {
    if (!_preview || n['type'] != 'button' || !['some', 'empty'].contains(n['whenChosen'])) return true;
    final list = _choiceList(page);
    if (list == null) return false;
    final any = _records.selected[list['source']]?.isNotEmpty == true;
    if (n['whenChosen'] == 'some') return any;
    if (any || _cell(parent, list['failure']).isNotEmpty) return false;
    final q = _records.queries.putIfAbsent(list['id'], _Query.new);
    final filters = _children(list).where((c) => c['type'] == 'filters').firstOrNull;
    return q.text.text.trim().isEmpty &&
        (list['scenario'] == 'empty' ||
            _project(
              list,
              filters,
              q,
              _matchingRows(list, parent).toList(),
              _scope(filters, q, list),
            ).isEmpty);
  }

  // A review reached from a multi-select list requires a real selection.
  bool _needsSelection(_Data item) {
    if (!_preview) return false;
    final selected = item['selection'];
    if (selected != null) return _records.selected[selected]?.isNotEmpty != true;
    if (item['target'] == '' || item['navigation'] == 'back') return false;
    final next = _node(item['target']);
    if (next == null) return false;
    return _children(next)
        .any((n) => n['interaction'] == 'selected' && _records.selected[n['source']]?.isNotEmpty != true);
  }

  Iterable<_Data> _matchingRows(_Data n, _Data? parent) => _rows(n['source']).where(
    (r) =>
        _included(n, r) &&
        (n['relation'] == '' ||
            (_cell(parent, n['parentKey']).isNotEmpty &&
                _cell(parent, n['parentKey']) == _cell(r, n['relation']))),
  );

  // Project exactly the same rows for the list and the adjacent pane.
  // Recompute against live records after writes, including calendar moves.
  DateTime? _calendarDay(_Data row, dynamic field) {
    final d = DateTime.tryParse(_cell(row, field));
    return d == null ? null : DateTime.utc(d.year, d.month, d.day);
  }

  Set<DateTime> _filterDay(List<_Data> rows, _Query q, dynamic field) {
    if (_optional(field) == null) return {};
    final days = rows.map((r) => _calendarDay(r, field)).whereType<DateTime>().toSet();
    if (q.day != null && days.contains(q.day)) rows.removeWhere((r) => _calendarDay(r, field) != q.day);
    return days;
  }

  bool _offersRow(_Data list, _Data board, [_Data? pick]) {
    final query = _records.queries.putIfAbsent(list['id'], _Query.new);
    if (!query.recovered && ['empty', 'loading', 'failed', 'offline'].contains(list['scenario'])) {
      return false;
    }
    final filters = _children(list).where((n) => n['type'] == 'filters').firstOrNull;
    final parent = _record(board);
    final rows = _matchingRows(list, parent).toList();
    if (_expectsOne(list, parent) && rows.length != 1) return false;
    final visible = _project(list, filters, query, rows, _scope(filters, query, list));
    _filterDay(visible, query, filters?['calendarDate']);
    if (pick == null) return visible.isNotEmpty;
    return visible.any((r) => r['index'] == pick['index']);
  }

  // Remove optional content before its parent lays out the gaps. A blank
  // list with a filter, a diagnostic, or a recovery action still has UI.
  bool _hasContent(_Data n, _Data? parent, {List<_Data>? siblings}) {
    // A shared empty state belongs to the whole set of lists. A visible
    // loading, recovery or empty view already accounts for that space.
    if (n['type'] == 'layout' &&
        n['whenListsEmpty'] == true &&
        (_preview || !_walk([n]).any((part) => part['id'] == _selected)) &&
        siblings != null &&
        siblings.any((c) => c['type'] == 'collection' && _forms.visible(c) && _hasContent(c, parent))) {
      return false;
    }
    if (_optional(n['showWith']) != null && _readout(parent, n['showWith']).isEmpty) {
      // Keep empty conditional layers in the tree. Selecting any part of
      // the branch reveals it for editing without changing its sample row.
      return !_preview && (parent == null || _walk([n]).any((node) => node['id'] == _selected));
    }
    // A blank Text still measures a line. Preserve real fallbacks and let
    // authors select a missing field in Layers to configure it.
    if (n['type'] == 'text' &&
        n['format'] == 'plain' &&
        parent != null &&
        _optional(n['column']) != null &&
        _optional(n['fallback']) == null &&
        _readout(parent, n['column']).isEmpty) {
      return !_preview && _selected == n['id'];
    }
    // An optional group can be the only child of another group. Keep
    // the drop target for a new layout and evaluate repeats in their own row.
    if (n['type'] == 'layout' || n['type'] == 'card') {
      if (_children(n).isEmpty) return true;
      if (_optional(n['repeat']) == null) return _visibleParts(n, parent).isNotEmpty;
      final rows = _rows(n['repeat'], n['scope']);
      if (rows.isEmpty) return !_preview;
      return rows.any((row) => _visibleParts(n, row).isNotEmpty);
    }
    if (n['type'] != 'collection') {
      if (n['type'] == 'quick-links' && (_preview || _doc['sampled'] == true)) return _links(n).isNotEmpty;
      if (!_preview) return true;
      if (n['type'] == 'alert' && _optional(n['multipleFrom']) != null) {
        return (_records.selected[n['multipleFrom']]?.length ?? 0) >= 2;
      }
      return true;
    }
    // Both canvases omit empty collections before spacing the siblings.
    // Design shows matching sample rows without requiring a live selection.
    final selectedOnly = _preview && n['interaction'] == 'selected';
    if (selectedOnly) {
      final count = _records.selected[n['source']]?.length ?? 0;
      if (n['choiceCount'] == 'one' && count != 1 || n['choiceCount'] == 'many' && count < 2) return false;
    }
    if (n['empty'] != '' || _children(n).any((c) => c['type'] == 'filters')) return true;
    final scenario = _records.queries[n['id']]?.recovered == true ? 'ready' : n['scenario'];
    if (scenario != 'ready') return scenario != 'empty';
    if (_expectsOne(n, parent)) return true;
    final rows = _matchingRows(n, parent);
    if (!selectedOnly) return rows.isNotEmpty;
    return rows.any((row) => _records.selected[n['source']]?.contains(row['index']) == true);
  }

  bool _expectsOne(_Data n, _Data? parent) =>
      n['singleMatch'] == true && n['relation'] != '' && _cell(parent, n['parentKey']).isNotEmpty;

  // Pressable merges its children's words. Keep dates, badges and other
  // details, and supply the row label only if its text isn't already read.
  // Repeated layouts bind their text to a different row.
  bool _showsRowName(_Data group, _Data record, String column) =>
      _optional(group['repeat']) == null &&
      _visibleParts(group, record).any(
        (part) => switch (part['type']) {
          'text' => part['format'] == 'plain' && part['column'] == column,
          'layout' || 'card' => _showsRowName(part, record, column),
          _ => false,
        },
      );

  Widget _collection(BuildContext context, _Data n, _Data? parent) {
    final a = context.aura;
    final s = a.spacing;
    final source = n['source'] as String;
    final q = _records.queries.putIfAbsent(n['id'], _Query.new);
    final scenario = q.recovered ? 'ready' : n['scenario'];
    if (scenario == 'loading') {
      if (_preview) {
        q.loading ??= Timer(const Duration(milliseconds: 950), () {
          if (mounted) _update(() => q.recovered = true);
        });
      }
      return AuraSpinner.status(label: 'Loading', delay: Duration.zero);
    }
    if (scenario == 'offline' || scenario == 'failed') {
      return Column(
        spacing: s.related,
        children: [
          AuraInlineAlert(
            message: scenario == 'offline'
                ? 'You’re offline. Reconnect to load records.'
                : 'Couldn’t load records. Try again.',
            tone: AuraBannerTone.warning,
          ),
          AuraButton(
            label: 'Retry',
            variant: AuraButtonVariant.ghost,
            onPressed: () => _update(() => q.recovered = true),
          ),
        ],
      );
    }
    final filters = _children(n).where((c) => c['type'] == 'filters').firstOrNull;
    final body = _children(n).where((c) => c != filters).toList();
    final base = _matchingRows(n, parent).toList();
    if (scenario != 'empty' && _expectsOne(n, parent) && base.length != 1) {
      return AuraInlineAlert(
        message: base.isEmpty ? 'The linked record is missing.' : 'More than one record matches this link.',
        tone: AuraBannerTone.warning,
      );
    }
    final scope = _scope(filters, q, n);
    var rows = scenario == 'empty' ? <_Data>[] : _project(n, filters, q, base, scope);
    final calendarField = filters?['calendarDate'];
    final days = _filterDay(rows, q, calendarField);
    final checked = _records.selected.putIfAbsent(source, () => <int>{});
    if (_preview && n['interaction'] == 'selected') {
      rows.removeWhere((row) => !checked.contains(row['index']));
      if (_optional(n['sortBy']) == null && _optional(n['groupBy']) == null) {
        final byIndex = {for (final row in rows) row['index']: row};
        rows = checked.map((i) => byIndex[i]).whereType<_Data>().toList();
      }
    }
    if (n['presentation'] == 'names') {
      final indices = rows.map((r) => r['index'] as int).toSet();
      final names = _names(n, _preview ? checked.where(indices.contains) : indices.take(2));
      if (names.isEmpty) return const SizedBox.shrink();
      return AuraDefinitionRow(
        term: n['label'],
        value: names.length <= 2 ? names.join(' and ') : '${names.first} and ${names.length - 1} others',
        last: true,
        contained: true,
      );
    }
    if (rows.isEmpty && filters == null && n['empty'] == '') return const SizedBox.shrink();
    final multiple = n['interaction'] == 'multiple';
    final limit = int.tryParse(_cell(parent, n['limitFrom']));
    final full = multiple && limit != null && limit > 0 && checked.length >= limit;
    final failure = _cell(parent, n['failure']);
    final searched = q.text.text.trim().isNotEmpty || (filters?['segmented'] != true && q.filter.isNotEmpty);
    final hidden = multiple && _optional(n['hiddenLabel']) != null
        ? checked.difference(rows.map((r) => r['index'] as int).toSet())
        : const <int>{};
    final other = scope.groups.isNotEmpty && scope.group != scope.groups.first;
    final detail = _cell(
      parent,
      other && _optional(n['otherDetail']) != null ? n['otherDetail'] : n['emptyDetail'],
    );
    final hint = limit == 1
        ? _optional(n['singleHint']) ?? _optional(n['instructions'])
        : _optional(n['instructions']);
    final open = n['interaction'] == 'open' && n['target'] != '';
    final compare = n['presentation'] == 'compare';
    final template = {...n, 'children': body};
    final card = open && body.length == 1 && body.first['type'] == 'card';
    final form = _node(_baseId)?['type'] == 'modal';
    final detailId = form ? _history.lastOrNull?.id : _baseId;
    final pick = form ? _history.lastOrNull?.pick : _picks[detailId];
    final activeDetail =
        n['beside'] == true &&
            open &&
            MediaQuery.sizeOf(context).width >= 700 &&
            detailId == n['target'] &&
            (pick?['@list'] == null || pick?['@list'] == n['id'])
        ? (pick?['index'])
        : null;
    Widget row(_Data record) {
      final index = record['index'] as int;
      final selected = checked.contains(index);
      final name = _optional(_readout(record, n['nameColumn'] ?? ''));
      final current = {
        ...record,
        'firstVisible': record == rows.first,
        'rowLabel': ?name,
        if (card) 'disclosureCard': body.first['id'],
        if (card) 'activeDetail': activeDetail == index,
      };
      final content = _arrange(context, template, current, contained: true);
      if (!multiple && !open) return content;
      final spoken = name == null
          ? 'Row ${index + 1}'
          : _showsRowName(template, current, n['nameColumn'])
          ? null
          : name;
      final disabled = full && !selected;
      final result = Semantics(
        checked: multiple ? selected : null,
        selected: activeDetail == null ? null : activeDetail == index,
        child: AuraPressable(
          semanticLabel: spoken,
          onTap: disabled || !_preview || _records.busy != null
              ? null
              : () {
                  if (multiple) {
                    _update(() {
                      _records.failed = null;
                      if (!checked.remove(index)) checked.add(index);
                    });
                  } else {
                    // A related list inside the detail can open another
                    // record on that same page. Keep the originating queue.
                    final queue = n['beside'] == true || _node(_baseId)?['type'] == 'board'
                        ? n['id']
                        : _baseId == n['target']
                        ? (_picks[_baseId]?['@list'])
                        : null;
                    _go(
                      n['target'],
                      row: {...record, '@list': ?queue},
                      source: source,
                      replaceDetail: n['beside'] == true && _baseId == n['target'],
                    );
                  }
                },
          borderRadius: BorderRadius.circular(a.radii.sm),
          child: Row(
            spacing: s.related,
            children: [
              if (multiple)
                AuraSelectionMark.box(
                  value: selected ? AuraSelectionMarkValue.on : AuraSelectionMarkValue.off,
                ),
              Expanded(child: content),
              if (open && !card) _disclosure(context, activeDetail == index),
            ],
          ),
        ),
      );
      return disabled ? Opacity(opacity: .45, child: result) : result;
    }

    final gap = _gap(s, n['gap']);
    final children = <Widget>[
      if (filters != null)
        _handle(
          filters,
          AbsorbPointer(
            absorbing: _records.busy != null,
            child: _filters(context, filters, q, base, n, scope),
          ),
        ),
      if (filters != null && days.isNotEmpty && failure.isEmpty) ...[
        if (_cell(parent, filters['calendarTitle']).isNotEmpty)
          Padding(
            padding: EdgeInsets.only(top: s.s2),
            child: Text(
              _cell(parent, filters['calendarTitle']),
              style: a.typography.label(color: a.colors.ink.primary),
            ),
          ),
        _weekStrip(
          context,
          {
            'label': filters['availableLabel'],
            'anchorDate': filters['calendarAnchor'],
            'markedDate': filters['calendarWork'],
            'markLabel': filters['markedLabel'],
            'highlight': 'remove',
            'changeLabel': filters['anchorLabel'],
            'optionsLabel': filters['availableLabel'],
          },
          parent,
          available: days,
          chosen: q.day,
          onDay: (day) => _update(() {
            q.day = q.day == day ? null : day;
            final pick = _picks[_baseId];
            if (q.day != null &&
                n['beside'] == true &&
                _baseId == n['target'] &&
                pick != null &&
                (pick['@list'] == null || pick['@list'] == n['id']) &&
                _calendarDay(pick, calendarField) != q.day) {
              _popPage();
            }
          }),
        ),
      ],
      if (failure.isNotEmpty)
        if (_optional(n['failureTitle']) != null)
          AuraBanner(title: n['failureTitle'], message: failure, tone: AuraBannerTone.danger)
        else
          AuraInlineAlert(message: failure, tone: AuraBannerTone.danger)
      else if (rows.isEmpty && !searched && detail.isNotEmpty)
        Padding(
          padding: EdgeInsets.only(top: s.grouped, bottom: s.s4),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            spacing: s.s2,
            children: [
              if (_optional(n['empty']) != null)
                Semantics(
                  header: true,
                  child: Text(n['empty'], style: a.typography.headlineSmall(color: a.colors.ink.primary)),
                ),
              Text(detail, style: a.typography.body(color: a.colors.ink.secondary)),
            ],
          ),
        )
      else if (rows.isEmpty)
        Padding(
          padding: EdgeInsets.symmetric(vertical: s.grouped),
          child: Text(
            searched ? _optional(n['noMatch']) ?? 'No matches. Change the search or filter.' : n['empty'],
            textAlign: TextAlign.center,
            style: a.typography.body(color: a.colors.ink.secondary),
          ),
        )
      else if (hint != null)
        Text(hint, style: a.typography.bodySmall(color: a.colors.ink.secondary)),
      if (hidden.isNotEmpty)
        AuraInlineAlert(message: '${n['hiddenLabel']}: ${_shortNames(_names(n, hidden))}.'),
      if (rows.isNotEmpty && failure.isEmpty && _optional(n['listHeading']) != null)
        Semantics(
          header: true,
          child: Padding(
            padding: EdgeInsets.symmetric(vertical: s.s3),
            child: Text(n['listHeading'], style: a.typography.heading3(color: a.colors.ink.secondary)),
          ),
        ),
      if (rows.isNotEmpty && failure.isEmpty && _optional(n['countLabel']) != null)
        Padding(
          padding: EdgeInsets.only(top: s.related, bottom: s.s2),
          child: Text(
            '${rows.length} ${n['countLabel']}',
            style: a.typography.label(color: a.colors.ink.primary),
          ),
        ),
    ];
    if (failure.isNotEmpty) rows.clear();
    if (compare && rows.isNotEmpty) {
      children.add(
        LayoutBuilder(
          builder: (context, box) {
            // Keep whole alternatives and their actions together at larger
            // text sizes. A partially visible comparison hides the next CTA.
            final minWidth = MediaQuery.textScalerOf(context).scale(s.s7 * 5 - s.s2);
            final columns = ((box.maxWidth + gap) / (minWidth + gap)).floor().clamp(1, rows.length);
            final width = (box.maxWidth - gap * (columns - 1)) / columns;
            return Wrap(
              spacing: gap,
              runSpacing: s.grouped,
              children: [for (final r in rows) SizedBox(width: width, child: row(r))],
            );
          },
        ),
      );
    } else {
      String? group;
      for (final record in rows) {
        final key = _cell(record, n['groupBy']);
        if (n['groupBy'] != '' && key != group) {
          children.add(
            Padding(
              padding: EdgeInsets.only(top: s.related, bottom: s.bonded),
              child: Semantics(
                header: true,
                child: Text(
                  key.isEmpty ? 'Other' : key,
                  style: a.typography.label(color: a.colors.ink.secondary),
                ),
              ),
            ),
          );
          group = key;
        } else if (record != rows.first) {
          children.add(const AuraDivider(y: 0));
        }
        children.add(KeyedSubtree(key: ValueKey(record['index']), child: row(record)));
      }
    }
    if (full && _optional(n['limitLabel']) != null) {
      children.add(AuraInlineAlert(message: '${n['limitLabel']}: $limit.'));
    }
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: gap,
      children: children,
    );
  }
}
