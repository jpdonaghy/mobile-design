/// The example imports cells once. All reads and preview writes use the
/// editable document's table and field IDs, including in a blank design.
library;

import '../scenes/time_off_request.dart' show timeOffLines;
import 'persona.dart';

part 'playground_fields.dart';

typedef PlaygroundRow = Map<String, dynamic>;

// The same local, fixed-width date/time and decimal syntax as the editor.
// An absent answer never takes a negative or ordered branch.
final _decimal = RegExp(r'^-?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$');
final _clockTime = RegExp(r'^(?:[01]\d|2[0-3]):[0-5]\d$');
bool matchesCondition(String actual, String? comparison, String raw) {
  final value = raw.trim();
  if (comparison == null || comparison == 'is' || comparison == 'not') {
    final matched = value.split('|').any((part) => part.trim() == actual);
    return comparison == 'not' ? actual.isNotEmpty && !matched : matched;
  }
  if (actual.isEmpty || value.isEmpty) return false;
  bool day(String s) => DateTime.tryParse(s)?.toIso8601String().split('T').first == s;
  final num diff;
  if (_decimal.hasMatch(actual) && _decimal.hasMatch(value)) {
    final a = double.tryParse(actual), b = double.tryParse(value);
    if (a == null || b == null || !a.isFinite || !b.isFinite) return false;
    diff = a - b;
  } else if ((_clockTime.hasMatch(actual) && _clockTime.hasMatch(value)) || (day(actual) && day(value))) {
    diff = actual.compareTo(value);
  } else {
    return false;
  }
  return switch (comparison) {
    'gt' => diff > 0,
    'gte' => diff >= 0,
    'lt' => diff < 0,
    'lte' => diff <= 0,
    _ => false,
  };
}

class PlaygroundData {
  static String _date(DateTime day) => day.toIso8601String().split('T').first;
  static List<String> _window(String caption, List<DateTime> dates, [String status = '']) => [
    caption,
    _date(dates.first),
    _date(dates.last),
    status,
  ];

  static String _hour(DateTime time) => (time.hour + time.minute / 60).toString();

  // Cells for the worked documents only. No renderer reads the roster or
  // uses the gallery's pre-computed hours, days, sheets or feature pages.
  static final samples = [
    [
      for (final leave in Persona.leave) [leave.name, '${leave.hours}'],
    ],
    [
      for (final past in Persona.timeOff)
        [_date(past.day), past.kind, 'Full day', past.approved ? 'Approved' : 'Pending', '${past.hours}'],
    ],
    [
      for (final (i, caption) in ['Last week', 'This week', 'Next week', 'In 2 weeks'].indexed)
        _window(caption, Persona.week(i - 1)),
    ],
    [
      for (final (i, caption) in ['2 periods ago', 'Last period', 'Current period', 'Next period'].indexed)
        [
          ..._window(
            caption,
            Persona.period(i - 2),
            i < 2
                ? 'Closed'
                : i == 2
                ? 'Open'
                : 'Not open yet',
          ),
          i < 2 ? 'Approved' : '',
        ],
    ],
    [
      for (int w = -1; w <= 2; w++)
        for (final date in Persona.week(w)) ...[
          if (Persona.shiftOn(date) case final Shift shift)
            [_date(date), Persona.work, '${shift.from}', '${shift.to}', '', '', Persona.work],
          if (Persona.offOn(date) case final TimeOff off)
            [_date(date), off.kind, '', '', off.approved ? 'Approved' : 'Pending', '${off.hours}', ''],
        ],
    ],
    [
      for (int p = -2; p <= 1; p++)
        for (final date in Persona.period(p))
          if (Persona.recordedOn(date) case final Recorded punch)
            [
              _date(date),
              'Hours worked',
              '${punch.from}',
              punch.to?.toString() ?? '',
              date == Persona.missed
                  ? 'Missing out punch'
                  : date == Persona.today
                  ? 'On the clock'
                  : '',
              '${Persona.shiftOn(date)!.to}',
              Persona.work,
            ],
    ],
    [
      [_date(Persona.today), _date(Persona.today.subtract(const Duration(days: 2))), _date(Persona.missed)],
      [
        Persona.meal,
        Persona.mealTimes,
        Persona.rest,
        Persona.restTimes,
        Persona.now,
        Persona.location,
        Persona.department,
      ],
    ],
    [
      [
        Persona.location,
        _hour(Persona.shiftStart),
        _hour(Persona.shiftEnd),
        _hour(Persona.mealStart),
        '${Persona.mealLength.inMinutes}',
        _hour(Persona.restStart),
        '${Persona.restLength.inMinutes}',
        '2',
      ],
    ],
  ];

