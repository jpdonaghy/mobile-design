part of 'playground_data.dart';

typedef AnswerIssue = ({String rule, String message});

// The same syntax applies to sample records, ordered comparisons and form
// answers. A currency column remains a currency column in any presentation.
AnswerIssue? numberIssue(String value, {required bool money}) {
  if (value.isEmpty) return null;
  final number = double.tryParse(value);
  if (number == null || !number.isFinite || !_decimal.hasMatch(value)) {
    return (rule: 'number', message: 'Enter a number');
  }
  if (money) {
    if (!RegExp(r'^-?(?:\d+\.?\d{0,2}|\.\d{1,2})$').hasMatch(value)) {
      return (rule: 'precision', message: 'Use up to two decimal places');
    }
    if (number.abs() >= 0x400000000000) {
      return (rule: 'amountRange', message: 'Enter a smaller amount');
    }
  }
  return null;
}

String _value(PlaygroundRow? row, dynamic key) => row?[key]?.toString().trim() ?? '';

// Parsing cents from the input avoids double rounding near 2^45 where
// multiplying a double by 100 can already change the final cent.
BigInt _cents(String value) {
  final parts = value.split('.');
  final fraction = parts.length == 1 ? '' : parts.last;
  return BigInt.parse(parts.first + fraction.padRight(2, '0'));
}

String dollarTotal(
  Iterable<PlaygroundRow> records,
  String key, {
  String rate = '',
  int factor = 0,
  bool allowEmpty = false,
}) {
  BigInt? amount(PlaygroundRow row, String key) {
    final value = _value(row, key);
    if (value.isEmpty) return allowEmpty ? BigInt.zero : null;
    return numberIssue(value, money: true) == null ? _cents(value) : null;
  }

  var cents = BigInt.zero;
  for (final row in records) {
    final cost = key.isEmpty ? BigInt.from(100) : amount(row, key);
    if (cost == null) return '';
    cents += cost;
    if (factor != 0 && rate.isNotEmpty) {
      final price = amount(row, rate);
      if (price == null) return '';
      cents += price * BigInt.from(factor);
    }
  }
  if (cents.abs() >= BigInt.from(0x400000000000 * 100)) return '';
  return (cents.toInt() / 100).toStringAsFixed(2);
}

bool includedRecord(PlaygroundRow item, PlaygroundRow row) =>
    (_value(item, 'where').isEmpty ||
        matchesCondition(_value(row, item['where']), item['operator'], item['matches'] ?? '')) &&
    (_value(item, 'andWhere').isEmpty ||
        matchesCondition(_value(row, item['andWhere']), item['andOperator'], item['andMatches'] ?? ''));

bool _onOrAfter(String end, String start) =>
    start.isEmpty || end.isEmpty || matchesCondition(end, 'gte', start);

// Compare the proposed row, including unchanged answers on partial edits.
// Point to the end question when present, or the start on a start-only edit.
({String field, String message})? dateOrderIssue(
  List<PlaygroundRow> fields,
  PlaygroundRow row,
  Iterable<String> editable,
) {
  for (final end in fields) {
    final start = end['notBefore'];
    if (start == null || _onOrAfter(_value(row, end['id']), _value(row, start))) continue;
    final other = fields.where((f) => f['id'] == start).firstOrNull;
    if (other == null) continue;
    return (
      field: editable.contains(end['id']) ? end['id'] as String : start as String,
      message: '${end['name']} must be on or after ${other['name']}.',
    );
  }
  return null;
}

extension PlaygroundFields on PlaygroundData {
  List<PlaygroundRow> fields(PlaygroundRow document, String source) =>
      (_table(document, source)?['fields'] as List?)?.cast<PlaygroundRow>() ?? const [];

  Iterable<PlaygroundRow> scopedRows(
    PlaygroundRow document,
    dynamic source,
    dynamic relation,
    PlaygroundRow? parent,
  ) {
    final all = rows(document, source);
    if (relation == null || relation == '') return all;
    final key = _value(parent, '@row');
    return key.isEmpty ? const [] : all.where((r) => _value(r, relation) == key);
  }

  bool hasRequiredRows(PlaygroundRow document, PlaygroundRow action, PlaygroundRow parent) {
    if (_value(action, 'countTable').isEmpty) return true;
    final items = scopedRows(document, action['countTable'], action['countRelation'], parent);
    return items.length >= (num.tryParse(_value(parent, action['minRows'])) ?? 1);
  }

