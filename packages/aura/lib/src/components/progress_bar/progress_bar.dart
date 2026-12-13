import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../paper/paper.dart';
import '../part/part.dart';
import 'progress_tone.dart';

export 'progress_tone.dart';

/// The band's width as a share of the track (Layout & behaviour).
const double _bandShare = 0.3;

/// Where the band's left edge starts and ends its loop, as a share of the track width.
const double _bandFrom = -0.4;
const double _bandTo = 1.0;

/// From this text scale the tip-above-fill form is drawn as the header (Layout & behaviour).
const double _stackedTextScale = 2;

/// The three heights (Variants, Size).
enum AuraProgressBarSize {
  /// `progressBarTrackThin`: rows and cards.
  thin,

  /// `progressBarTrackHeight`: screens.
  standard,

  /// `progressBarTrackThick`: a headline read.
  thick,
}

/// Where the words sit (Variants, Label position).
enum AuraProgressLabelPosition {
  /// Label at the start and value text at the end of one row above the track.
  header,

  /// The tip above the track, centred on the end of the fill; the label is spoken only.
  aboveFill,

  /// The label alone above the track.
  none,
}

/// A bar that fills from the start edge to show progress, or slides a band across when [value]
/// is null (progress-bar.md). It can carry a label, the amount in words and a tip.
class AuraProgressBar extends StatefulWidget {
  const AuraProgressBar({
    super.key,
    this.value,
    this.tone = AuraProgressTone.brand,
    this.size = AuraProgressBarSize.standard,
    this.label,
    this.valueText,
    this.labelPosition = AuraProgressLabelPosition.header,
    this.overflowValue,
    this.semanticLabel,
    this.determinateSemanticLabel,
    this.semanticValue,
  });

  /// Progress from 0.0 to 1.0, clamped. Null means the amount is not known.
  final double? value;

  /// The colour of the fill and its track. The bar never changes it by itself.
  final AuraProgressTone tone;

  final AuraProgressBarSize size;

  /// Names what is measured. With none, the bar is the track alone.
  final String? label;

  /// The amount in words. Defaults to the rounded percent.
  final String? valueText;

  final AuraProgressLabelPosition labelPosition;

  /// The real value when it is over 1.0: the fill stays full, the percent reads this.
  final double? overflowValue;

  /// Announced while the amount is not known. Defaults to `Loading`.
  final String? semanticLabel;

  /// The label when [value] is set and there is no [label]. Defaults to `Progress`.
  final String? determinateSemanticLabel;

  /// Spoken in place of the value text.
  final String? semanticValue;

  @override
  State<AuraProgressBar> createState() => _AuraProgressBarState();
}

class _AuraProgressBarState extends State<AuraProgressBar> with SingleTickerProviderStateMixin {
  AnimationController? _clock;

  AnimationController get _loop => _clock ??= AnimationController(vsync: this);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(AuraProgressBar old) {
    super.didUpdateWidget(old);
    _sync();
  }

  // Runs only while the amount is unknown and motion is allowed.
  void _sync() {
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    if (widget.value == null && !still) {
      final AnimationController loop = _loop..duration = context.aura.motion.progressSweep;
      if (!loop.isAnimating) loop.repeat();
    } else {
      _clock
        ?..stop()
        ..value = 0;
    }
  }

  @override
  void dispose() {
    _clock?.dispose();
    super.dispose();
  }

  double _trackHeight(AuraSpacing spacing) => switch (widget.size) {
    AuraProgressBarSize.thin => spacing.progressBarTrackThin,
    AuraProgressBarSize.standard => spacing.progressBarTrackHeight,
    AuraProgressBarSize.thick => spacing.progressBarTrackThick,
  };

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final double? value = widget.value?.clamp(0.0, 1.0);
    final bool still = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final bool large = MediaQuery.textScalerOf(context).scale(1) >= _stackedTextScale;
    final AuraProgressToneColors tone = widget.tone.of(aura.colors);
    final double real = value == null ? 0 : (widget.overflowValue ?? value);
    final String percent = '${(real * 100).round()}%';
    final String? label = widget.label;

