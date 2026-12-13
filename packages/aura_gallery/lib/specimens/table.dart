import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

const List<AuraTableColumn> _columns = <AuraTableColumn>[
  AuraTableColumn(key: 'date', label: 'Date'),
  AuraTableColumn(key: 'desc', label: 'Description'),
  AuraTableColumn(key: 'amt', label: 'Amount', align: AuraTableAlign.end, mono: true),
];

const List<Map<String, String>> _rows = <Map<String, String>>[
  {'date': 'May 12', 'desc': 'Direct deposit', 'amt': r'$3,737.00'},
  {'date': 'May 14', 'desc': 'Groceries', 'amt': r'$84.15'},
  {'date': 'May 19', 'desc': 'Transit pass', 'amt': r'$127.00'},
  {'date': 'May 28', 'desc': 'Refund', 'amt': r'$1,016.40'},
];

/// The table as a ledger: comfortable rows, tight rows, and a total. It runs the width it is
/// given, so the specimen hands it a screen's width.
final Specimen specimen = Specimen(
  id: 'table',
  variants: const <String>['default', 'dense', 'total', 'centred'],
  captions: const <String, String>{
    'default': 'Records in even columns.',
    'dense': 'Tighter rows for long lists.',
    'total': 'A ledger that adds up.',
    'centred': 'Columns can sit in the middle.',
  },
  states: const <SpecimenState>[],
  parts: const <SpecimenPart>[
    (id: 'header-row', label: 'Header row'),
    (id: 'header-hairline', label: 'Header line'),
    (id: 'body-row', label: 'Row'),
    (id: 'row-hairline', label: 'Row line'),
    (id: 'total-rule', label: 'Total rule'),
    (id: 'total-row', label: 'Total row'),
    (id: 'closing-hairline', label: 'Closing line'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'row-height', label: 'Row height', part: 'body-row'),
    SpecimenMeasure.height(id: 'hairline', label: 'Line', part: 'row-hairline'),
    SpecimenMeasure.height(id: 'total-rule-height', label: 'Total rule', part: 'total-rule'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 390,
    child: switch (args.variant) {
      'dense' => const AuraTable(columns: _columns, rows: _rows, dense: true),
      'total' => const AuraTable(
        columns: _columns,
        rows: _rows,
        total: {'date': '', 'desc': 'Total', 'amt': r'$5,000.55'},
      ),
      'centred' => const AuraTable(
        columns: <AuraTableColumn>[
          AuraTableColumn(key: 'date', label: 'Date'),
          AuraTableColumn(key: 'desc', label: 'Description', align: AuraTableAlign.center),
          AuraTableColumn(key: 'amt', label: 'Amount', align: AuraTableAlign.end, mono: true),
        ],
        rows: _rows,
      ),
      _ => const AuraTable(columns: _columns, rows: _rows),
    },
  ),
);
