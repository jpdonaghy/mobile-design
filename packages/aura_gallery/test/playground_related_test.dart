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
          {'id': 'outcome', 'type': 'text'},
          {'id': 'reviewer', 'type': 'text'},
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
  test(
    'ordered comparisons use whole decimals, dates and local times, with no missing or malformed values',
    () {
      expect(matchesCondition('499.99', 'gt', '500'), isFalse);
      expect(matchesCondition('500.00', 'lte', '500'), isTrue);
      expect(matchesCondition('500.01', 'gt', '500'), isTrue);
      expect(matchesCondition('2026-12-31', 'lt', '2027-01-01'), isTrue);
      expect(matchesCondition('13:01', 'gte', '13:00'), isTrue);
      expect(matchesCondition('13:62', 'gte', '13:00'), isFalse);
      expect(matchesCondition('2026-02-29', 'lt', '2027-01-01'), isFalse);
      expect(matchesCondition('001', null, '1'), isFalse);
      expect(matchesCondition('001', 'not', '1|2'), isTrue);
      for (final invalid in ['', '1,000', '0x200', '1e500', '501|502']) {
        expect(matchesCondition(invalid, 'gt', '0'), isFalse);
      }
      expect(matchesCondition('', 'not', '0'), isFalse);
    },
  );
  test('decision and history share one revision and never use the display label as a key', () {
    const decision = {
      'source': 'jobs',
      'scope': 'row',
      'pair': 'none',
      'effect': 'set',
      'property': 'stage',
      'historyTable': 'updates',
      'historyParent': 'parent',
      'historyReason': 'message',
      'historyResult': 'outcome',
      'reasonLabel': 'Reason',
      'setValue': 'Returned',
    };
    final second = jobs().last;
    final stamp = data.revision;
    for (final invalid in [
      {'historyResult': 'parent'},
      {'historyParent': 'missing'},
      {'historyReason': 'outcome'},
      {'historyTable': 'jobs'},
      {'scope': 'all'},
      {'effect': 'remove'},
      {'undoable': true},
    ]) {
      expect(data.decide(document, {...decision, ...invalid}, second, 'Required'), isNotNull);
    }
    expect(data.decide(document, decision, second, '   '), isNotNull);
    expect(data.revision, stamp);
    expect(updates(), isEmpty);
    const attributed = {...decision, 'historyActor': 'reviewer', 'availableTo': 'finance'};
    final person = {...document, 'participant': 'finance', 'participantName': 'Finance'};
    expect(data.decide(document, attributed, second, 'Wait'), isNotNull);
    expect(data.decide(person, {...attributed, 'availableTo': 'manager'}, second, 'Wait'), isNotNull);
    expect(data.decide(person, {...attributed, 'historyActor': 'outcome'}, second, 'Wait'), isNotNull);
    expect(data.revision, stamp);
    expect(updates(), isEmpty);
    expect(data.decide(person, attributed, second, 'Check host'), isNull);
    expect(data.revision, stamp + 1);
    expect(jobs().map((r) => r['stage']), ['New', 'Returned']);
    expect(updates().single['message'], 'Check host');
    expect(updates().single['reviewer'], 'Finance');
    expect(updates().single['parent'], 'second');
    expect(updates().single['outcome'], 'Returned');
    expect(
      data.decide(document, {...decision, 'setValue': 'Approved', 'reasonLabel': ''}, jobs().last, ''),
      isNull,
    );
    expect(updates().map((r) => r['outcome']), ['Returned', 'Approved']);
    expect(updates().last['message'], '');
    data.change(document, 'jobs', {1: null});
    expect(data.decide(document, decision, second, 'Too late'), isNotNull);
    expect(updates(), hasLength(2));
  });
  test('a handoff keeps committed changes and stable links, including a new parent after a removal', () {
    data.insert(document, 'jobs', {'area': 'Discarded'});
    data.change(document, 'jobs', {jobs().last['index'] as int: null});
    data.insert(document, 'jobs', {'area': 'West'});
    final parent = jobs().last;
    expect(data.insertRelated(document, form, parent, {'message': 'Fixed'}), isNull);
    final edit = data.change(document, 'jobs', {
      0: {'area': 'East'},
    });
    expect(edit.issue, isNull);
    expect(edit.undo!(), isTrue);
    data.change(document, 'jobs', {1: null});
    final changes = data.reviewChanges(document);
    expect(changes.length, 3);
    expect(changes.first, {'table': 'jobs', 'row': 'second'});
    expect(changes.toString(), isNot(contains('Discarded')));
    expect(changes.toString(), isNot(contains('East')));
    data.reset();
    expect(jobs().length, 2);
    data.restoreChanges(document, changes);
    expect(jobs().map((r) => r['stage']), ['New', 'Done']);
    expect(jobs().last['@row'], parent['@row']);
    expect(updates().single['parent'], parent['@row']);
    expect(data.reviewChanges(document), changes);
    data.insert(document, 'jobs', {'area': 'West'});
    expect(jobs().last['@row'], isNot(parent['@row']));
    data.reset();
    data.restoreChanges(document, changes);
    expect(updates().length, 1);
    expect(data.reviewChanges(document), changes);
  });
  test('a single save attaches the child and changes only its selected parent', () {
    final second = jobs().last;
    expect(data.insertRelated(document, form, second, {'message': 'Done here'}), isNull);
    expect(updates().single['parent'], 'second');
    expect(jobs().map((r) => r['stage']), ['New', 'Done']);
    data.save(document, 'jobs', 1, {'stage': 'New'});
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
    data.change(document, 'jobs', {0: null});
    expect(data.insertRelated(document, form, first, answer), isNotNull);
    expect(updates(), isEmpty);
    expect(jobs().single['stage'], 'New');
  });
}
