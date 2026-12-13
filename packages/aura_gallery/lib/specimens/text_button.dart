import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The text button in its four weights, with icons, underlined, and as a round icon button.
/// `data-state` of `disabled` shows each that way; the gallery holds `hovered`, `pressed` and
/// `focused` itself.
final Specimen specimen = Specimen(
  id: 'text-button',
  variants: const <String>[
    'brand',
    'ink',
    'muted',
    'destructive',
    'with-icon',
    'underlined',
    'icon-only',
  ],
  captions: const <String, String>{
    'brand': 'The main plain action.',
    'ink': 'A quiet action beside text.',
    'muted': 'Small copy for a header.',
    'destructive': 'For removing or signing out.',
    'with-icon': 'A chevron says there is more.',
    'underlined': 'Reads as a link in a line of text.',
    'icon-only': 'A bare icon for a menu.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the press layer's wash lies over the content.
  parts: const <SpecimenPart>[
    (id: 'hit-area', label: 'Tap area'),
    (id: 'padded-content', label: 'Padded content'),
    (id: 'press-layer', label: 'Press wash'),
    (id: 'leading-icon', label: 'Leading icon'),
    (id: 'label', label: 'Label'),
    (id: 'trailing-icon', label: 'Trailing icon'),
    (id: 'icon', label: 'Icon'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'padded-content'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'padded-content',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'label',
      to: 'trailing-icon',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'trailing-icon-size', label: 'Icon', part: 'trailing-icon'),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'icon'),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'hit-area'),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      _button(args.variant, onPressed: args.state == 'disabled' ? null : () {}),
);

Widget _button(String variant, {required VoidCallback? onPressed}) => switch (variant) {
  'ink' => AuraTextButton(label: 'Skip', emphasis: AuraTextButtonEmphasis.ink, onPressed: onPressed),
  'muted' => AuraTextButton(label: 'Options', emphasis: AuraTextButtonEmphasis.muted, onPressed: onPressed),
  'destructive' => AuraTextButton(
    label: 'Sign out',
    emphasis: AuraTextButtonEmphasis.destructive,
    onPressed: onPressed,
  ),
  'with-icon' => AuraTextButton(label: 'See all', trailingIcon: AuraIconName.chevron, onPressed: onPressed),
  'underlined' => AuraTextButton(label: 'Terms of use', underline: true, onPressed: onPressed),
  'icon-only' => AuraTextButton.iconOnly(
    icon: AuraIconName.more,
    semanticsLabel: 'More options',
    onPressed: onPressed,
  ),
  _ => AuraTextButton(label: 'Edit', onPressed: onPressed),
};
