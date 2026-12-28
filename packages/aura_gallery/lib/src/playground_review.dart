part of 'playground.dart';

// Capture on demand, from the visible visit. Do not stream forms, keyboard
// input or model state across the bridge on every render.
extension _ReviewVisit on _CanvasState {
  _Data _reviewVisit() {
    if (_records.busy != null || Navigator.of(context).canPop() || _confirmingSheet) {
      return {'error': 'Finish the current action or close the dialog before adding a point.'};
    }
    if (_records.selected.values.any((items) => items.isNotEmpty)) {
      return {'error': 'Finish or clear the selection before adding a point.'};
    }
    final current = _node(_raised ? _sheetId : _baseId);
    if (current == null || current['type'] == 'modal' || _visit.previousSheet != null) {
      return {'error': 'Finish the form or close the top sheet before adding a point.'};
    }
    final attempts = <_Data>[];
    for (final id in _records.retried) {
      final parts = id.split('/');
      final action = _node(parts.first);
      if (action == null) continue;
      final row = parts.length == 1
          ? null
          : _rows(action['source']).where((r) => '${r['index']}' == parts.last).firstOrNull;
      if (parts.length > 1 && row == null) continue;
      attempts.add({
        'action': parts.first,
        if (row != null) 'row': row['@row'],
        if (_records.failed == id) 'retry': true,
      });
    }
    final filters = <_Data>[];
    for (final entry in _records.queries.entries) {
      final q = entry.value;
      final fields = <String, dynamic>{
        if (q.filter.isNotEmpty) 'filter': q.filter,
        if (q.refinement.isNotEmpty) 'refinement': q.refinement,
        if (q.text.text.isNotEmpty) 'search': q.text.text,
        if (q.reverse) 'reverse': true,
        if (q.recovered) 'recovered': true,
        if (q.day != null) 'day': q.day!.toIso8601String().split('T').first,
      };
      if (fields.isNotEmpty) filters.add({'list': entry.key, ...fields});
    }
    final trail = [
      for (final frame in _history) {'page': frame.id, if (frame.pick != null) 'row': frame.pick!['@row']},
      if (_raised && _baseId != null)
        {'page': _baseId, if (_picks[_baseId] != null) 'row': _picks[_baseId]!['@row']},
    ];
    return {
      'run': _doc['run'],
      'actor': _doc['participant'],
      'page': current['id'],
      'row': _record(current)?['@row'],
      'changes': _model.reviewChanges(_doc),
      'attempts': attempts,
      'filters': filters,
      'trail': trail,
    };
  }

  void _restoreVisit(_Data review) {
    _Data? picked(_Data? layer, dynamic row) {
      if (row == null) return null;
      final match = _rows(layer?['source']).where((r) => r['@row'] == row).firstOrNull;
      return match == null ? null : {...match, 'single': true};
    }

    for (final attempt in (review['attempts'] as List).cast<_Data>()) {
      final row = picked(_node(attempt['action']), attempt['row']);
      final id = (attempt['action'] as String) + (row == null ? '' : '/${row['index']}');
      _records.retried.add(id);
      if (attempt['retry'] == true) _records.failed = id;
    }
    for (final fields in (review['filters'] as List).cast<_Data>()) {
      final q = _records.queries.putIfAbsent(fields['list'], _Query.new);
      q.filter = fields['filter'] ?? '';
      q.refinement = fields['refinement'] ?? '';
      q.text.text = fields['search'] ?? '';
      q.reverse = fields['reverse'] == true;
      q.recovered = fields['recovered'] == true;
      q.day = DateTime.tryParse(fields['day'] ?? '');
    }
    final trail = (review['trail'] as List).cast<_Data>();
    for (final (i, frame) in trail.indexed) {
      final id = frame['page'] as String;
      final row = picked(_node(id), frame['row']);
      if (_raised && i == trail.length - 1) {
        _baseId = id;
        if (row != null) _picks[id] = row;
      } else {
        _history.add((id: id, pick: row, step: 0));
      }
    }
  }
}
