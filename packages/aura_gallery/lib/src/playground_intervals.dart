part of 'playground.dart';

typedef _Window = ({DateTime from, DateTime to});
String? _optional(String? text) => text == null || text.trim().isEmpty ? null : text;
num? _number(_Data? row, dynamic field) {
  final n = num.tryParse(_cell(row, field));
  return n != null && (n * 60).isFinite ? n : null;
}

String _duration(num value) {
  final minutes = (value.abs() * 60).round();
  return "${value < 0 ? '-' : ''}${minutes ~/ 60}:${(minutes % 60).toString().padLeft(2, '0')}";
}

String _clock(num value) {
  final minutes = (value * 60).round() % 1440;
  return Persona.time(DateTime(2000, 1, 1, minutes ~/ 60, minutes % 60));
}

String _interval(num start, num end) => '${_clock(start)} – ${_clock(end)}';
String _rangeLabel(_Window dates) => Persona.range([dates.from, dates.to]);
_Window? _window(_Data? config, _Data? row) {
  final from = DateTime.tryParse(_cell(row, config?['dateFrom']));
  final to = DateTime.tryParse(_cell(row, config?['dateTo']));
  if (from == null || to == null || to.isBefore(from)) return null;
  return (from: from, to: to);
}

bool _inside(DateTime day, _Window dates) => !day.isBefore(dates.from) && !day.isAfter(dates.to);

