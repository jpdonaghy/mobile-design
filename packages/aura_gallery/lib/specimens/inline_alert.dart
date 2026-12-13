import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The inline alert as a field note, in its tones, with a link, and as a snapshot line. It has no
/// states of its own: its link is a pressable.
final Specimen specimen = Specimen(
  id: 'inline-alert',
  variants: const <String>[
    'field',
    'success',
    'warning',
    'danger',
    'neutral',
    'with-link',
    'link-below',
    'snapshot',
  ],
  captions: const <String, String>{
    'field': 'A note under a field.',
    'success': 'Something worked.',
    'warning': 'Something needs a look.',
    'danger': 'Something is wrong.',
    'neutral': 'Context, no urgency.',
    'with-link': 'A link on the same line.',
    'link-below': 'A long note puts the link below.',
    'snapshot': 'One strong line under a figure.',
  },
  parts: const <SpecimenPart>[
    (id: 'icon', label: 'Icon'),
    (id: 'message', label: 'Message'),
    (id: 'link', label: 'Link'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Gap',
      from: 'icon',
      to: 'message',
      axis: Axis.horizontal,
    ),
    SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'icon'),
    SpecimenMeasure.gap(
      id: 'link-gap',
      label: 'Gap',
      from: 'message',
      to: 'link',
      axis: Axis.horizontal,
      token: 'spacing.s1',
      variants: <String>['with-link'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 320,
    child: _alert(args.variant),
  ),
);

Widget _alert(String variant) => switch (variant) {
  'success' => const AuraInlineAlert(tone: AuraBannerTone.success, message: 'Email address confirmed.'),
  'warning' => const AuraInlineAlert(tone: AuraBannerTone.warning, message: 'Changes take effect on Monday.'),
  'danger' => const AuraInlineAlert(tone: AuraBannerTone.danger, message: 'Enter a number from 1 to 40.'),
  'neutral' => const AuraInlineAlert(tone: AuraBannerTone.neutral, message: 'Only you can see this.'),
  'with-link' => AuraInlineAlert(
    tone: AuraBannerTone.warning,
    message: "2 timecards couldn't load.",
    actionLabel: 'Retry',
    onAction: () {},
  ),
  'link-below' => AuraInlineAlert(
    tone: AuraBannerTone.danger,
    message: "The list couldn't load. Check your connection.",
    actionLabel: 'Try again',
    onAction: () {},
  ),
  'snapshot' => const AuraInlineAlert(
    variant: AuraInlineAlertVariant.snapshot,
    tone: AuraBannerTone.warning,
    message: 'Time-off request pending',
  ),
  _ => const AuraInlineAlert(message: 'Use the name on your card.'),
};
