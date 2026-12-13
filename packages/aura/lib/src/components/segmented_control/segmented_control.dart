import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../glass/glass.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import 'segmented_control_glass.dart';

/// One section of an [AuraSegmentedControl] (segmented-control.md, API).
@immutable
class AuraSegmentedControlSegment {
  const AuraSegmentedControlSegment({required this.id, required this.label});

  /// Unique and non-empty; what `onChange` hands back.
  final String id;

  /// Short, text only, non-empty. Drawn as written, on one line.
  final String label;
}

/// Switches between two or three sections of one screen, with a sliding highlight
/// (segmented-control.md).
///
/// Always controlled: [value] names the selected segment and a tap reports the tapped id through
/// [onChange], also when it is already selected. Two or three segments with unique non-empty ids
/// and non-empty labels, and a [value] that matches one of them, are required; anything else
/// throws an [ArgumentError] when the control is built.
class AuraSegmentedControl extends StatelessWidget {
  const AuraSegmentedControl({
    super.key,
    required this.segments,
    required this.value,
    required this.onChange,
    this.semanticLabel,
  });

  final List<AuraSegmentedControlSegment> segments;

  /// The selected segment's id.
  final String value;

  final ValueChanged<String> onChange;

  /// The group's spoken name, localized.
  final String? semanticLabel;

  void _validate() {
    if (segments.length < 2 || segments.length > 3) {
      throw ArgumentError.value(segments.length, 'segments', 'a segmented control has two or three segments');
    }
    final Set<String> ids = <String>{};
    for (final AuraSegmentedControlSegment s in segments) {
      if (s.id.isEmpty) throw ArgumentError.value(s.id, 'segments', 'a segment id must not be empty');
      if (!ids.add(s.id)) throw ArgumentError.value(s.id, 'segments', 'segment ids must be unique');
      if (s.label.isEmpty) {
        throw ArgumentError.value(s.label, 'segments', 'a segment label must not be empty');
      }
    }
    if (!ids.contains(value)) throw ArgumentError.value(value, 'value', 'must match a segment id');
  }

  @override
  Widget build(BuildContext context) {
    _validate();
    final AuraGlassForm form = AuraGlass.of(context);
    if (form.lenses) {
      return AuraSegmentedControlGlass(
        segments: segments,
        value: value,
        onChange: onChange,
        pane: form == AuraGlassForm.full,
        semanticLabel: semanticLabel,
      );
    }
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final motion = aura.motion;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;

    final double inset = spacing.segmentedControlInset;
    final double trackHeight = spacing.segmentedControlTrackHeight;
    // The thumb and each segment's wash share one radius: the track's, less the inset.
    final double thumbRadius = math.max(0, aura.radii.md - inset);
    final BorderRadius thumbCorners = BorderRadius.circular(thumbRadius);
    final int n = segments.length;
    final int selected = segments.indexWhere((AuraSegmentedControlSegment s) => s.id == value);
    // Start-to-end across the row: -1 is the first segment's slot, 1 the last's.
    final AlignmentDirectional thumbAt = AlignmentDirectional(n == 1 ? 0 : -1 + 2 * selected / (n - 1), 0);

    final Widget track = AuraPart.around(
      id: 'track',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                color: colors.surfaces.surface2,
                borderRadius: BorderRadius.circular(aura.radii.md),
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox(
        height: trackHeight,
        width: double.infinity,
        child: Padding(
          padding: EdgeInsets.all(inset),
          child: AnimatedAlign(
            alignment: thumbAt,
            duration: reduceMotion ? Duration.zero : motion.segmentedControlThumb,
            curve: motion.decelerate,
            child: FractionallySizedBox(
              widthFactor: 1 / n,
              heightFactor: 1,
              child: AuraPart.around(
                id: 'thumb',
                builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                  decoration: drawn
                      ? BoxDecoration(
                          color: colors.surfaces.paper,
                          border: Border.all(
                            color: colors.hairlines.line,
                            width: spacing.segmentedControlThumbBorder,
                          ),
                          borderRadius: thumbCorners,
                          boxShadow: aura.shadows.level1,
                        )
                      : const BoxDecoration(),
                  child: child,
                ),
                child: const SizedBox.expand(),
              ),
            ),
          ),
        ),
      ),
    );

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: semanticLabel,
      child: AuraPart.around(
        id: 'frame',
        // One Tab stop for the whole control; the arrow keys, Home and End choose a segment.
        child: AuraGroupKeys(
          layout: AuraGroupLayout.row,
          onMove: (AuraGroupMove move) {
            final int? to = auraGroupTarget(from: selected, move: move, count: n, wrap: true);
            if (to != null) onChange(segments[to].id);
          },
          child: AuraFocusable(
            enabled: true,
            builder: (BuildContext context, bool focusVisible) => SizedBox(
              height: aura.affordance.standardTapTarget,
              child: Stack(
                alignment: Alignment.center,
                children: <Widget>[
                  AuraFocusRing(
                    visible: focusVisible,
                    borderRadius: BorderRadius.circular(aura.radii.md),
                    child: track,
                  ),
                  // The segments overlay the track, inside its inset, so each share is (W - 2 x inset) / n.
                  Padding(
                    padding: EdgeInsets.symmetric(horizontal: inset),
                    child: Row(
                      children: <Widget>[
                        for (final AuraSegmentedControlSegment segment in segments)
                          Expanded(
                            child: _Segment(
                              segment: segment,
                              selected: segment.id == value,
                              height: trackHeight - 2 * inset,
                              corners: thumbCorners,
                              onTap: () => onChange(segment.id),
                            ),
                          ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// A segment's button: a 48 tall hit area around a label, with the press wash clipped to the
/// thumb's radius (segmented-control.md, Anatomy 4; States).
class _Segment extends StatelessWidget {
  const _Segment({
    required this.segment,
    required this.selected,
    required this.height,
    required this.corners,
    required this.onTap,
  });

  final AuraSegmentedControlSegment segment;
  final bool selected;
  final double height;
  final BorderRadius corners;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final ink = aura.colors.ink;
    final Color labelColor = selected ? ink.primary : ink.secondary;
    return AuraPart.around(
      id: 'segment',
      child: AuraPressable(
        // The control is the one Tab stop.
        focusable: false,
        onTap: onTap,
        treatment: AuraPressTreatment.tint,
        borderRadius: corners,
        contentColor: labelColor,
        semanticLabel: segment.label,
        // The selection flags join the pressable's own node; the text inside is not read twice.
        child: Semantics(
          selected: selected,
          inMutuallyExclusiveGroup: true,
          child: ExcludeSemantics(
            child: SizedBox(
              height: height,
              child: Center(
                child: Padding(
                  padding: EdgeInsets.symmetric(horizontal: aura.spacing.s2),
                  // Colour eases at 150 ms even under reduced motion (segmented-control.md, Motion).
                  child: AnimatedDefaultTextStyle(
                    style: aura.typography.labelSmall(color: labelColor),
                    duration: aura.motion.segmentedControlLabel,
                    curve: aura.motion.easeOut,
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.ellipsis,
                    child: AuraPart(id: 'label', child: Text(segment.label)),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
