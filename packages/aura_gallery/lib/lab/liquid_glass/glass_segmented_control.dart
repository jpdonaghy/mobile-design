import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

/// A study, not part of package:aura: the segmented control with its selection as a lens of
/// liquid glass.
///
/// The control keeps [AuraSegmentedControl]'s API, sizes and tokens. What changes is the
/// selection: at rest it is the flat thumb; when it travels, is pressed or is dragged, it
/// swells into clear glass that bends and magnifies the labels it passes, and settles into the
/// flat thumb again. A label reads in the selected colour wherever the lens covers it.
///
/// The lens, its motion and its pictures are the package's [AuraLensTrack]'s. This file gives it the control's
/// sizes and colours from the theme, and paints the labels.
class GlassSegmentedControl extends StatelessWidget {
  const GlassSegmentedControl({
    super.key,
    required this.segments,
    required this.value,
    required this.onChange,
    this.semanticLabel,
    this.motion,
    this.glassTrack = false,
    this.restFrost = 1,
    this.restStrength = 0,
    this.landLight = 1,
    this.timeScale = 1,
  });

  final List<AuraSegmentedControlSegment> segments;
  final String value;
  final ValueChanged<String> onChange;
  final String? semanticLabel;

  /// How the lens moves; the theme's glass springs unless given.
  final AuraLensMotion? motion;

  /// The track as a pane of glass over the [AuraGlassBackdrop] rather than a flat fill.
  final bool glassTrack;

  /// How much of its own colour the thumb has at rest: 1 is the flat thumb.
  final double restFrost;

  /// How much of the glass's light and shadow the thumb keeps at rest: 0 is the flat thumb.
  final double restStrength;

  /// × the soft light of a lens that lands.
  final double landLight;

  /// 1 is real time; 0.25 plays every motion four times slower, to look at it.
  final double timeScale;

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
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final double inset = spacing.segmentedControlInset;
    final Color track = colors.surfaces.surface2;
    final Color own = colors.ink.secondary;
    final Color selected = colors.ink.primary;
    // Beneath the clear lens a label takes the selected colour too, so the colour changes at the
    // lens's edge. Not where it would be lost on the track: there it keeps its own.
    final Color through = _reads(selected, track) >= _reads(own, track) ? selected : own;
    final TextStyle style = aura.typography.labelSmall(color: own);
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final double labelPad = spacing.s2;
    final List<String> labels = <String>[for (final AuraSegmentedControlSegment s in segments) s.label];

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

    return AuraLensTrack(
      count: segments.length,
      selected: segments.indexWhere((AuraSegmentedControlSegment s) => s.id == value),
      onSelect: (int index) => onChange(segments[index].id),
      labels: labels,
      paintOption: paintLabel,
      look: AuraLensTrackLook(
        surface: colors.surfaces.paper,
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
      motion: motion,
      glassTrack: glassTrack,
      restFrost: restFrost,
      restStrength: restStrength,
      landLight: landLight,
      // As the nav pill's bar does: the track grows a little while the lens is open, and the
      // lens bends the track's edge inside its own wall.
      swell: true,
      bendTrack: true,
      timeScale: timeScale,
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
