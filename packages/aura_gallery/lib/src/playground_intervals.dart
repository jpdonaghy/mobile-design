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
  _Data? _record(_Data? node) {
    if (node == null) return null;
    final pick = _picks[node['id']];
    if (pick != null) {
      // Sheets own a draft until Save. Rereading their table here would
      // discard a proposed correction before the user can commit it.
      if (node['type'] == 'sheet') return pick;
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
