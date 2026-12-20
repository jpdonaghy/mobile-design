part of 'playground.dart';

// Filters are per view. Selection is shared by actions on the same table.
// All transient state, including in-flight operations, ends with Preview.
class _Query {
  final text = TextEditingController();
  String filter = '';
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
  void cancelAction() {
    pending?.cancel();
    busy = failed = null;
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
bool _included(_Data n, _Data row) => n['where'] == '' || _matches(_cell(row, n['where']), n['matches']);

extension _Collections on _CanvasState {
  Widget _rollup(BuildContext context, _Data n) {
    final rows = _rows(n['source']).where((r) => _included(n, r));
    final factor = _rows(n['factorTable']).length;
    final sum = rows.fold<num>(
      0,
      (v, row) =>
          v +
          (n['amountField'] == '' ? 1 : (_number(row, n['amountField']) ?? 0)) +
          factor * (_number(row, n['unitCost']) ?? 0),
    );
    final display = n['display'] == 'usd'
        ? _money(sum)
        : (sum == sum.roundToDouble() ? sum.toStringAsFixed(0) : sum.toStringAsFixed(2));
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

  Widget _filters(BuildContext context, _Data n, _Query q, List<_Data> rows, _Data collection) {
    final s = context.aura.spacing;
    final facet = n['facet'];
    final values = {
      for (final r in rows)
        if (_cell(r, facet).isNotEmpty) _cell(r, facet),
      if (q.filter.isNotEmpty) q.filter,
    };
    void refresh(VoidCallback change) => _update(() {
      change();
      _records.failed = null;
      _records.selected.remove(collection['source']);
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
        if (n['sortable'] == true || facet != '')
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
              if (facet != '')
                for (final value in ['', ...values])
                  AuraChip(
                    label: value.isEmpty ? n['allLabel'] : value,
                    active: q.filter == value,
                    onTap: () => refresh(() => q.filter = value),
                  ),
            ],
          ),
      ],
    );
  }

  List<_Data> _project(_Data n, _Data? filters, _Query q, List<_Data> input) {
    final text = filters?['searchable'] == true ? q.text.text.trim().toLowerCase() : '';
    final search = filters?['searchField'];
    final facet = filters?['facet'];
    final by = n['sortBy'];
    final group = n['groupBy'];
    final table = (_doc['tables'] as List).cast<_Data>().where((t) => t['id'] == n['source']).firstOrNull;
    final fields = (table?['fields'] as List?)?.cast<_Data>() ?? [];
    final numeric = fields.any((f) => f['id'] == by && f['type'] == 'number');
    final result = input.where((r) {
      if (q.filter.isNotEmpty && _cell(r, facet) != q.filter) return false;
      if (text.isEmpty) return true;
      return fields.any(
        (f) => (search == '' || search == f['id']) && _cell(r, f['id']).toLowerCase().contains(text),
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
    final base = _rows(source)
        .where(
          (r) =>
              _included(n, r) &&
              (n['relation'] == '' ||
                  (_cell(parent, n['parentKey']).isNotEmpty &&
                      _cell(parent, n['parentKey']) == _cell(r, n['relation']))),
        )
        .toList();
    if (scenario != 'empty' &&
        n['singleMatch'] == true &&
        n['relation'] != '' &&
        _cell(parent, n['parentKey']).isNotEmpty &&
        base.length != 1) {
      return AuraInlineAlert(
        message: base.isEmpty ? 'The linked record is missing.' : 'More than one record matches this link.',
        tone: AuraBannerTone.warning,
      );
    }
    final rows = scenario == 'empty' ? <_Data>[] : _project(n, filters, q, base);
    final checked = _records.selected.putIfAbsent(source, () => <int>{});
    final multiple = n['interaction'] == 'multiple';
    final open = n['interaction'] == 'open' && n['target'] != '';
    final compare = n['presentation'] == 'compare';
    final template = {...n, 'children': body};
    final activeDetail =
        n['beside'] == true && open && MediaQuery.sizeOf(context).width >= 700 && _baseId == n['target']
        ? (_picks[_baseId]?['index'])
        : null;
    Widget row(_Data record) {
      final index = record['index'] as int;
      final selected = checked.contains(index);
      final current = {...record, 'firstVisible': record == rows.first};
      final content = _arrange(context, template, current, contained: true);
      if (!multiple && !open) return content;
      final name = _optional(_cell(record, n['nameColumn'])) ?? 'Row ${index + 1}';
      return Semantics(
        checked: multiple ? selected : null,
        selected: activeDetail == null ? null : activeDetail == index,
        child: AuraPressable(
          semanticLabel: name,
          onTap: !_preview || _records.busy != null
              ? null
              : () {
                  if (multiple) {
                    _update(() {
                      _records.failed = null;
                      if (!checked.remove(index)) checked.add(index);
                    });
                  } else {
                    _go(
                      n['target'],
                      row: record,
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
              if (open)
                AuraIcon(
                  name: activeDetail == index ? AuraIconName.checkCircle : AuraIconName.chevron,
                  color: activeDetail == index ? a.colors.ink.primary : a.colors.ink.tertiary,
                ),
            ],
          ),
        ),
      );
    }

    final gap = _gap(s, n['gap']);
    final children = <Widget>[
      if (filters != null)
        _handle(
          filters,
          AbsorbPointer(absorbing: _records.busy != null, child: _filters(context, filters, q, base, n)),
        ),
      if (rows.isEmpty)
        Padding(
          padding: EdgeInsets.symmetric(vertical: s.grouped),
          child: Text(
            q.filter.isNotEmpty || q.text.text.trim().isNotEmpty
                ? 'No matches. Change the search or filter.'
                : n['empty'],
            style: a.typography.body(color: a.colors.ink.secondary),
          ),
        ),
    ];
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
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      spacing: gap,
      children: children,
    );
  }
}
