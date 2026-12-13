import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The banner in its five tones, with a link, with a dismiss button, as a safety alert and as a
/// sheet note. It has no states of its own to hold: its link and dismiss button are pressables.
final Specimen specimen = Specimen(
  id: 'banner',
  variants: const <String>[
    'info',
    'success',
    'warning',
    'danger',
    'neutral',
    'with-link',
    'safety-alert',
    'sheet-note',
  ],
  captions: const <String, String>{
    'info': 'Something people should know.',
    'success': 'A problem has cleared.',
    'warning': 'Something needs attention soon.',
    'danger': 'Something is wrong.',
    'neutral': 'Context, like acting for someone.',
    'with-link': 'A link names the fix.',
    'safety-alert': 'Read out at once.',
    'sheet-note': 'A short note inside a sheet.',
  },
  // Back to front: the container, then what sits on it.
  parts: const <SpecimenPart>[
    (id: 'container', label: 'Container'),
    (id: 'leading-icon', label: 'Icon'),
    (id: 'text-column', label: 'Text'),
    (id: 'title', label: 'Title'),
    (id: 'updated', label: 'Updated'),
    (id: 'message', label: 'Message'),
    (id: 'action-link', label: 'Link'),
    (id: 'dismiss-button', label: 'Dismiss'),
  ],
  measures: <SpecimenMeasure>[
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.md,
      token: 'radius.md',
    ),
    const SpecimenMeasure.inset(
      id: 'start-padding',
      label: 'Padding',
      part: 'leading-icon',
      within: 'container',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Padding',
      part: 'leading-icon',
      within: 'container',
      edge: MeasureEdge.top,
    ),
    const SpecimenMeasure.width(id: 'icon-size', label: 'Icon', part: 'leading-icon'),
    const SpecimenMeasure.gap(
      id: 'icon-gap',
      label: 'Gap',
      from: 'leading-icon',
      to: 'text-column',
      axis: Axis.horizontal,
    ),
    const SpecimenMeasure.gap(
      id: 'link-gap',
      label: 'Gap',
      from: 'message',
      to: 'action-link',
      axis: Axis.vertical,
      token: 'spacing.s1',
      variants: <String>['with-link', 'safety-alert'],
    ),
    const SpecimenMeasure.width(
      id: 'dismiss-size',
      label: 'Dismiss',
      part: 'dismiss-button',
      variants: <String>['danger', 'safety-alert', 'sheet-note'],
    ),
  ],
  // The gallery centres the banner and gives it a width.
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 420,
    child: _banner(args.variant),
  ),
);

Widget _banner(String variant) => switch (variant) {
  'success' => AuraBanner(
    tone: AuraBannerTone.success,
    title: 'Payments are back',
    message: 'Everything is running as usual.',
  ),
  'warning' => AuraBanner(
    tone: AuraBannerTone.warning,
    title: 'Planned work tonight',
    message: 'Some pages may be slow between 10 and 11.',
  ),
  'danger' => AuraBanner(
    tone: AuraBannerTone.danger,
    title: 'Payment failed',
    message: 'Your card was declined.',
    onDismiss: () {},
  ),
  'neutral' => AuraBanner(
    tone: AuraBannerTone.neutral,
    title: 'Viewing as Maria Lopez',
    message: 'Changes you make are saved to her account.',
  ),
  'with-link' => AuraBanner(
    title: 'You are offline',
    message: 'Changes are saved on this device for now.',
    actionLabel: 'Switch back',
    onAction: () {},
  ),
  'safety-alert' => AuraBanner(
    tone: AuraBannerTone.danger,
    level: AuraBannerLevel.high,
    icon: AuraIconName.alert,
    title: 'Earthquake reported nearby',
    updated: 'Updated 2 min ago',
    message: 'Are you safe? Follow local guidance and check in with your manager.',
    actionLabel: 'Check in',
    onAction: () {},
    onDismiss: () {},
    dismissSemanticLabel: 'Dismiss',
  ),
  'sheet-note' => AuraBanner.sheetBody(
    tone: AuraBannerTone.danger,
    message: 'The request could not be loaded. Try again later.',
    onDismiss: () {},
    dismissSemanticLabel: 'Dismiss',
  ),
  _ => AuraBanner(
    title: 'New terms from March 1',
    message: 'Read what changes before you continue.',
  ),
};