  final _changes = <(String, int), PlaygroundRow>{};
  final _removed = <(String, int)>{};
  int _revision = 0;
  int get revision => _revision;
  int _nextRow = 0;

  // Rows keep an immutable index for the life of Preview. Deleting a record
  // never transfers a pending action, selection or open form to its neighbour.
  PlaygroundRow? _table(PlaygroundRow document, String source) =>
      (document['tables'] as List).cast<PlaygroundRow>().where((t) => t['id'] == source).firstOrNull;

  String? insert(PlaygroundRow document, String table, PlaygroundRow values) =>
      _insert(document, table, [values]);

  // A request can span several dates. Validate the entire batch before
  // allocating IDs or publishing any of its records.
  String? _insert(PlaygroundRow document, String table, List<PlaygroundRow> batch, {bool linked = false}) {
    if (_table(document, table) == null) return 'Choose a destination table before saving.';
    for (final values in batch) {
      final issue = _writeIssue(document, table, null, values, linked: linked);
      if (issue != null) return issue;
    }
    final columns = fields(document, table);
    _revision++;
    // Apply once, to unwritten columns only. A cleared answer is still an answer.
    (_sent[table] ??= []).addAll([
      for (final values in batch)
        {
          for (final field in columns)
            if (field['derived'] == null && field['defaultValue'] is String)
              field['id'] as String: field['defaultValue'],
          ...values,
          '@row': 'preview:${_nextRow++}',
        },
    ]);
    return null;
  }

  // The parent is a selection, never an answer. Recheck identity and the
  // whole write before inserting anything. A blank or ambiguous key cannot
  // safely attach a child to one record.
  String? insertRelated(
    PlaygroundRow document,
    PlaygroundRow form,
    PlaygroundRow? parent,
    PlaygroundRow values,
  ) {
    final source = form['parentSource'];
    final table = form['source'];
    final relation = form['relation'];
    final key = form['parentKey'];
    final property = form['parentProperty'];
    final value = (form['parentValue'] as String? ?? '').trim();
    const invalid = 'Check the related fields in Design before saving.';
    if (form['writeMode'] != 'create' ||
        table == source ||
        table is! String ||
        source is! String ||
        relation is! String ||
        key is! String ||
        values.containsKey(relation)) {
      return invalid;
    }
    String? type(String id, dynamic field) => (_table(document, id)?['fields'] as List?)
        ?.cast<PlaygroundRow>()
        .where((f) => f['id'] == field)
        .firstOrNull?['type'];
    final kind = key == '@row' ? 'text' : type(source, key);
    if (kind == null || type(table, relation) != kind) return invalid;
    if (parent == null || parent['tableId'] != source) return 'Open this form from its parent record.';
    final records = rows(document, source);
    final current = records.where((r) => r['index'] == parent['index']).firstOrNull;
    if (current == null || current['@row'] != parent['@row']) {
      return 'The parent record is no longer available.';
    }
    if (!includedRecord(form, current) ||
        (_value(form, 'availableTo').isNotEmpty && form['availableTo'] != document['participant'])) {
      return 'The parent record no longer allows changes.';
    }
    final link = (current[key] as String? ?? '').trim();
    if (link.isEmpty || records.where((r) => (r[key] as String? ?? '').trim() == link).length != 1) {
      return 'Choose a unique parent field or use the record ID.';
    }
    final update = property is String && property.isNotEmpty;
    if (update && (property == key || type(source, property) != 'text' || value.isEmpty)) return invalid;
    if (update && !values.values.any((v) => v.toString().trim().isNotEmpty)) {
      return 'Enter an answer before updating the parent record.';
    }
    if (update) {
      final issue = _writeIssue(document, source, current, {property: value});
      if (issue != null) return issue;
    }
    final issue = _insert(document, table, [
      {...values, relation: link},
    ], linked: true);
    if (issue != null) return issue;
    if (update) (_changes[(source, current['index'] as int)] ??= {})[property] = value;
    return null;
  }