extension _Intervals on _CanvasState {
  _Data? _node(dynamic id) =>
      id == null || id == '' ? null : _walk(_layers).where((n) => n['id'] == id).firstOrNull;
  // Dates are local calendar days. UTC arithmetic keeps the seven columns
  // aligned even when a daylight saving change falls inside this week.
  Widget _weekStrip(
    BuildContext context,
    _Data item,
    _Data? record, {
    Set<DateTime>? available,
    DateTime? chosen,
    ValueChanged<DateTime>? onDay,
  }) {
    final a = context.aura;
    final s = a.spacing;
    final ink = a.colors.ink, info = a.colors.info;
    DateTime? date(_Data? row, String key) {
      final d = DateTime.tryParse(_cell(row, item[key]));
      return d == null ? null : DateTime.utc(d.year, d.month, d.day);
    }

    final day = date(record, 'anchorDate');
    if (day == null) return _preview ? const SizedBox.shrink() : _hint(context, 'Choose a date for the week');
    final start = day.subtract(Duration(days: day.weekday % 7));
    final marked = {
      if (item['markedDate'] != '')
        for (final row in _rows(record?['tableId'])) date(row, 'markedDate'),
    };
    final table = item['optionTable'];
    final picked = _records.selected[table] ?? const <int>{};
    final dates = <_Data>[
      if (_optional(table) != null)
        for (final row in _rows(table))
          if (picked.contains(row['index']) || (!_preview && row['index'] == 0)) row,
    ];
    final options = dates.map((row) => date(row, 'optionDate')).whereType<DateTime>().toList();
    final other = options.length == 1 ? options.first : date(record, 'otherDate');
    final dots = available ?? (options.length > 1 ? options.toSet() : <DateTime>{});
    final starts = {
      start,
      if (available != null) start.add(const Duration(days: 7)),
      for (final d in [?other, ...options]) d.subtract(Duration(days: d.weekday % 7)),
    }.toList()..sort();
    final add = item['highlight'] == 'add';
    final remove = item['highlight'] == 'remove';
    Widget tick({bool hollow = false}) => Container(
      width: 14,
      height: 3,
      decoration: BoxDecoration(
        color: hollow ? null : ink.primary,
        border: hollow ? Border.all(color: ink.secondary) : null,
        borderRadius: BorderRadius.circular(2),
      ),
    );
    Widget dot() => Container(
      width: 6,
      height: 6,
      decoration: BoxDecoration(color: ink.primary, shape: BoxShape.circle),
    );
    Widget change(bool remove) => Container(
      width: 14,
      height: 14,
      alignment: Alignment.center,
      decoration: BoxDecoration(color: remove ? ink.secondary : info.color, shape: BoxShape.circle),
      child: AuraIcon(name: remove ? AuraIconName.minus : AuraIconName.plus, size: 10, color: info.soft),
    );
    Widget cell(DateTime week, int i) {
      final d = week.add(Duration(days: i));
      final gain = add && d == day || remove && d == other;
      final lost = remove && d == day || add && d == other;
      final has = marked.contains(d);
      final dotted = dots.contains(d);
      final active = dotted && onDay != null;
      final selected = active && chosen == d;
      final content = Semantics(
        selected: active ? selected : null,
        label: [
          Persona.title(d),
          if (has) item['markLabel'],
          if (gain || lost) d == day ? item['changeLabel'] : item['otherLabel'],
          if (dotted) item['optionsLabel'],
        ].join(', '),
        excludeSemantics: true,
        child: Column(
          spacing: s.s2,
          children: [
            if (week == starts.first) Text('SMTWTFS'[i], style: a.typography.weekday(color: ink.secondary)),
            SizedBox.square(
              dimension: a.affordance.standardTapTarget - s.s2 - s.s1 / 2,
              child: Stack(
                clipBehavior: Clip.none,
                alignment: Alignment.center,
                children: [
                  Positioned.fill(
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        // A date filter is a selection. A projected change
                        // remains a separate, outlined marker on a review.
                        color: selected
                            ? a.colors.selection.indicator
                            : gain
                            ? info.soft
                            : null,
                        border: gain && !selected ? Border.all(color: info.color, width: 1.5) : null,
                      ),
                    ),
                  ),
                  Text(
                    d.day.toString(),
                    style: a.typography.label(
                      color: selected
                          ? a.colors.selection.onIndicator
                          : gain
                          ? info.color
                          : lost
                          ? ink.secondary
                          : ink.primary,
                    ),
                  ),
                  if (dotted && !selected) Positioned(bottom: 1, child: dot()),
                  if ((has || gain || lost) && !dotted) Positioned(bottom: 5, child: tick(hollow: lost)),
                  if (gain || lost) Positioned(top: -2, right: -2, child: change(lost)),
                ],
              ),
            ),
          ],
        ),
      );
      return Expanded(
        child: active
            ? AuraPressable(
                semanticLabel: '${Persona.title(d)}, ${item['optionsLabel']}',
                onTap: () => onDay(d),
                borderRadius: BorderRadius.circular(a.radii.sm),
                child: content,
              )
            : content,
      );
    }

    Widget key(Widget mark, String label) => Row(
      mainAxisSize: MainAxisSize.min,
      spacing: s.s1,
      children: [
        mark,
        Text(label, style: a.typography.note(color: ink.secondary)),
      ],
    );
    return Semantics(
      label: item['label'],
      container: true,
      child: Column(
        spacing: s.s3,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final week in starts) Row(children: List.generate(7, (i) => cell(week, i))),
          Wrap(
            spacing: s.s4,
            runSpacing: s.s1,
            children: [
              if (item['markedDate'] != '') key(tick(), item['markLabel']),
              if (add && other != null) key(change(true), item['otherLabel']),
              if (add || remove) key(change(remove), item['changeLabel']),
              if (remove && other != null) key(change(false), item['otherLabel']),
              if (dots.isNotEmpty) key(dot(), item['optionsLabel']),
            ],
          ),
        ],
      ),
    );
  }

  _Data? _record(_Data? node) {
    if (node == null) return null;
    final pick = _picks[node['id']];
    if (pick != null) {
      // Sheets own a draft until Save. Rereading their table here would
      // discard a proposed correction before the user can commit it.
      if (node['type'] == 'sheet' &&
          (_doc['projection'] == null || _children(node).any((c) => c['behavior'] == 'save'))) {
        return pick;
      }
      if (pick['tableId'] != null) {
        final current = _rows(pick['tableId']).where((r) => r['index'] == pick['index']).firstOrNull;
        return current == null ? null : {...current, 'single': true};
      }
      return pick;
    }
    final rows = _rows(node['source']);
    final index = (_values[node['id']] as int?) ?? (int.tryParse(node['record'] ?? '') ?? 0) - 1;
    final row = rows.where((r) => r['index'] == index).firstOrNull;
    if (row == null) return null;
    return {...row, 'single': true, if (node['type'] == 'board') 'screenRecord': true};
  }

  _Window? _boundsFor(_Data node) {
    final parent = _node(node['rail']) ?? _layers.where((p) => _walk([p]).contains(node)).firstOrNull;
    final dates = _window(parent, _record(parent));
    if (dates == null || !['first', 'second'].contains(node['portion'])) return dates;
    final start = DateTime(
      dates.from.year,
      dates.from.month,
      dates.from.day + (node['portion'] == 'second' ? 7 : 0),
    );
    final end = DateTime(start.year, start.month, start.day + 6);
    return (from: start, to: end.isAfter(dates.to) ? dates.to : end);
  }

  String _amount(_Data item, _Window? dates) {
    if (item['sumSource'] == '') return item['amount'] ?? '';
    num total = 0;
    for (final row in _rows(item['sumSource'])) {
      if (dates != null) {
        final day = DateTime.tryParse(_cell(row, item['sumDate']));
        if (day == null || !_inside(day, dates)) continue;
      }
      final start = _number(row, item['sumStart']), end = _number(row, item['sumEnd']);
      if (start != null && end != null) total += end - start;
    }
    return _duration(total);
  }

  Widget _rail(BuildContext context, _Data item) {
    final rows = _rows(item['source']);
    final dates = [for (final row in rows) _window(item, row)];
    if (rows.isEmpty || dates.contains(null) || _record(item) == null) {
      return _hint(context, 'Choose valid dates and an initial row');
    }
    return AuraSequenceRail<int>(
      key: ValueKey((item['id'], MediaQuery.textScalerOf(context))),
      variant: item['pin'] == true ? AuraSequenceRailVariant.pinned : AuraSequenceRailVariant.inline,
      items: [
        for (final (i, row) in rows.indexed)
          AuraSequenceItem(
            id: i,
            kicker: _optional(_cell(row, item['caption'])),
            label: _rangeLabel(dates[i]!),
          ),
      ],
      selectedId: _record(item)!['index'],
      onSelected: item['locked'] == true ? (_) {} : (index) => _update(() => _values[item['id']] = index),
      semanticLabel: item['label'],
      actions: item['tool'] == ''
          ? null
          : AuraSectionHeaderActions(
              items: [
                AuraSectionHeaderAction(
                  label: item['tool'],
                  onPressed: () => _navigate(item, 'tool', item['tool']),
                ),
              ],
            ),
      positionLabelBuilder: (i, count) => '${i + 1} of $count',
    );
  }

  Widget _total(_Data item) {
    final dates = _boundsFor(item);
    final amount = _amount(item, dates);
    final title = item['showRange'] == true && dates != null ? _rangeLabel(dates) : item['label'];
    return AuraBigNumber(
      kicker: title,
      value: amount.isEmpty ? '—' : amount,
      unit: AuraBigNumberUnit.plain,
      tween: false,
    );
  }

  Widget _listRow(_Data item, bool last) {
    final dates = _boundsFor(item);
    final tap = item['tappable'] == true;
    return AuraListRow(
      title: item['showRange'] == true && dates != null ? _rangeLabel(dates) : item['label'],
      subtitle: _optional(item['sub']),
      right: _optional(_amount(item, dates)),
      contained: true,
      last: last,
      showChevron: tap,
      onTap: tap ? _noop : null,
    );
  }
}
