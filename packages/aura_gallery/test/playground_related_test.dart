import 'package:aura_gallery/src/playground_data.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final document = {
    'tables': [
      {
        'id': 'jobs',
        'fields': [
          {'id': 'area', 'type': 'text'},
          {'id': 'stage', 'type': 'text', 'defaultValue': 'New'},
        ],
        'rows': [
          {'area': 'West', 'stage': 'New'},
          {'area': 'West', 'stage': 'New'},
        ],
        'rowIds': ['first', 'second'],
      },
      {
        'id': 'updates',
        'fields': [
          {'id': 'parent', 'type': 'text'},
          {'id': 'message', 'type': 'text'},
        ],
        'rows': [],
      },
    ],
  };
  const form = {
    'source': 'updates',
    'writeMode': 'create',
    'relation': 'parent',
    'parentSource': 'jobs',
    'parentKey': '@row',
    'parentProperty': 'stage',
    'parentValue': 'Done',
  };
  final data = PlaygroundData();
  List<PlaygroundRow> jobs() => data.rows(document, 'jobs');
  List<PlaygroundRow> updates() => data.rows(document, 'updates');
  setUp(data.reset);
  test('a single save attaches the child and changes only its selected parent', () {
    final second = jobs().last;
    expect(data.insertRelated(document, form, second, {'message': 'Done here'}), isNull);
    expect(updates().single['parent'], 'second');
    expect(jobs().map((r) => r['stage']), ['New', 'Done']);
    data.save('jobs', 1, {'stage': 'New'});
    expect(updates().single['message'], 'Done here');
    data.insert(document, 'jobs', {'area': 'West'});
    final created = jobs().last;
    expect(data.insertRelated(document, form, created, {'message': 'Also here'}), isNull);
    expect(updates().last['parent'], created['@row']);
    expect(updates().last['parent'], isNot('second'));
    expect(jobs().map((r) => r['stage']), ['New', 'New', 'Done']);
    data.reset();
    expect(updates(), isEmpty);
    expect(jobs().map((r) => r['stage']), ['New', 'New']);
  });
  test('never writes half a change on an invalid relation, missing answer or deleted parent', () {
    final first = jobs().first;
    const answer = {'message': 'Done'};
    for (final broken in [
      {'parentKey': 'area'},
      {'parentProperty': 'typo'},
      {'relation': 'message'},
      {'parentValue': ' '},
      {'parentSource': 'other'},
    ]) {
      expect(data.insertRelated(document, {...form, ...broken}, first, answer), isNotNull);
    }
    expect(data.insertRelated(document, form, null, answer), isNotNull);
    expect(data.insertRelated(document, form, first, {'message': '  '}), isNotNull);
    expect(jobs().first['stage'], 'New');
    data.change('jobs', {0: null});
    expect(data.insertRelated(document, form, first, answer), isNotNull);
    expect(updates(), isEmpty);
    expect(jobs().single['stage'], 'New');
  });
}