  // One decision appends an immutable entry tied to the actual row ID.
  // Validate the entire write before using the ordinary related-form transaction.
  String? decide(PlaygroundRow document, PlaygroundRow action, PlaygroundRow parent, String reason) {
    final table = action['historyTable'];
    final fields = table is String
        ? (_table(document, table)?['fields'] as List?)?.cast<PlaygroundRow>()
        : null;
    final reviewer = action['historyActor'];
    final hasReviewer = reviewer is String && reviewer.isNotEmpty;
    final actor = document['participantName'];
    if (hasReviewer &&
        (actor is! String || actor.trim().isEmpty || document['participant'] != action['availableTo'])) {
      return 'Check the reviewer role in Design.';
    }
    final keys = {
      action['historyParent'],
      action['historyResult'],
      action['historyReason'],
      if (hasReviewer) reviewer,
    };
    if (fields == null ||
        keys.length != (hasReviewer ? 4 : 3) ||
        keys.any(
          (key) =>
              key is! String ||
              key.isEmpty ||
              !fields.any(
                (f) => f['id'] == key && f['type'] == 'text' && f['states'] == null && f['timeRange'] == null,
              ),
        ) ||
        action['scope'] != 'row' ||
        action['effect'] != 'set' ||
        action['pair'] != 'none' ||
        action['undoable'] == true) {
      return 'Check the decision history fields in Design.';
    }
    if ((action['reasonLabel'] as String? ?? '').trim().isNotEmpty && reason.trim().isEmpty) {
      return 'Enter a reason before deciding.';
    }
    final current = rows(
      document,
      action['source'],
    ).where((row) => row['@row'] == parent['@row']).singleOrNull;
    if (current == null ||
        !includedRecord(action, current) ||
        !hasRequiredRows(document, action, current) ||
        (_value(action, 'availableTo').isNotEmpty && action['availableTo'] != document['participant'])) {
      return 'The record changed. Review it before deciding.';
    }
    return insertRelated(
      document,
      {
        'writeMode': 'create',
        'source': table,
        'parentSource': action['source'],
        'parentKey': '@row',
        'relation': action['historyParent'],
        'parentProperty': action['property'],
        'parentValue': action['setValue'],
      },
      parent,
      {
        action['historyResult']: action['setValue'],
        action['historyReason']: reason.trim(),
        if (hasReviewer) reviewer: actor,
      },
    );
  }

  // One inverse per transaction. A later edit or a new preview invalidates
  // the toast so it cannot overwrite more recent work.
  ({String? issue, bool Function()? undo}) change(
    PlaygroundRow document,
    String table,
    Map<int, PlaygroundRow?> changes,
  ) {
    final records = {for (final row in _rawRows(document, table)) row['index']: row};
    for (final entry in changes.entries) {
      final current = records[entry.key];
      if (current == null) return (issue: 'The record is no longer available.', undo: null);
      final issue = _writeIssue(document, table, current, entry.value);
      if (issue != null) return (issue: issue, undo: null);
    }
    final before = <int, PlaygroundRow?>{};
    for (final entry in changes.entries) {
      final key = (table, entry.key);
      before[entry.key] = _changes[key];
      if (entry.value == null) {
        _removed.add(key);
      } else {
        _changes[key] = {...?_changes[key], ...entry.value!};
      }
    }
    final stamp = ++_revision;
    bool undo() {
      if (stamp != _revision) return false;
      _revision++;
      for (final entry in before.entries) {
        final key = (table, entry.key);
        _removed.remove(key);
        if (entry.value == null) {
          _changes.remove(key);
        } else {
          _changes[key] = entry.value!;
        }
      }
      return true;
    }

    return (issue: null, undo: undo);
  }

  // Keep edits separate from the authored records. Totals, entries and
  // linked sheets all read through rows() for the lifetime of this preview.
  String? save(PlaygroundRow document, String table, int index, PlaygroundRow changes) =>
      change(document, table, {index: changes}).issue;

  final _sent = <String, List<PlaygroundRow>>{};
  PlaygroundRow? _newest;
  void reset() {
    _revision++;
    _nextRow = 0;
    _removed.clear();
    _newest = null;
    _sent.clear();
    _changes.clear();
  }