    AuraProgressLabelPosition position = widget.labelPosition;
    if (large && position == AuraProgressLabelPosition.aboveFill) {
      position = AuraProgressLabelPosition.header;
    }
    final bool showTip = label != null && value != null && position == AuraProgressLabelPosition.aboveFill;
    final bool showHeader = label != null && position != AuraProgressLabelPosition.aboveFill;
    final bool showValue = showHeader && value != null && position == AuraProgressLabelPosition.header;

    final TextStyle labelStyle = aura.typography.labelSmall.copyWith(color: aura.colors.ink.primary);
    final TextStyle valueStyle = aura.typography.bodySmall.copyWith(
      color: aura.colors.ink.secondary,
      fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
    );
    final TextStyle tipStyle = aura.typography.metadataStrong.copyWith(color: aura.colors.ink.secondary);

    final Widget track = _Track(
      value: value,
      height: _trackHeight(aura.spacing),
      fill: tone.fill,
      track: tone.track,
      loop: _clock,
      still: still,
      tipText: showTip ? percent : null,
      tipStyle: tipStyle,
    );

    final List<Widget> column = <Widget>[];
    if (showHeader) {
      final Widget labelText = AuraPart(id: 'label', child: Text(label, style: labelStyle));
      if (showValue) {
        final Widget valueText = AuraPart(
          id: 'value-text',
          child: Text(widget.valueText ?? percent, style: valueStyle, textAlign: TextAlign.end),
        );
        column.add(
          large
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: <Widget>[labelText, valueText],
                )
              : Wrap(
                  alignment: WrapAlignment.spaceBetween,
                  spacing: aura.spacing.s2,
                  children: <Widget>[labelText, valueText],
                ),
        );
      } else {
        column.add(labelText);
      }
      column.add(SizedBox(height: aura.spacing.progressBarLabelGap));
    }
    column.add(track);

    return Semantics(
      container: true,
      excludeSemantics: true,
      label: value == null
          ? (widget.semanticLabel ?? 'Loading')
          : (label ?? widget.determinateSemanticLabel ?? 'Progress'),
      value: value == null ? null : (widget.semanticValue ?? widget.valueText ?? percent),
      // Only the unknown amount is announced as it runs.
      liveRegion: value == null,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: column,
      ),
    );
  }
}

/// The track with its fill or band, and the tip above it when there is one.
class _Track extends StatelessWidget {
  const _Track({
    required this.value,
    required this.height,
    required this.fill,
    required this.track,
    required this.loop,
    required this.still,
    required this.tipText,
    required this.tipStyle,
  });

  final double? value;
  final double height;
  final Color fill;
  final Color track;
  final Animation<double>? loop;
  final bool still;
  final String? tipText;
  final TextStyle tipStyle;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final BorderRadius pill = BorderRadius.circular(aura.radii.pill);
    final AuraPaperGeometry paper = aura.shadows.paper;
    final double fillLift = paper.lift.strip;
    final EdgeInsets reach = paper.reach(fillLift);

    Widget sheet() => AuraPaperSheet(color: fill, k: fillLift, borderRadius: pill);

