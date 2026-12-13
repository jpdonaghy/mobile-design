import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';
import '../src/scene.dart';
import '../src/stage.dart';

/// The dialog's container, as a reader meets it: a neutral question, a destructive one, one with
/// no message, and the stacked actions. The scrim and the route belong to the app; the gallery
/// holds `hovered`, `pressed` and `focused` itself. In a scene's overlay it stands open in the
/// middle of the screen on its scrim, as it rests.
final Specimen specimen = Specimen(
  id: 'confirm-dialog',
  variants: const <String>['neutral', 'destructive', 'no-message', 'stacked'],
  captions: const <String, String>{
    'neutral': 'A question with two plain answers.',
    'destructive': 'The red button deletes or discards.',
    'no-message': 'The question alone, when it says enough.',
    'stacked': 'The answers stack when the labels are long.',
  },
  states: const <SpecimenState>[
    (id: 'hovered', label: 'Hover'),
    (id: 'pressed', label: 'Pressed'),
    (id: 'focused', label: 'Focused'),
  ],
  // Back to front.
  parts: const <SpecimenPart>[
    (id: 'container', label: 'Container'),
    (id: 'title', label: 'Title'),
    (id: 'message', label: 'Message'),
    (id: 'actions', label: 'Actions'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.inset(
      id: 'padding',
      label: 'Padding',
      part: 'title',
      within: 'container',
      edge: MeasureEdge.start,
      token: 'spacing.s6',
    ),
    const SpecimenMeasure.gap(
      id: 'message-gap',
      label: 'Gap',
      from: 'title',
      to: 'message',
      axis: Axis.vertical,
      token: 'spacing.s2',
      variants: <String>['neutral', 'destructive', 'stacked'],
    ),
    const SpecimenMeasure.gap(
      id: 'actions-gap',
      label: 'Gap',
      from: 'message',
      to: 'actions',
      axis: Axis.vertical,
      token: 'spacing.s6',
      variants: <String>['neutral', 'destructive', 'stacked'],
    ),
    const SpecimenMeasure.width(id: 'width', label: 'Width', part: 'container'),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'container',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) =>
      args.slot == Scene.overlay ? _Open(dialog: _dialog(args.variant)) : _dialog(args.variant),
);

/// The dialog open over the screen, as its route lays it out at rest: the scrim, and the dialog
/// in the middle, kept `s6` from the screen's safe edges.
class _Open extends StatelessWidget {
  const _Open({required this.dialog});

  final Widget dialog;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        ColoredBox(color: AuraConfirmDialog.scrimColor(context)),
        SafeArea(
          child: Padding(
            padding: EdgeInsets.all(aura.spacing.s6),
            child: Center(child: dialog),
          ),
        ),
      ],
    );
  }
}

Widget _dialog(String variant) => switch (variant) {
  'destructive' => const AuraConfirmDialog(
    title: 'Discard this request?',
    message: 'The dates and note you entered won\'t be saved.',
    confirmLabel: 'Discard',
    cancelLabel: 'Keep editing',
    tone: AuraConfirmDialogTone.destructive,
    onConfirm: noop,
    onCancel: noop,
  ),
  'no-message' => const AuraConfirmDialog(
    title: 'Sign out?',
    confirmLabel: 'Sign out',
    cancelLabel: 'Stay',
    onConfirm: noop,
    onCancel: noop,
  ),
  'stacked' => const AuraConfirmDialog(
    title: 'Withdraw this request?',
    message: 'Your manager will be told it was withdrawn.',
    confirmLabel: 'Withdraw request',
    cancelLabel: 'Keep it open',
    actionLayout: AuraConfirmDialogActionLayout.stacked,
    onConfirm: noop,
    onCancel: noop,
  ),
  _ => const AuraConfirmDialog(
    title: 'Save your changes?',
    message: 'Your edits to this booking will replace the old ones.',
    confirmLabel: 'Save',
    cancelLabel: 'Not now',
    onConfirm: noop,
    onCancel: noop,
  ),
};
