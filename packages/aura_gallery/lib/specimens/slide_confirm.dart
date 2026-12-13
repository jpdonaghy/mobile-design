import 'dart:async';

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The slide confirm in its two tones and with a warning. At rest it is live: slide it across and
/// it sends, settles as recorded, then resets for another go. `data-state` of `processing`,
/// `success`, `failure` or `disabled` holds it in that phase; the gallery holds `focused` itself.
final Specimen specimen = Specimen(
  id: 'slide-confirm',
  variants: const <String>['brand', 'danger', 'with-warning'],
  captions: const <String, String>{
    'brand': 'Slide across to confirm something that counts.',
    'danger': 'For removing something for good.',
    'with-warning': 'With a note to read before sliding.',
  },
  states: const <SpecimenState>[
    (id: 'focused', label: 'Focused'),
    (id: 'processing', label: 'Sending'),
    (id: 'success', label: 'Done'),
    (id: 'failure', label: 'Failed'),
    (id: 'disabled', label: 'Disabled'),
  ],
  // Back to front: the ring lies over the track; the label and the thumb sit inside it.
  parts: const <SpecimenPart>[
    (id: 'warning', label: 'Warning'),
    (id: 'track', label: 'Track'),
    (id: 'focus-ring', label: 'Focus ring'),
    (id: 'label', label: 'Label'),
    (id: 'thumb', label: 'Thumb'),
    (id: 'glyph', label: 'Glyph'),
    (id: 'spinner', label: 'Spinner'),
    (id: 'record-caption', label: 'Caption'),
  ],
  measures: <SpecimenMeasure>[
    const SpecimenMeasure.height(id: 'height', label: 'Height', part: 'track'),
    const SpecimenMeasure.width(id: 'thumb-size', label: 'Thumb', part: 'thumb'),
    const SpecimenMeasure.inset(
      id: 'thumb-inset',
      label: 'Thumb inset',
      part: 'thumb',
      within: 'track',
      edge: MeasureEdge.top,
    ),
    const SpecimenMeasure.inset(
      id: 'label-room',
      label: 'Label padding',
      part: 'label',
      within: 'track',
      edge: MeasureEdge.start,
    ),
    const SpecimenMeasure.width(id: 'glyph-size', label: 'Glyph', part: 'glyph'),
    const SpecimenMeasure.width(id: 'spinner-size', label: 'Spinner', part: 'spinner', token: 'spacing.s5'),
    const SpecimenMeasure.gap(
      id: 'caption-gap',
      label: 'Gap',
      from: 'track',
      to: 'record-caption',
      axis: Axis.vertical,
    ),
    const SpecimenMeasure.gap(
      id: 'warning-gap',
      label: 'Gap',
      from: 'warning',
      to: 'track',
      axis: Axis.vertical,
    ),
    SpecimenMeasure.corner(
      id: 'corner',
      label: 'Corner',
      part: 'track',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.pill,
      token: 'radius.pill',
    ),
  ],
  // It fills its parent's width, so the specimen gives it a phone's.
  builder: (BuildContext context, SpecimenArgs args) => SizedBox(
    width: 360,
    child: _Demo(variant: args.variant, state: args.state),
  ),
);

/// How long the pretend round trip takes, and how long "recorded" stays before it resets.
const Duration _sending = Duration(milliseconds: 1400);
const Duration _showing = Duration(milliseconds: 2600);

class _Demo extends StatefulWidget {
  const _Demo({required this.variant, required this.state});

  final String variant;
  final String? state;

  @override
  State<_Demo> createState() => _DemoState();
}

class _DemoState extends State<_Demo> {
  AuraPunchCommitPhase _phase = AuraPunchCommitPhase.ready;

  /// A new round is a new action, which resets the control.
  int _round = 0;
  Timer? _timer;

  @override
  void didUpdateWidget(_Demo oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.variant != widget.variant || oldWidget.state != widget.state) _restart();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _restart() {
    _timer?.cancel();
    _phase = AuraPunchCommitPhase.ready;
    _round++;
  }

  void _confirm(int _) {
    setState(() => _phase = AuraPunchCommitPhase.submitting);
    _timer = Timer(_sending, () {
      if (!mounted) return;
      setState(() => _phase = AuraPunchCommitPhase.success);
      _timer = Timer(_showing, () {
        if (mounted) setState(_restart);
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final AuraPunchCommitPhase phase = switch (widget.state) {
      'processing' => AuraPunchCommitPhase.submitting,
      'success' => AuraPunchCommitPhase.success,
      'failure' => AuraPunchCommitPhase.failure,
      _ => _phase,
    };
    return AuraSlideConfirm<int>(
      model: _model(widget.variant, phase, _round),
      onConfirm: widget.state == 'disabled' ? null : _confirm,
    );
  }
}

AuraSlideConfirmModel<int> _model(String variant, AuraPunchCommitPhase phase, int round) => switch (variant) {
  'danger' => AuraSlideConfirmModel<int>(
    value: round,
    slideLabel: 'Slide to delete entry',
    recordLabel: 'Removes 8 hours from Tuesday',
    confirmationLabel: 'Removed 8 hours from Tuesday',
    processingLabel: 'Deleting',
    semanticLabel: "Delete Tuesday's entry",
    tone: AuraSlideConfirmTone.danger,
    phase: phase,
  ),
  'with-warning' => AuraSlideConfirmModel<int>(
    value: round,
    slideLabel: 'Slide to clock in',
    recordLabel: 'Records 8:48 AM',
    confirmationLabel: 'Recorded 8:48 AM',
    processingLabel: 'Clocking in',
    warningLabel: 'Your shift starts at 9:00 AM',
    semanticLabel: 'Clock in at 8:48 AM',
    phase: phase,
  ),
  _ => AuraSlideConfirmModel<int>(
    value: round,
    slideLabel: 'Slide to clock out',
    recordLabel: 'Records 5:02 PM',
    confirmationLabel: 'Recorded 5:02 PM',
    processingLabel: 'Clocking out',
    semanticLabel: 'Clock out at 5:02 PM',
    phase: phase,
  ),
};
