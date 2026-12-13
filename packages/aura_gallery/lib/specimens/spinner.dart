import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The size and stroke a button gives its spinner (button.md), and two larger pairs to show the
/// arc at other scales. The bare arc has no sizes of its own.
const double _small = 18;
const double _smallStroke = 2;
const double _medium = 32;
const double _mediumStroke = 3;
const double _large = 56;
const double _largeStroke = 4;

const List<String> _bare = <String>['small', 'medium', 'large', 'thick', 'accent', 'still'];

/// The bare arc as a button shows it, larger, thicker, in the accent colour and held still; then
/// the spinner on its own with its words, beside them and above them. The two on their own skip
/// their wait so the page never sits empty.
final Specimen specimen = Specimen(
  id: 'spinner',
  // The worded form leads: at the foot of a list it is the one that belongs there.
  variants: const <String>['with-words', 'words-under', ..._bare],
  labels: const <String, String>{
    'with-words': 'With words',
    'words-under': 'Words under it',
  },
  captions: const <String, String>{
    'small': 'The size inside a button.',
    'medium': 'For a row that is busy.',
    'large': 'At a larger size.',
    'thick': 'A heavier line, for a bigger arc.',
    'accent': 'In the colour of the active control.',
    'still': 'What it shows when motion is off.',
    'with-words': 'On its own, when a list loads more.',
    'words-under': 'On its own, when a whole area waits.',
  },
  parts: const <SpecimenPart>[(id: 'arc', label: 'Arc'), (id: 'label', label: 'Label')],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.width(id: 'size', label: 'Size', part: 'arc', variants: _bare),
    SpecimenMeasure.width(
      id: 'size-small',
      label: 'Size',
      part: 'arc',
      token: 'spacing.spinnerSm',
      variants: <String>['with-words'],
    ),
    SpecimenMeasure.width(
      id: 'size-medium',
      label: 'Size',
      part: 'arc',
      token: 'spacing.spinnerMd',
      variants: <String>['words-under'],
    ),
    SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'arc',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: <String>['with-words'],
    ),
    SpecimenMeasure.gap(
      id: 'gap-under',
      label: 'Gap',
      from: 'arc',
      to: 'label',
      axis: Axis.vertical,
      token: 'spacing.s2',
      variants: <String>['words-under'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final AuraColors colors = context.aura.colors;
    final Widget spinner = switch (args.variant) {
      'medium' => AuraSpinner(size: _medium, stroke: _mediumStroke, color: colors.ink.primary),
      'large' => AuraSpinner(size: _large, stroke: _mediumStroke, color: colors.ink.primary),
      'thick' => AuraSpinner(size: _large, stroke: _largeStroke, color: colors.ink.primary),
      'accent' => AuraSpinner(size: _medium, stroke: _mediumStroke, color: colors.wayfinding.active),
      'still' => AuraSpinner(size: _medium, stroke: _mediumStroke, color: colors.ink.primary),
      'with-words' => const AuraSpinner.status(label: 'Loading more', delay: Duration.zero),
      'words-under' => const AuraSpinner.status(
        label: 'Loading your schedule',
        size: AuraSpinnerSize.md,
        delay: Duration.zero,
      ),
      _ => AuraSpinner(size: _small, stroke: _smallStroke, color: colors.ink.primary),
    };
    if (args.variant != 'still') return spinner;
    // Held on its still frame, as reduced motion shows it.
    return MediaQuery(
      data: MediaQuery.of(context).copyWith(disableAnimations: true),
      child: spinner,
    );
  },
);
