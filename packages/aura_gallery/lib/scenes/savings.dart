import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/scene.dart';

/// A task page that has slid up over the app: someone sets how much of each pay goes into
/// savings. It covers the app, so there is no navigation bar. The amount, the months it runs and
/// a few facts scroll; the footer holds the one button that saves.
final Scene scene = Scene(
  id: 'savings',
  name: 'Savings',
  slots: const <SceneSlotInfo>[
    (id: 'page', component: 'full-screen-modal'),
    (id: 'amount', component: 'fixed-percent-picker'),
    (id: 'months', component: 'range-picker'),
    (id: 'facts', component: 'section-header'),
    (id: 'fact', component: 'definition-row'),
    (id: 'footer', component: 'page-footer'),
    (id: 'save', component: 'button'),
  ],
  builder: (BuildContext context) => const _Savings(),
);

void _none() {}

void _moved((double, double) _) {}

void _typed(AuraAmountValue _) {}

String _month(double v) => _names[v.round() - 1];

const List<String> _names = <String>[
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec', //
];

class _Savings extends StatelessWidget {
  const _Savings();

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return SceneSlot(
      id: 'page',
      child: AuraFullScreenModal(
        title: 'Savings',
        closeSemanticLabel: 'Close',
        onClose: _none,
        body: <Widget>[
          Padding(
            padding: EdgeInsets.only(bottom: aura.spacing.s3),
            child: Text(
              'Set aside a share of every pay for the months you choose.',
              style: aura.typography.body(color: aura.colors.ink.secondary),
            ),
          ),
          const SceneSlot(
            id: 'amount',
            child: AuraField(
              label: 'Each pay',
              helpText: 'Currency: USD',
              child: AuraFixedPercentPicker(
                currencyCode: 'USD',
                value: AuraAmountValue(amount: 5, unit: AuraAmountUnit.percent),
                onChanged: _typed,
              ),
            ),
          ),
          Padding(
            padding: EdgeInsets.symmetric(vertical: aura.spacing.s4),
            child: SceneSlot(
              id: 'months',
              child: AuraRangePicker(
                label: 'Months',
                stops: <AuraRangeStop>[for (int m = 1; m <= 12; m++) AuraRangeStop(value: m.toDouble())],
                values: (3, 9),
                format: _month,
                startLabel: 'From',
                endLabel: 'Until',
                onChanged: _moved,
              ),
            ),
          ),
          AuraGroup(
            header: const SceneSlot(
              id: 'facts',
              child: AuraSectionHeader(label: 'What it adds up to'),
            ),
            children: <Widget>[
              Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: const <Widget>[
                  AuraDefinitionRow(term: 'One pay', value: '\$96.00'),
                  AuraDefinitionRow(term: 'Pays in all', value: '14'),
                  SceneSlot(
                    id: 'fact',
                    child: AuraDefinitionRow(term: 'Saved by September', value: '\$1,344.00', last: true),
                  ),
                ],
              ).fullBleed(),
            ],
          ).fullBleed(),
        ],
        footer: const SceneSlot(
          id: 'footer',
          child: AuraPageFooter(
            child: SceneSlot(
              id: 'save',
              child: AuraButton(label: 'Save', full: true, onPressed: _none),
            ),
          ),
        ),
      ),
    );
  }
}
