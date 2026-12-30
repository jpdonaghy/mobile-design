import 'package:aura_gallery/src/playground_data.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('the absence adapter validates all dates against the bound table before committing any rows', () {
    final data = PlaygroundData();
    const button = {
      'source': 'requests',
      'writeDate': 'day',
      'writeName': 'kind',
      'writeDuration': '',
      'writeStatus': '',
      'writeHours': 'hours',
    };
    const document = {
      'tables': [
        {
          'id': 'requests',
          'fields': [
            {'id': 'day', 'name': 'Day', 'type': 'date'},
            {'id': 'kind', 'type': 'text'},
            {'id': 'hours', 'type': 'number'},
            {'id': 'end', 'name': 'End', 'type': 'date', 'notBefore': 'day', 'defaultValue': '2026-12-08'},
          ],
          'rows': [],
        },
      ],
    };
    final values = {
      'from': DateTime(2026, 12, 7),
      'to': DateTime(2026, 12, 9),
      'kind': 'Holiday',
      'duration': 'full',
    };
    expect(data.submit(document, values, button, 'Full day'), contains('End must be on or after Day'));
    expect(data.reviewChanges(document), isEmpty);
    expect(data.revision, 0);
    values['to'] = DateTime(2026, 12, 8);
    expect(data.submit(document, values, button, 'Full day'), isNull);
    final rows = data.rows(document, 'requests');
    expect(rows.map((r) => r['@row']), ['preview:0', 'preview:1']);
    expect(rows.map((r) => r['newest']), [true, false]);
    expect(rows.map((r) => r['end']), ['2026-12-08', '2026-12-08']);
    expect(data.revision, 1);
  });

  test('row defaults fill only unwritten fields at creation', () {
    final data = PlaygroundData();
    final field = {'id': 'stage', 'defaultValue': 'Queued'};
    final document = {
      'tables': [
        {
          'id': 'jobs',
          'fields': [
            {'id': 'name'},
            field,
          ],
          'rows': [
            {'name': 'First'},
          ],
        },
      ],
    };
    List<dynamic> stages() => data.rows(document, 'jobs').map((row) => row['stage']).toList();
    data.insert(document, 'jobs', {'name': 'Second'});
    data.insert(document, 'jobs', {'stage': ''});
    data.insert(document, 'jobs', {'stage': 'Finished'});
    field['defaultValue'] = 'Ready';
    data.insert(document, 'jobs', {'name': 'Fifth'});
    data.save(document, 'jobs', 0, {'name': 'Updated'});
    expect(stages(), [null, 'Queued', '', 'Finished', 'Ready']);
    final edit = data.change(document, 'jobs', {
      1: {'stage': 'Finished'},
    });
    expect(stages()[1], 'Finished');
    expect(edit.issue, isNull);
    expect(edit.undo!(), isTrue);
    expect(stages()[1], 'Queued');
    data.reset();
    expect(stages(), [null]);
  });
}
