import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/stage.dart';

/// The heading that opens a section, at both levels, with each way its actions can show, and the
/// small label used inside a card. `data-state` of `disabled` makes the action unavailable; the
/// gallery holds `hovered`, `pressed` and `focused` itself.
///
/// Each header stands alone, so it keeps the air it owns above and below.
final Specimen specimen = Specimen(
  id: 'section-header',
  variants: const <String>[
    'see-all',
    'plain',
    'smaller',
    'icon-action',
    'menu',
    'sheet',
    'long-name',
    'in-a-card',
  ],
  captions: const <String, String>{
    'see-all': 'A page section with one action beside it.',
    'plain': 'A page section with only its name.',
    'smaller': 'A smaller heading inside a page section.',
    'icon-action': 'One action shown as an icon.',
    'menu': 'Two to four actions fold into a menu.',
    'sheet': 'Five or more, or one that removes, open a list from below.',
    'long-name': 'A long name wraps. The action stays on one line.',
    'in-a-card': 'Inside a card, a small label with its value.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the air the header owns, its row, the label, then the action and its pieces.
  parts: const <SpecimenPart>[
    (id: 'outer-spacing', label: 'Outer spacing'),
    (id: 'row', label: 'Row'),
    (id: 'label', label: 'Label'),
    (id: 'action-slot', label: 'Action'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'action-label', label: 'Action label'),
    (id: 'trailing-icon', label: 'Action arrow'),
    (id: 'action-icon', label: 'Action icon'),
    (id: 'trailing', label: 'Value'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(
      id: 'height',
      label: 'Height',
      part: 'row',
      token: 'affordance.touchTarget',
      // A wrapped name makes the row taller than its floor.
      variants: <String>['see-all', 'plain', 'smaller', 'icon-action', 'menu', 'sheet'],
    ),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Side padding',
      part: 'label',
      within: 'row',
      edge: MeasureEdge.start,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.inset(
      id: 'end-padding',
      label: 'Side padding',
      part: 'action-slot',
      within: 'row',
      edge: MeasureEdge.end,
      token: 'spacing.padScreen',
    ),
    const SpecimenMeasure.gap(
      id: 'gap',
      label: 'Gap',
      from: 'label',
      to: 'action-slot',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.inset(
      id: 'air-above-section',
      label: 'Air above',
      part: 'row',
      within: 'outer-spacing',
      edge: MeasureEdge.top,
      token: 'sectioned',
      variants: <String>['see-all', 'plain', 'menu', 'sheet'],
    ),
    const SpecimenMeasure.inset(
      id: 'air-above-group',
      label: 'Air above',
      part: 'row',
      within: 'outer-spacing',
      edge: MeasureEdge.top,
      token: 'grouped',
      variants: <String>['smaller', 'icon-action', 'long-name'],
    ),
    const SpecimenMeasure.inset(
      id: 'air-below',
      label: 'Air below',
      part: 'row',
      within: 'outer-spacing',
      edge: MeasureEdge.bottom,
      token: 'related',
    ),
    const SpecimenMeasure.height(
      id: 'tap-area',
      label: 'Tap area',
      part: 'action-slot',
      token: 'affordance.touchTarget',
    ),
    const SpecimenMeasure.inset(
      id: 'action-padding',
      label: 'Action padding',
      part: 'action-label',
      within: 'press-layer',
      edge: MeasureEdge.start,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.gap(
      id: 'arrow-gap',
      label: 'Gap',
      from: 'action-label',
      to: 'trailing-icon',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'action-icon', token: 'spacing.s5'),
    SpecimenMeasure.corner(
      id: 'wash-corner',
      label: 'Corner',
      part: 'press-layer',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.sm,
      token: 'radius.sm',
      // The icon actions wash in a circle; a corner figure would mislead there.
      variants: const <String>['see-all', 'smaller', 'long-name'],
    ),
    const SpecimenMeasure.gap(
      id: 'value-gap',
      label: 'Gap',
      from: 'label',
      to: 'trailing',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _variant(args.variant, disabled: args.state == 'disabled'),
);

/// The width of a phone screen: a header runs edge to edge and pads itself to the gutter.
const double _screenWidth = 360;

Widget _variant(String variant, {required bool disabled}) {
  final VoidCallback? on = disabled ? null : noop;
  final Widget header = switch (variant) {
    'plain' => const AuraSectionHeader(label: 'Your accounts', level: AuraSectionHeaderLevel.h2),
    'smaller' => AuraSectionHeader(
      label: 'Upcoming bills',
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(label: 'View all', trailingIcon: AuraIconName.chevron, onPressed: on),
        ],
      ),
    ),
    'icon-action' => AuraSectionHeader(
      label: 'Saved places',
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(
            label: 'Add a place',
            icon: AuraIconName.plus,
            singleStyle: AuraSectionHeaderSingleActionStyle.iconOnly,
            onPressed: on,
          ),
        ],
      ),
    ),
    'menu' => AuraSectionHeader(
      label: 'Documents',
      level: AuraSectionHeaderLevel.h2,
      actions: AuraSectionHeaderActions(
        menuSemanticLabel: 'Document actions',
        items: <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(label: 'Sort by date', icon: AuraIconName.filter, onPressed: noop),
          AuraSectionHeaderAction(label: 'Download all', icon: AuraIconName.download, onPressed: on),
          AuraSectionHeaderAction(label: 'Share folder', icon: AuraIconName.share, onPressed: noop),
        ],
      ),
    ),
    'sheet' => AuraSectionHeader(
      label: 'Payment cards',
      level: AuraSectionHeaderLevel.h2,
      actions: AuraSectionHeaderActions(
        menuSemanticLabel: 'Card actions',
        sheetTitle: 'Payment cards',
        items: <AuraSectionHeaderAction>[
          AuraSectionHeaderAction(label: 'Add a card', icon: AuraIconName.plus, onPressed: noop),
          AuraSectionHeaderAction(label: 'Set as default', icon: AuraIconName.check, onPressed: on),
          AuraSectionHeaderAction(
            label: 'Remove a card',
            icon: AuraIconName.close,
            destructive: true,
            onPressed: noop,
          ),
        ],
      ),
    ),
    'long-name' => AuraSectionHeader(
      label: 'Payments that go out on the first of every month',
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'Edit', onPressed: on)],
      ),
    ),
    'in-a-card' => const AuraSubsectionHeader(label: 'Spent this month', trailingText: '1,240.50'),
    _ => AuraSectionHeader(
      label: 'Recent activity',
      level: AuraSectionHeaderLevel.h2,
      actions: AuraSectionHeaderActions(
        items: <AuraSectionHeaderAction>[AuraSectionHeaderAction(label: 'See all', onPressed: on)],
      ),
    ),
  };
  // The small label belongs inside a card's padding, so it keeps its own width.
  return variant == 'in-a-card' ? header : SizedBox(width: _screenWidth, child: header);
}
