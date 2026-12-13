import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The toast as drawn: the quiet default, each tone, with Undo, with a close X, as one button,
/// and without a glyph. `data-state` of `working` swaps the glyph for a spinner, cross-fading as
/// it would in an app; the gallery holds `hovered`, `pressed` and `focused` itself. Placing,
/// stacking and timing belong to the app's overlay. In a scene's overlay it rests where that
/// overlay puts it: at the foot of the screen, above the navigation bar, with no scrim.
final Specimen specimen = Specimen(
  id: 'toast',
  variants: const <String>[
    'neutral',
    'success',
    'with-action',
    'with-close',
    'danger',
    'warning',
    'tappable',
    'no-icon',
  ],
  captions: const <String, String>{
    'neutral': 'Says that something just happened.',
    'success': 'Work that finished well.',
    'with-action': 'Offers a moment to undo.',
    'with-close': 'Stays until it is closed.',
    'danger': 'Work that failed, with a way to retry.',
    'warning': 'Something to keep an eye on.',
    'tappable': 'The whole message opens more.',
    'no-icon': 'Words alone, when they say enough.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
    (id: 'working', label: 'Working'),
  ],
  // Back to front: the pill, the press layers and rings over it, then what sits on it.
  parts: const <SpecimenPart>[
    (id: 'pill-surface', label: 'Pill'),
    (id: 'press-layer', label: 'Press layer'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'leading-glyph', label: 'Glyph'),
    (id: 'message', label: 'Message'),
    (id: 'action-pill', label: 'Action'),
    (id: 'close', label: 'Close'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'pill-surface'),
    const SpecimenMeasure.inset(
      id: 'side-padding',
      label: 'Padding',
      part: 'leading-glyph',
      within: 'pill-surface',
      edge: MeasureEdge.start,
      token: 'spacing.s4',
    ),
    const SpecimenMeasure.inset(
      id: 'top-padding',
      label: 'Padding',
      part: 'message',
      within: 'pill-surface',
      edge: MeasureEdge.top,
      token: 'spacing.s3',
      variants: <String>['neutral', 'success', 'warning', 'no-icon'],
    ),
    const SpecimenMeasure.width(id: 'glyph-size', label: 'Glyph', part: 'leading-glyph'),
    const SpecimenMeasure.gap(
      id: 'glyph-gap',
      label: 'Gap',
      from: 'leading-glyph',
      to: 'message',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.gap(
      id: 'action-gap',
      label: 'Gap',
      from: 'message',
      to: 'action-pill',
      axis: Axis.horizontal,
      token: 'spacing.s3',
    ),
    const SpecimenMeasure.height(id: 'action-height', label: 'Action', part: 'action-pill'),
    const SpecimenMeasure.gap(
      id: 'close-gap',
      label: 'Gap',
      from: 'message',
      to: 'close',
      axis: Axis.horizontal,
      token: 'spacing.s2',
    ),
    const SpecimenMeasure.width(
      id: 'close-target',
      label: 'Close',
      part: 'close',
      token: 'affordance.touchTarget',
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'pill-surface',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
  ],
  // A toast is as wide as the screen less 16 a side; the gallery gives it a phone's width.
  builder: (BuildContext context, SpecimenArgs args) {
    final Widget toast = _toast(args.variant, working: args.state == 'working');
    return args.slot == Scene.overlay ? _Resting(toast: toast) : SizedBox(width: 360, child: toast);
  },
);

/// The toast where the app's overlay rests it (toast.md, Placement and clearance): 16 in from
/// each side, 8 above what covers the screen's foot, here the scene's navigation bar.
class _Resting extends StatelessWidget {
  const _Resting({required this.toast});

  final Widget toast;

  @override
  Widget build(BuildContext context) {
    final AuraSpacing spacing = context.aura.spacing;
    final MediaQueryData media = MediaQuery.of(context);
    final double base = math.max(Scene.footOf(context), media.viewInsets.bottom + media.padding.bottom);
    return Stack(
      children: <Widget>[
        PositionedDirectional(start: spacing.s4, end: spacing.s4, bottom: base + spacing.s2, child: toast),
      ],
    );
  }
}

Widget _toast(String variant, {required bool working}) => switch (variant) {
  'success' => AuraToast(tone: AuraBannerTone.success, message: 'Punched out · 8h 12m', working: working),
  'with-action' => AuraToast(message: 'Shift removed', actionLabel: 'Undo', onAction: noop, working: working),
  'with-close' => AuraToast(
    tone: AuraBannerTone.info,
    message: 'Your request was sent to your manager',
    showClose: true,
    closeSemanticLabel: 'Close',
    onClose: noop,
    working: working,
  ),
  'danger' => AuraToast(
    tone: AuraBannerTone.danger,
    message: 'Couldn\'t save your note',
    actionLabel: 'Retry',
    onAction: noop,
    working: working,
  ),
  'warning' => AuraToast(
    tone: AuraBannerTone.warning,
    message: 'You\'re offline. Changes will sync later.',
    working: working,
  ),
  'tappable' => AuraToast(
    tone: AuraBannerTone.brand,
    message: 'Your schedule for next week is ready',
    onTap: noop,
    semanticLabel: 'Open next week\'s schedule',
    working: working,
  ),
  'no-icon' => AuraToast(message: 'Copied', hideIcon: true, working: working),
  _ => AuraToast(message: 'Link copied', working: working),
};
