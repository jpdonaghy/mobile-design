import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The button in its four kinds, with an end icon, small, large, and as a round icon button.
/// `data-state` of `disabled` or `loading` shows each that way; the gallery holds `hovered`,
/// `pressed` and `focused` itself.
final Specimen specimen = Specimen(
  id: 'button',
  variants: const <String>[
    'primary',
    'inverse',
    'ghost',
    'destructive',
    'with-icon',
    'small',
    'large',
    'icon-only',
  ],
  captions: const <String, String>{
    'primary': 'The main action on a screen.',
    'inverse': 'An action inside a coloured block.',
    'ghost': 'A second action, with less weight.',
    'destructive': 'For an action that deletes or discards.',
    'with-icon': 'When an icon helps show where it leads.',
    'small': 'Where room is tight.',
    'large': 'For the main outcome of a flow.',
    'icon-only': 'A toolbar action clear from its icon.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
    (id: 'loading', label: 'Loading'),
  ],
  // Back to front: the press layer's fill and washes lie over the container.
  parts: const <SpecimenPart>[
    (id: 'hit-area', label: 'Tap area'),
    (id: 'container', label: 'Container'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'label', label: 'Label'),
    (id: 'end-icon', label: 'End icon'),
    (id: 'icon', label: 'Icon'),
    (id: 'spinner', label: 'Spinner'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'container'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'container',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'label',
      to: 'end-icon',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.width(id: 'end-icon-size', label: 'Icon', part: 'end-icon'),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'icon'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
      // The icon-only button is a circle; a corner figure would mislead there.
      variants: const <String>['primary', 'inverse', 'ghost', 'destructive', 'with-icon', 'small', 'large'],
    ),
    const SpecimenMeasure.height(id: 'tap-area', label: 'Tap area', part: 'hit-area'),
  ],
  // The gallery centres the button in its view and hands it loose constraints, so it keeps its
  // natural size.
  builder: (BuildContext context, SpecimenArgs args) => _button(
    args.variant,
    onPressed: args.state == 'disabled' ? null : () {},
    loading: args.state == 'loading',
  ),
);

Widget _button(String variant, {required VoidCallback? onPressed, required bool loading}) =>
    switch (variant) {
      'inverse' => AuraButton(
        label: 'Get started',
        variant: AuraButtonVariant.inverse,
        loading: loading,
        onPressed: onPressed,
      ),
      'ghost' => AuraButton(
        label: 'Save draft',
        variant: AuraButtonVariant.ghost,
        loading: loading,
        onPressed: onPressed,
      ),
      'destructive' => AuraButton(
        label: 'Delete account',
        variant: AuraButtonVariant.destructive,
        loading: loading,
        onPressed: onPressed,
      ),
      'with-icon' => AuraButton(
        label: 'Continue',
        icon: AuraIconName.arrowRight,
        loading: loading,
        onPressed: onPressed,
      ),
      'small' => AuraButton(label: 'Apply', size: AuraButtonSize.sm, loading: loading, onPressed: onPressed),
      'large' => AuraButton(
        label: 'Place order',
        size: AuraButtonSize.lg,
        loading: loading,
        onPressed: onPressed,
      ),
      'icon-only' => AuraButton.iconOnly(
        icon: AuraIconName.share,
        semanticsLabel: 'Share',
        loading: loading,
        onPressed: onPressed,
      ),
      _ => AuraButton(label: 'Save changes', loading: loading, onPressed: onPressed),
    };