  // Project after applying edits and deletions. Only the source cells and
  // stable parent IDs are persisted, so undo, replay and role changes use
  // exactly the same totals. Aggregates read raw inputs, never other totals.
  List<PlaygroundRow> rows(PlaygroundRow document, dynamic source) {
    final records = _rawRows(document, source);
    if (records.isEmpty) return records;
    final groups = <(String, String), Map<String, List<PlaygroundRow>>>{};
    for (final field in fields(document, source)) {
      final rule = field['derived'];
      if (rule is! PlaygroundRow) continue;
      final child = rule['table'] as String;
      final relation = rule['relation'] as String;
      final table = _table(document, child);
      final money =
          field['money'] == true ||
          fields(document, child).any((f) => f['id'] == rule['field'] && f['money'] == true);
      final byParent = groups.putIfAbsent((child, relation), () {
        final result = <String, List<PlaygroundRow>>{};
        for (final row in _rawRows(document, child)) {
          final id = _value(row, relation);
          if (id.isNotEmpty) (result[id] ??= []).add(row);
        }
        return result;
      });
      for (final record in records) {
        if (table == null || _value(record, '@row').isEmpty) {
          record[field['id'] as String] = '';
          continue;
        }
        final children = byParent[record['@row']] ?? const <PlaygroundRow>[];
        record[field['id'] as String] = switch (rule['kind']) {
          'count' => children.length.toString(),
          'sum' => money ? dollarTotal(children, rule['field']) : _sum(children, rule['field']),
          'remaining' => _remaining(record, rule['capacity'], children.length),
          _ => '',
        };
      }
    }
    return records;
  }

  String _remaining(PlaygroundRow row, String key, int used) {
    final capacity = num.tryParse(_value(row, key));
    if (capacity == null ||
        !capacity.isFinite ||
        capacity < 0 ||
        capacity > 9007199254740991 ||
        capacity != capacity.truncate()) {
      return '';
    }
    return (capacity.toInt() - used).toString();
  }

  String _sum(List<PlaygroundRow> records, String key) {
    num total = 0;
    for (final row in records) {
      final value = _value(row, key);
      if (value.isEmpty || numberIssue(value, money: false) != null) return '';
      total += double.parse(value);
    }
    if (!total.isFinite) return '';
    return total == total.truncate() ? total.toStringAsFixed(0) : total.toString();
  }

  // A visit can remain open while another participant changes the parent.
  // Read its latest status and capacity at both entry and commit.
  String? parentIssue(PlaygroundRow document, String source, PlaygroundRow? row, {bool creating = false}) {
    for (final field in fields(document, source)) {
      final rule = field['parentRule'];
      if (rule is! PlaygroundRow) continue;
      final key = _value(row, field['id']);
      final parent = key.isEmpty
          ? null
          : rows(document, rule['table']).where((r) => r['@row'] == key).singleOrNull;
      if (parent == null) return 'The parent record is no longer available.';
      if (_value(rule, 'where').isNotEmpty &&
          !matchesCondition(_value(parent, rule['where']), 'is', rule['matches'] ?? '')) {
        return 'The parent record no longer allows changes.';
      }
      if (creating &&
          _value(rule, 'capacity').isNotEmpty &&
          !matchesCondition(_value(parent, rule['capacity']), 'gt', '0')) {
        return 'The parent record has no remaining capacity.';
      }
    }
    return null;
  }

  String? _writeIssue(
    PlaygroundRow document,
    String source,
    PlaygroundRow? current,
    PlaygroundRow? changes, {
    bool linked = false,
  }) {
    final columns = fields(document, source);
    if (changes == null) return parentIssue(document, source, current);
    final row = <String, dynamic>{
      if (current == null)
        for (final field in columns) field['id'] as String: field['defaultValue'],
      ...?current,
      ...changes,
    };
    for (final table in (document['tables'] as List).cast<PlaygroundRow>()) {
      for (final column in (table['fields'] as List).cast<PlaygroundRow>()) {
        final rule = column['derived'];
        if (rule == null) continue;
        if (table['id'] == source &&
            rule['kind'] == 'remaining' &&
            _remaining(row, rule['capacity'], 0).isEmpty) {
          return 'Enter a nonnegative whole number for capacity.';
        }
        if (rule['table'] != source) continue;
        if (!linked && changes.containsKey(rule['relation'])) return 'Record links are filled automatically.';
        if (rule['kind'] == 'sum' && _value(row, rule['field']).isEmpty) {
          return 'Enter an amount for the related total.';
        }
      }
    }
    for (final column in columns) {
      final key = column['id'];
      if (!changes.containsKey(key)) continue;
      if (column['derived'] != null || (!linked && column['parentRule'] != null)) {
        return 'Calculated values and record links are filled automatically.';
      }
      if (column['type'] == 'number') {
        final issue = numberIssue(_value(row, key), money: column['money'] == true);
        if (issue != null) return issue.message;
      }
    }
    return parentIssue(document, source, row, creating: current == null) ??
        dateOrderIssue(columns, row, changes.keys)?.message;
  }
}
