import 'package:aura_gallery/src/playground_data.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  final data = PlaygroundData();
  setUp(data.reset);
  const link = {'table': 'legs', 'relation': 'trip'};
  const document = <String, dynamic>{
    'participant': 'employee',
    'participantName': 'Employee',
    'tables': [
      {
        'id': 'trips',
        'fields': [
          {'id': 'city', 'type': 'text'},
          {'id': 'state', 'type': 'text', 'defaultValue': 'Draft'},
          {'id': 'depart', 'type': 'date', 'name': 'Departure'},
          {'id': 'return', 'type': 'date', 'name': 'Return', 'notBefore': 'depart'},
          {
            'id': 'count',
            'type': 'number',
            'derived': {...link, 'kind': 'count'},
          },
          {
            'id': 'total',
            'type': 'number',
            'money': true,
            'derived': {...link, 'kind': 'sum', 'field': 'cost'},
          },
        ],
        'rows': [],
      },
      {
        'id': 'legs',
        'fields': [
          {
            'id': 'trip',
            'type': 'text',
            'parentRule': {'table': 'trips', 'where': 'state', 'matches': 'Draft|Returned'},
          },
          {'id': 'cost', 'type': 'number', 'money': true},
        ],
        'rows': [],
      },
      {
        'id': 'decisions',
        'fields': [
          {'id': 'trip', 'type': 'text'},
          {'id': 'actor', 'type': 'text'},
          {'id': 'result', 'type': 'text'},
          {'id': 'reason', 'type': 'text'},
        ],
        'rows': [],
      },
    ],
  };
  const trip = {'city': 'London', 'depart': '2027-02-28', 'return': '2027-02-28'};
  const form = {
    'source': 'legs',
    'writeMode': 'create',
    'relation': 'trip',
    'parentSource': 'trips',
    'parentKey': '@row',
    'availableTo': 'employee',
  };
  List<PlaygroundRow> trips() => data.rows(document, 'trips');
  List<PlaygroundRow> legs() => data.rows(document, 'legs');
  List<PlaygroundRow> history() => data.rows(document, 'decisions');
  String? add(PlaygroundRow current, String cost) =>
      data.insertRelated(document, form, current, {'cost': cost});
  test('date order validates creation, edits to either endpoint and same-day travel', () {
    final reversed = {...trip, 'return': '2027-02-27'};
    final fields = data.fields(document, 'trips');
    expect(dateOrderIssue(fields, reversed, trip.keys)?.field, 'return');
    expect(dateOrderIssue(fields, reversed, ['depart'])?.field, 'depart');
    final stamp = data.revision;
    expect(data.insert(document, 'trips', reversed), contains('Return must be on or after Departure'));
    expect(data.revision, stamp);
    expect(data.insert(document, 'trips', trip), isNull);
    expect(data.save(document, 'trips', 0, {'depart': '2027-03-01'}), isNotNull);
    expect(data.save(document, 'trips', 0, {'return': '2027-02-26'}), isNotNull);
    expect(trips().single['return'], trip['return']);
    expect(data.save(document, 'trips', 0, {'return': '2027-03-01'}), isNull);
    expect(data.save(document, 'trips', 0, {'depart': '2027-03-01'}), isNull);
    expect(data.save(document, 'trips', 0, {'return': ''}), isNull);
  });
  test('exact cents survive large intermediate sums, fractional rates and cancellation', () {
    String sum(List<String> amounts) => dollarTotal(amounts.map((v) => {'cost': v}), 'cost');
    expect(sum(['35184372088832.02']), '35184372088832.02');
    expect(sum(['70368744177663.99']), '70368744177663.99');
    expect(sum(['70368744177663.99', '.01']), isEmpty);
    expect(sum(['70368744177663.99', '70368744177663.98', '-70368744177663.99']), '70368744177663.98');
    expect(sum(['70368744177663.98', '-70368744177663.99']), '-0.01');
    expect(sum(['50', '']), isEmpty);
    expect(sum(['50', 'invalid']), isEmpty);
    expect(sum(['50', '+501']), isEmpty);
    expect(sum(['50', '500.001']), isEmpty);
    expect(
      dollarTotal(
        [
          {'cost': '499.91', 'unit': '.03'},
        ],
        'cost',
        rate: 'unit',
        factor: 3,
      ),
      '500.00',
    );
  });
  test('money is validated at every write and calculated cells cannot be authored', () {
    expect(data.insert(document, 'trips', trip), isNull);
    final parent = trips().single;
    final stamp = data.revision;
    expect(numberIssue('+501', money: true)?.rule, 'number');
    expect(numberIssue('500.009', money: true)?.rule, 'precision');
    expect(numberIssue('1e3', money: false), isNull);
    for (final invalid in ['', '+501', '0x201', '501.000', 'NaN', '1e3', '70368744177664']) {
      expect(add(parent, invalid), isNotNull, reason: invalid);
    }
    expect(data.insert(document, 'legs', {'cost': '1'}), isNotNull);
    expect(data.insert(document, 'legs', {'trip': parent['@row'], 'cost': '1'}), isNotNull);
    expect(data.save(document, 'trips', 0, {'total': '500'}), isNotNull);
    expect(data.insert(document, 'trips', {...trip, 'count': '1'}), isNotNull);
    expect(legs(), isEmpty);
    expect(data.revision, stamp);
    expect(add(parent, '-.20'), isNull);
    expect(add(parent, '0.10'), isNull);
    expect(data.save(document, 'legs', 1, {'cost': '0.109'}), isNotNull);
    expect(data.save(document, 'legs', 1, {'cost': ''}), isNotNull);
    expect(data.save(document, 'legs', 1, {'trip': 'another'}), isNotNull);
    expect(trips().single['total'], '-0.10');
  });
  test('a minimum, sum and lock follow the selected record ID, even on stale writes and bulk deletes', () {
    for (var i = 0; i < 2; i++) {
      expect(data.insert(document, 'trips', trip), isNull);
    }
    final first = trips().first;
    final second = trips().last;
    const minimum = {'countTable': 'legs', 'countRelation': 'trip'};
    expect(add(second, '199'), isNull);
    expect(data.hasRequiredRows(document, minimum, first), isFalse);
    expect(data.hasRequiredRows(document, minimum, second), isTrue);
    expect(data.hasRequiredRows(document, {'countTable': 'legs'}, first), isTrue);
    expect(trips().first['total'], '0.00');
    expect(trips().first['count'], '0');
    expect(add(first, '499.90'), isNull);
    expect(add(first, '.10'), isNull);
    expect(trips().first['total'], '500.00');
    expect(trips().first['count'], '2');
    expect(data.save(document, 'trips', 0, {'state': 'Pending'}), isNull);
    final stamp = data.revision;
    expect(add(first, '501'), isNotNull);
    expect(data.save(document, 'legs', 1, {'cost': '1'}), isNotNull);
    final bulk = data.change(document, 'legs', {0: null, 1: null});
    expect(bulk.issue, isNotNull);
    expect(bulk.undo, isNull);
    expect(legs(), hasLength(3));
    expect(data.revision, stamp);
    expect(data.save(document, 'legs', 0, {'cost': '50'}), isNull);
    expect(trips().last['total'], '50.00');
    expect(data.change(document, 'trips', {1: null}).issue, isNull);
    expect(add(second, '501'), isNotNull);
    expect(data.change(document, 'legs', {0: null}).issue, contains('no longer available'));
  });
  test('return, correct, resubmit and route at the cent boundary with attributed history and replay', () {
    final manager = {...document, 'participant': 'manager', 'participantName': 'Manager'};
    final finance = {...document, 'participant': 'finance', 'participantName': 'Finance'};
    const decision = {
      'source': 'trips',
      'scope': 'row',
      'effect': 'set',
      'pair': 'none',
      'property': 'state',
      'historyTable': 'decisions',
      'historyParent': 'trip',
      'historyActor': 'actor',
      'historyResult': 'result',
      'historyReason': 'reason',
      'where': 'state',
      'matches': 'Pending',
      'availableTo': 'manager',
    };
    final submit = {
      ...decision,
      'availableTo': 'employee',
      'setValue': 'Pending',
      'matches': 'Draft|Returned',
      'countTable': 'legs',
      'countRelation': 'trip',
    };
    const sendBack = {...decision, 'setValue': 'Returned', 'reasonLabel': 'Reason'};
    const approve = {
      ...decision,
      'setValue': 'Approved',
      'andWhere': 'total',
      'andOperator': 'lte',
      'andMatches': '500',
    };
    final escalate = {...approve, 'setValue': 'Review', 'andOperator': 'gt'};
    final finish = {...decision, 'matches': 'Review', 'availableTo': 'finance', 'setValue': 'Approved'};
    expect(data.insert(document, 'trips', trip), isNull);
    expect(data.decide(document, submit, trips().single, ''), isNotNull);
    expect(add(trips().single, '300.01'), isNull);
    expect(add(trips().single, '199.99'), isNull);
    expect(data.decide(document, submit, trips().single, ''), isNull);
    final pending = trips().single;
    expect(includedRecord(approve, pending), isTrue);
    expect(data.decide(manager, escalate, pending, ''), isNotNull);
    expect(data.decide(manager, sendBack, pending, '  '), isNotNull);
    expect(data.decide(manager, sendBack, pending, 'Check fare'), isNull);
    expect(data.save(document, 'legs', 1, {'cost': '200'}), isNull);
    expect(data.decide(document, submit, trips().single, ''), isNull);
    expect(trips().single['total'], '500.01');
    expect(data.decide(manager, approve, pending, ''), isNotNull);
    expect(data.decide(manager, escalate, trips().single, ''), isNull);
    expect(data.decide(manager, finish, trips().single, ''), isNotNull);
    expect(data.decide(finance, finish, trips().single, ''), isNull);
    expect(trips().single['state'], 'Approved');
    final changes = data.reviewChanges(document);
    expect(changes.first['cells'], isNot(contains('count')));
    expect(changes.first['cells'], isNot(contains('total')));
    data.reset();
    data.restoreChanges(document, changes);
    expect(trips().single['total'], '500.01');
    expect(trips().single['count'], '2');
    expect(history().map((r) => r['actor']), ['Employee', 'Manager', 'Employee', 'Manager', 'Finance']);
    expect(history().map((r) => r['result']), ['Pending', 'Returned', 'Pending', 'Review', 'Approved']);
    expect(history()[1]['reason'], 'Check fare');
    expect(history().every((r) => r['trip'] == pending['@row']), isTrue);
    expect(data.reviewChanges(document), changes);
  });
  test('remaining capacity prevents overbooking and recovers after cancellation or undo', () {
    const classes = {
      'tables': [
        {
          'id': 'classes',
          'fields': [
            {'id': 'seats', 'type': 'number'},
            {
              'id': 'available',
              'type': 'number',
              'derived': {'kind': 'remaining', 'table': 'bookings', 'relation': 'class', 'capacity': 'seats'},
            },
          ],
          'rows': [],
        },
        {
          'id': 'bookings',
          'fields': [
            {
              'id': 'class',
              'type': 'text',
              'parentRule': {'table': 'classes', 'capacity': 'available'},
            },
            {'id': 'seat', 'type': 'text'},
          ],
          'rows': [],
        },
      ],
    };
    const book = {
      'source': 'bookings',
      'parentSource': 'classes',
      'parentKey': '@row',
      'relation': 'class',
      'writeMode': 'create',
    };
    PlaygroundRow course() => data.rows(classes, 'classes').single;
    expect(data.insert(classes, 'classes', {'seats': '1.5'}), isNotNull);
    expect(data.insert(classes, 'classes', {'seats': '1'}), isNull);
    final open = course();
    String? enroll() => data.insertRelated(classes, book, open, {'seat': 'A'});
    expect(enroll(), isNull);
    expect(course()['available'], '0');
    expect(enroll(), isNotNull);
    expect(data.save(classes, 'bookings', 0, {'seat': 'B'}), isNull);
    final cancel = data.change(classes, 'bookings', {0: null});
    expect(cancel.issue, isNull);
    expect(course()['available'], '1');
    expect(cancel.undo!(), isTrue);
    expect(course()['available'], '0');
    final cancelAgain = data.change(classes, 'bookings', {0: null});
    expect(enroll(), isNull);
    expect(cancelAgain.undo!(), isFalse);
    expect(course()['available'], '0');
    expect(data.rows(classes, 'bookings'), hasLength(1));
  });
}
