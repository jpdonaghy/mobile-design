/// The example imports cells once. All reads and preview writes use the
/// editable document's table and field IDs, including in a blank design.
library;

import '../scenes/time_off_request.dart' show timeOffLines;
import 'persona.dart';

typedef PlaygroundRow = Map<String, dynamic>;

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

  // Rows keep an immutable index for the life of Preview. Deleting a record
  // never transfers a pending action, selection or open form to its neighbour.
  PlaygroundRow? _table(PlaygroundRow document, String source) =>
      (document['tables'] as List).cast<PlaygroundRow>().where((t) => t['id'] == source).firstOrNull;

  void insert(PlaygroundRow document, String table, PlaygroundRow values) {
    final fields = (_table(document, table)!['fields'] as List).cast<PlaygroundRow>();
    _revision++;
    // Apply once, to unwritten columns only. A cleared answer is still an answer.
    (_sent[table] ??= []).add({
      for (final field in fields)
        if (field['defaultValue'] case final String value) field['id'] as String: value,
      ...values,
    });
  }

  // One inverse per transaction. A later edit or a new preview invalidates
  // the toast so it cannot overwrite more recent work.
  bool Function() change(String table, Map<int, PlaygroundRow?> changes) {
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
    return () {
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
    };
  }

  // Keep edits separate from the authored records. Totals, entries and
  // linked sheets all read through rows() for the lifetime of this preview.
  void save(String table, int index, PlaygroundRow changes) {
    _revision++;
    (_changes[(table, index)] ??= {}).addAll(changes);
  }

  final _sent = <String, List<PlaygroundRow>>{};
  PlaygroundRow? _newest;
  void reset() {
    _revision++;
    _removed.clear();
    _newest = null;
    _sent.clear();
    _changes.clear();
  }

  List<PlaygroundRow> rows(PlaygroundRow document, dynamic source) {
    if (source == null || source == '') return const [];
    final table = _table(document, source);
    if (table == null) return const [];
    final rows = [...(table['rows'] as List).cast<PlaygroundRow>(), ...?_sent[source]];
    return [
      for (final (i, row) in rows.indexed)
        if (!_removed.contains((source, i)))
          {
            ...row,
            ...?_changes[(source as String, i)],
            'tableId': source,
            'index': i,
            'newest': identical(row, _newest),
          },
    ];
  }

  bool submit(PlaygroundRow values, PlaygroundRow button, String duration) {
    final DateTime? start = values['from'];
    final String? kind = values['kind'];
    if (start == null || kind == null) return false;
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
    _revision++;
    _newest = rows.first;
    (_sent[button['source']] ??= []).addAll(rows);
    return true;
  }
}
