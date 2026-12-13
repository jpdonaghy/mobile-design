import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The sizes and widths the spec previews (progress-ring.md, Sizes).
const double _medium = 120;
const double _small = 80;
const double _smallThickness = 8;

Widget _readout(AuraThemeData aura, String number, String caption) => Column(
  mainAxisSize: MainAxisSize.min,
  children: <Widget>[
    Text(number, style: aura.typography.title(color: aura.colors.ink.primary)),
    Text(caption, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
  ],
);

final Specimen specimen = Specimen(
  id: 'progress-ring',
  variants: const <String>['default', 'medium', 'small', 'empty', 'full', 'neutral', 'positive', 'warning', 'negative'],
  captions: const <String, String>{
    'default': 'One goal, one number in the middle.',
    'medium': 'A smaller ring with a short caption.',
    'small': 'A thin ring with no text.',
    'empty': 'Nothing done yet.',
    'full': 'The goal is met.',
    'neutral': 'A quiet amount with no good or bad.',
    'positive': 'Done, and that is good news.',
    'warning': 'Close to the limit.',
    'negative': 'Over the limit.',
  },
  parts: const <SpecimenPart>[
    (id: 'track', label: 'Track'),
    (id: 'progress-arc', label: 'Arc'),
    (id: 'center-slot', label: 'Centre'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.width(id: 'size', label: 'Size', part: 'track'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final AuraThemeData aura = context.aura;
    Widget toned(AuraProgressTone tone, double value, String caption) => AuraProgressRing(
      value: value,
      tone: tone,
      semanticLabel: 'Savings goal',
      child: _readout(aura, '${value.round()}%', caption),
    );
    return switch (args.variant) {
      'medium' => AuraProgressRing(
        value: 73,
        size: _medium,
        semanticLabel: 'Course progress',
        child: _readout(aura, '73%', 'on track'),
      ),
      'small' => const AuraProgressRing(
        value: 73,
        size: _small,
        thickness: _smallThickness,
        semanticLabel: 'Upload progress',
      ),
      'empty' => AuraProgressRing(
        value: 0,
        semanticLabel: 'Savings goal',
        child: _readout(aura, '0%', 'not started'),
      ),
      'full' => AuraProgressRing(
        value: 100,
        semanticLabel: 'Savings goal',
        child: _readout(aura, '100%', 'done'),
      ),
      'neutral' => toned(AuraProgressTone.neutral, 45, 'saved'),
      'positive' => toned(AuraProgressTone.positive, 100, 'done'),
      'warning' => toned(AuraProgressTone.warning, 88, 'nearly full'),
      'negative' => toned(AuraProgressTone.negative, 100, 'over'),
      _ => AuraProgressRing(
        value: 73,
        semanticLabel: 'Savings goal',
        child: _readout(aura, '73%', 'on track'),
      ),
    };
  },
);
