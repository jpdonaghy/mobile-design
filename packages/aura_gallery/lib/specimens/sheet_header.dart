import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The top of a sheet in the forms a reader meets: a title alone, with a subtitle, a status, a
/// small label, a second action. `disabled` leaves Close visible but unavailable.
final Specimen specimen = Specimen(
  id: 'sheet-header',
  variants: const <String>[
    'title-only',
    'with-status',
    'with-kicker',
    'with-action',
    'kicker-accessory',
    'long-title',
  ],
  captions: const <String, String>{
    'title-only': 'A name and a way out.',
    'with-status': 'A subtitle and a worded status.',
    'with-kicker': 'A small label above the title.',
    'with-action': 'A second action beside Close.',
    'kicker-accessory': 'Small related state next to the label.',
    'long-title': 'A long title wraps and never runs under Close.',
  },
  states: const <SpecimenState>[(id: 'disabled', label: 'Disabled')],
  parts: const <SpecimenPart>[
    (id: 'identity', label: 'Identity'),
    (id: 'kicker-row', label: 'Kicker row'),
    (id: 'kicker', label: 'Kicker'),
    (id: 'kicker-accessory', label: 'Accessory'),
    (id: 'title', label: 'Title'),
    (id: 'supporting-row', label: 'Supporting row'),
    (id: 'subtitle', label: 'Subtitle'),
    (id: 'status-badge', label: 'Status badge'),
    (id: 'action', label: 'Action'),
    (id: 'close', label: 'Close'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(id: 'close-size', label: 'Close', part: 'close'),
    SpecimenMeasure.gap(
      id: 'close-gap',
      label: 'Gap',
      from: 'identity',
      to: 'close',
      axis: Axis.horizontal,
      token: 'spacing.s2',
      variants: <String>[
        'title-only',
        'with-status',
        'with-kicker',
        'kicker-accessory',
        'long-title',
      ],
    ),
    SpecimenMeasure.gap(
      id: 'action-gap',
      label: 'Gap',
      from: 'action',
      to: 'close',
      axis: Axis.horizontal,
      token: 'spacing.s1',
    ),
    SpecimenMeasure.gap(
      id: 'title-gap',
      label: 'Gap',
      from: 'title',
      to: 'subtitle',
      axis: Axis.vertical,
      token: 'spacing.s1',
      variants: <String>['with-status'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      SizedBox(width: 420, child: _header(args.variant, args.state == 'disabled' ? null : () {})),
);

Widget _header(String variant, VoidCallback? onClose) {
  const String close = 'Close details';
  return switch (variant) {
    'with-status' => AuraSheetHeader(
      title: 'Aug 17 – 21',
      subtitle: 'Time off',
      badgeLabel: 'Pending',
      closeSemanticLabel: close,
      onClose: onClose,
    ),
    'with-kicker' => AuraSheetHeader(
      kicker: 'Trip to Lisbon',
      title: 'Boarding passes',
      closeSemanticLabel: close,
      onClose: onClose,
    ),
    'with-action' => AuraSheetHeader(
      title: 'Receipt',
      subtitle: 'Harbour Cafe, 12 Oct',
      action: AuraButton.iconOnly(
        icon: AuraIconName.share,
        semanticsLabel: 'Share',
        size: AuraButtonSize.sm,
        onPressed: () {},
      ),
      closeSemanticLabel: close,
      onClose: onClose,
    ),
    'kicker-accessory' => AuraSheetHeader(
      kicker: 'Step 2 of 4',
      kickerAccessory: const AuraBadge(label: 'Draft', tone: AuraBadgeTone.info),
      title: 'Delivery address',
      closeSemanticLabel: close,
      onClose: onClose,
    ),
    'long-title' => AuraSheetHeader(
      title: 'Quarterly neighbourhood garden planning committee notes',
      subtitle: 'Shared with 12 people',
      closeSemanticLabel: close,
      onClose: onClose,
    ),
    _ => AuraSheetHeader(title: 'Shipping details', closeSemanticLabel: close, onClose: onClose),
  };
}
