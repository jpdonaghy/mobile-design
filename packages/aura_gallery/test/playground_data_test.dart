import 'package:aura_gallery/src/playground_data.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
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
    data.save('jobs', 0, {'name': 'Updated'});
    expect(stages(), [null, 'Queued', '', 'Finished', 'Ready']);
    final undo = data.change('jobs', {
      1: {'stage': 'Finished'},
    });
    expect(stages()[1], 'Finished');
    expect(undo(), isTrue);
    expect(stages()[1], 'Queued');
    data.reset();
    expect(stages(), [null]);
  });
}
