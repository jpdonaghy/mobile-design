import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The two marks in every state they have: a row each for enabled, in error and disabled; the box
/// off, on and mixed in it, the circle off and on. Neither takes a tap: the row round a mark does.
final Specimen specimen = Specimen(
  id: 'selection-mark',
  variants: const <String>['box', 'radio'],
  labels: const <String, String>{'radio': 'Circle'},
  captions: const <String, String>{
    'box': 'For a row that can be ticked on and off.',
    'radio': 'For the one row picked from a set.',
  },
  // Back to front.
  parts: const <SpecimenPart>[(id: 'indicator', label: 'Outline'), (id: 'check', label: 'Check')],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.width(id: 'side', label: 'Side', part: 'indicator', token: 'spacing.s5 + s1/2'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final double gap = context.aura.spacing.s4;
    final bool box = args.variant != 'radio';
    Widget mark(AuraSelectionMarkValue value, {required bool enabled, required bool error}) => box
        ? AuraSelectionMark.box(value: value, enabled: enabled, error: error, glyphPart: 'check')
        : AuraSelectionMark.radio(selected: value == AuraSelectionMarkValue.on, enabled: enabled, error: error);
    final List<AuraSelectionMarkValue> values = box
        ? AuraSelectionMarkValue.values
        : const <AuraSelectionMarkValue>[AuraSelectionMarkValue.off, AuraSelectionMarkValue.on];
    return Column(
      mainAxisSize: MainAxisSize.min,
      spacing: gap,
      children: <Widget>[
        for (final (bool enabled, bool error) in <(bool, bool)>[(true, false), (true, true), (false, false)])
          Row(
            mainAxisSize: MainAxisSize.min,
            spacing: gap,
            children: <Widget>[
              for (final AuraSelectionMarkValue value in values) mark(value, enabled: enabled, error: error),
            ],
          ),
      ],
    );
  },
);
