import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The footer alone, in the forms it takes. `data-state` of `disabled` shows the action
/// unavailable; the gallery holds `hovered`, `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'section-footer',
  variants: const <String>['action', 'with-icon', 'with-metadata', 'long-metadata'],
  captions: const <String, String>{
    'action': 'One action to finish a module.',
    'with-icon': 'An icon shows what the action does.',
    'with-metadata': 'A short note sits at the end.',
    'long-metadata': 'When the note does not fit, it moves below.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'action', label: 'Action'),
    (id: 'hit-area', label: 'Tap area'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'leading-icon', label: 'Icon'),
    (id: 'label', label: 'Label'),
    (id: 'trailing-metadata', label: 'Trailing metadata'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Gap',
      from: 'leading-icon',
      to: 'label',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'leading-icon'),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'hit-area'),
  ],
  builder: (BuildContext context, SpecimenArgs args) {
    final VoidCallback? tap = args.state == 'disabled' ? null : () {};
    final Widget footer = switch (args.variant) {
      'with-icon' => AuraSectionFooter(
        label: 'Download statement',
        leadingIcon: AuraIconName.download,
        onPressed: tap,
      ),
      'with-metadata' => AuraSectionFooter(
        label: 'Download statement',
        leadingIcon: AuraIconName.download,
        trailingMetadata: 'PDF',
        onPressed: tap,
      ),
      'long-metadata' => AuraSectionFooter(
        label: 'Download statement',
        leadingIcon: AuraIconName.download,
        trailingMetadata: 'PDF, 2.4 MB',
        onPressed: tap,
      ),
      _ => AuraSectionFooter(label: 'See all activity', onPressed: tap),
    };
    // A section's width, so the end note has an end to sit at.
    return SizedBox(width: args.variant == 'long-metadata' ? 220 : 320, child: footer);
  },
);
