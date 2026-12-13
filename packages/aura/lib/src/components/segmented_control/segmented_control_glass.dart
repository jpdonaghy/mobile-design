import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../part/part.dart';
import 'segmented_control.dart';

// Segmented-control.md, Glass: the thumb at rest over a pane keeps this much of its own colour
// (estimated, by eye) and this much of the glass's light.
const double _restFrostLight = 0.72;
const double _restFrostDark = 0.62;
const double _restStrength = 0.45;
// The soft light of a lens that lands, over a pane: strong colour glares under the full amount.
const double _landLightOverPane = 0.7;

/// The control in `material: glass`: the thumb is the lens of an [AuraLensTrack], the track a flat
/// fill in a page's flow and a pane where the control floats over a declared backdrop.
class AuraSegmentedControlGlass extends StatelessWidget {
  const AuraSegmentedControlGlass({
    super.key,
    required this.segments,
    required this.value,
    required this.onChange,
    required this.pane,
    this.semanticLabel,
  });

  final List<AuraSegmentedControlSegment> segments;
  final String value;
  final ValueChanged<String> onChange;
  final bool pane;
  final String? semanticLabel;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final double inset = spacing.segmentedControlInset;
    final Color track = colors.surfaces.surface2;
    final Color own = colors.ink.secondary;
    final Color selected = colors.ink.primary;
    // Seen through the open lens a label takes whichever ink reads better on the track.
    final Color through = _reads(selected, track) >= _reads(own, track) ? selected : own;
    final TextStyle style = aura.typography.labelSmall(color: own);
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final double labelPad = spacing.s2;
    final List<String> labels = <String>[for (final AuraSegmentedControlSegment s in segments) s.label];
    final bool dark = aura.brightness == Brightness.dark;

    void paintLabel(Canvas canvas, AuraLensTrackGeometry geometry, int index, AuraLensLayer layer) {
      final Color color = switch (layer) {
        AuraLensLayer.rest => own,
        AuraLensLayer.through => through,
        AuraLensLayer.selected => selected,
      };
      final TextPainter painter = TextPainter(
        text: TextSpan(
          text: labels[index],
          style: style.copyWith(color: color),
        ),
        textDirection: geometry.rtl ? TextDirection.rtl : TextDirection.ltr,
        textScaler: scaler,
        maxLines: 1,
        ellipsis: '…',
      )..layout(maxWidth: math.max(0, geometry.share - 2 * labelPad));
      final Rect r = geometry.segment(index);
      painter.paint(canvas, Offset(r.center.dx - painter.width / 2, r.center.dy - painter.height / 2));
      painter.dispose();
    }

    return AuraPart.around(
      id: 'frame',
      child: AuraLensTrack(
        count: segments.length,
        selected: segments.indexWhere((AuraSegmentedControlSegment s) => s.id == value),
        onSelect: (int index) => onChange(segments[index].id),
        labels: labels,
        paintOption: paintLabel,
        look: AuraLensTrackLook(
          track: track,
          thumb: colors.surfaces.paper,
          line: colors.hairlines.line,
          lineWidth: spacing.segmentedControlThumbBorder,
          focus: colors.ink.primary,
          contentKey: Object.hash(Object.hashAll(labels), own, through, selected, style, scaler, labelPad),
        ),
        inset: inset,
        trackHeight: spacing.segmentedControlTrackHeight,
        frameHeight: aura.affordance.standardTapTarget,
        trackRadius: aura.radii.md,
        thumbRadius: math.max(0, aura.radii.md - inset),
        semanticLabel: semanticLabel,
        glassTrack: pane,
        restFrost: pane ? (dark ? _restFrostDark : _restFrostLight) : 1,
        restStrength: pane ? _restStrength : 0,
        landLight: pane ? _landLightOverPane : 1,
        // The track swells while the lens is open and its edge bends inside the lens's wall.
        swell: true,
        bendTrack: true,
      ),
    );
  }
}

double _luminance(Color c) {
  double lin(double v) => v <= 0.04045 ? v / 12.92 : math.pow((v + 0.055) / 1.055, 2.4).toDouble();
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/// How well [c] reads on [ground]: its contrast with it, 1 to 21.
double _reads(Color c, Color ground) {
  final double a = _luminance(Color.alphaBlend(c, ground));
  final double b = _luminance(ground);
  return (math.max(a, b) + 0.05) / (math.min(a, b) + 0.05);
}