  // Export only the net committed writes. An undone edit, a removed new
  // record and the old contents of a deleted record never enter the file.
  List<PlaygroundRow> reviewChanges(PlaygroundRow document) {
    final result = <PlaygroundRow>[];
    for (final table in (document['tables'] as List).cast<PlaygroundRow>()) {
      final id = table['id'] as String;
      final rows = (table['rows'] as List).cast<PlaygroundRow>();
      final ids = table['rowIds'] as List? ?? const [];
      final added = _sent[id] ?? const <PlaygroundRow>[];
      for (var i = 0; i < rows.length + added.length; i++) {
        final key = (id, i);
        final fresh = i >= rows.length;
        final removed = _removed.contains(key);
        if (fresh && removed) continue;
        final change = _changes[key];
        if (!fresh && !removed && change == null) continue;
        final source = fresh ? added[i - rows.length] : rows[i];
        final cells = <String, dynamic>{
          if (fresh) ...source,
          for (final item in (change ?? const <String, dynamic>{}).entries)
            if (fresh || source[item.key] != item.value) item.key: item.value,
        }..remove('@row');
        if (!fresh && !removed && cells.isEmpty) continue;
        result.add({
          'table': id,
          'row': fresh ? source['@row'] : (i < ids.length ? ids[i] : null),
          if (!removed) 'cells': cells,
        });
      }
    }
    return result;
  }

  // The host validates the entire point against this design before a new
  // run. Load its edits into the same overlay used by ordinary Preview.
  void restoreChanges(PlaygroundRow document, List<PlaygroundRow> changes) {
    for (final change in changes) {
      final table = change['table'] as String;
      final row = change['row'] as String;
      final cells = change['cells'] as PlaygroundRow?;
      if (row.startsWith('preview:')) {
        final serial = int.parse(row.substring('preview:'.length));
        if (_nextRow <= serial) _nextRow = serial + 1;
        (_sent[table] ??= []).add({...cells!, '@row': row});
      } else {
        final index = (_table(document, table)!['rowIds'] as List).indexOf(row);
        final key = (table, index);
        if (cells == null) {
          _removed.add(key);
        } else {
          _changes[key] = {...cells};
        }
      }
    }
  }

  List<PlaygroundRow> _rawRows(PlaygroundRow document, dynamic source) {
    if (source == null || source == '') return const [];
    final table = _table(document, source);
    if (table == null) return const [];
    final rows = [...(table['rows'] as List).cast<PlaygroundRow>(), ...?_sent[source]];
    final ids = table['rowIds'] as List? ?? const [];
    return [
      for (final (i, row) in rows.indexed)
        if (!_removed.contains((source, i)))
          {
            ...row,
            ...?_changes[(source as String, i)],
            'tableId': source,
            'index': i,
            // A restored insertion retains its identity even if earlier
            // insertions were removed or authored rows were reordered.
            '@row': i < ids.length ? ids[i] : row['@row'] ?? 'sample:$i',
            'newest': identical(row, _newest),
          },
    ];
  }

  String? submit(PlaygroundRow document, PlaygroundRow values, PlaygroundRow button, String duration) {
    final DateTime? start = values['from'];
    final String? kind = values['kind'];
    if (start == null || kind == null) return 'Choose a start date and request type.';
    final lines = timeOffLines(
      from: start,
      to: values['to'] ?? start,
      kind: kind,
      duration: values['duration'],
    );
    final rows = <PlaygroundRow>[
      for (final line in lines)
        {
          button['writeDate'] as String: _date(line.day),
          button['writeName'] as String: line.kind,
          if (button['writeDuration'] != '') button['writeDuration'] as String: duration,
          if (button['writeHours'] != '') button['writeHours'] as String: line.hours?.toString() ?? '',
          if (button['writeStatus'] != '') button['writeStatus'] as String: button['statusLabel'],
        },
    ];
    if (rows.isEmpty) return 'Choose an end date on or after the start date.';
    final source = button['source'] as String;
    final issue = _insert(document, source, rows);
    if (issue != null) return issue;
    final saved = _sent[source]!;
    _newest = saved[saved.length - rows.length];
    return null;
  }
}