    // The fill and the tip share one travel, so they stay together. The first value is drawn at
    // once; reduced motion jumps.
    Widget draw(double shown) {
      final Widget bar = SizedBox(
        height: height,
        width: double.infinity,
        child: LayoutBuilder(
          builder: (BuildContext context, BoxConstraints box) {
            final double width = box.hasBoundedWidth ? box.maxWidth : 0;
            final List<Widget> layers = <Widget>[
              Positioned.fill(
                child: AuraPart(
                  id: 'track',
                  child: AuraPaperSheet(color: track, k: paper.lift.printed, borderRadius: pill),
                ),
              ),
            ];
            if (value != null) {
              // Grows from the logical start edge; any amount above 0 shows at least a dot.
              final double fillWidth = shown <= 0 ? 0 : (width * shown).clamp(height, width > height ? width : height);
              if (fillWidth > 0) {
                layers.add(
                  PositionedDirectional(
                    start: 0,
                    top: 0,
                    bottom: 0,
                    width: fillWidth,
                    child: AuraPart(id: 'fill', child: sheet()),
                  ),
                );
              }
            } else if (!still && loop != null) {
              layers.add(
                AnimatedBuilder(
                  animation: loop!,
                  builder: (BuildContext context, Widget? child) => Positioned(
                    // Always left to right, not mirrored.
                    left: width * (_bandFrom + (_bandTo - _bandFrom) * loop!.value),
                    top: 0,
                    bottom: 0,
                    width: width * _bandShare,
                    child: child!,
                  ),
                  child: AuraPart(id: 'band', child: sheet()),
                ),
              );
            }
            // Clips at the start and top; the shadow may reach past the end of a fill, but the
            // band never shows beyond the track.
            return ClipRect(
              clipper: _BarClip(right: value == null ? 0 : reach.right, bottom: reach.bottom),
              child: Stack(clipBehavior: Clip.none, children: layers),
            );
          },
        ),
      );
      if (tipText == null) return bar;
      return Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          _TipPosition(
            share: shown,
            rtl: Directionality.of(context) == TextDirection.rtl,
            child: AuraPart(id: 'tip', child: Text(tipText!, style: tipStyle, maxLines: 1, softWrap: false)),
          ),
          SizedBox(height: aura.spacing.progressBarTipGap),
          bar,
        ],
      );
    }

    if (value == null) return draw(0);
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(end: value),
      duration: still ? Duration.zero : aura.motion.progressFill,
      curve: aura.motion.easeOut,
      builder: (BuildContext context, double shown, Widget? _) => draw(shown),
    );
  }
}

/// Puts the tip centred on the end of the fill, held inside the track.
/// Its line is as tall as the tip's text.
class _TipPosition extends SingleChildRenderObjectWidget {
  const _TipPosition({required this.share, required this.rtl, required super.child});

  final double share;
  final bool rtl;

  @override
  RenderObject createRenderObject(BuildContext context) => _RenderTipPosition(share, rtl);

  @override
  void updateRenderObject(BuildContext context, _RenderTipPosition render) {
    render
      ..share = share
      ..rtl = rtl;
  }
}

class _RenderTipPosition extends RenderShiftedBox {
  _RenderTipPosition(this._share, this._rtl) : super(null);

  double _share;
  bool _rtl;

  set share(double v) {
    if (v == _share) return;
    _share = v;
    markNeedsLayout();
  }

  set rtl(bool v) {
    if (v == _rtl) return;
    _rtl = v;
    markNeedsLayout();
  }

  @override
  void performLayout() {
    final RenderBox? box = child;
    final double span = constraints.maxWidth;
    if (box == null) {
      size = Size(span, 0);
      return;
    }
    box.layout(BoxConstraints(maxWidth: span), parentUsesSize: true);
    final double w = box.size.width;
    // Centred on the end of the fill, held inside the track with no threshold.
    final double start = (span * _share - w / 2).clamp(0.0, span > w ? span - w : 0.0);
    (box.parentData! as BoxParentData).offset = Offset(_rtl ? span - w - start : start, 0);
    size = Size(span, box.size.height);
  }
}

class _BarClip extends CustomClipper<Rect> {
  const _BarClip({required this.right, required this.bottom});

  final double right;
  final double bottom;

  @override
  Rect getClip(Size size) => Rect.fromLTRB(0, 0, size.width + right, size.height + bottom);

  @override
  bool shouldReclip(_BarClip old) => old.right != right || old.bottom != bottom;
}
