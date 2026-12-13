import 'dart:async';

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';

/// The sweep's phase runs linearly from here to [_phaseEnd] each cycle, so the highlight centre
/// travels from the left edge to 150% of the width and clears the block (skeleton.md, States).
const double _phaseStart = -1;
const double _phaseEnd = 2;

/// A placeholder block that shimmers while content loads, or stays flat as a placeholder.
/// Size it to the content it replaces (skeleton.md).
class AuraSkeleton extends StatefulWidget {
  const AuraSkeleton({super.key, required this.width, required this.height, this.radius, this.animated = true, this.textScaled = false});

  /// Placeholder width, fixed: the parent does not stretch it.
  final double width;

  /// Placeholder height, fixed.
  final double height;

  /// Corner override; null reads `radius.sm`.
  final BorderRadius? radius;

  /// Runs the shimmer. Reduced motion overrides it to a flat fill.
  final bool animated;

  /// Multiplies the height by the text scale, for a block standing in for a line of text.
  final bool textScaled;

  @override
  State<AuraSkeleton> createState() => _AuraSkeletonState();
}

class _AuraSkeletonState extends State<AuraSkeleton> with SingleTickerProviderStateMixin {
  late final AnimationController _clock = AnimationController(vsync: this, duration: const Duration(milliseconds: 1));

  void _sync() {
    final bool still = !widget.animated || (MediaQuery.maybeDisableAnimationsOf(context) ?? false);
    _clock.duration = context.aura.motion.skeletonShimmer;
    if (still) {
      _clock
        ..stop()
        ..value = 0;
    } else if (!_clock.isAnimating) {
      _clock.repeat();

    }
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _sync();
  }

  @override
  void didUpdateWidget(AuraSkeleton oldWidget) {
    super.didUpdateWidget(oldWidget);
    _sync();
  }

  @override
  void dispose() {
    _clock.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final Color base = aura.colors.surfaces.surface2;
    final Color highlight = aura.colors.hairlines.line;
    final BorderRadius corners = widget.radius ?? BorderRadius.all(Radius.circular(aura.radii.sm));
    final bool still = !widget.animated || (MediaQuery.maybeDisableAnimationsOf(context) ?? false);

    final double height = widget.textScaled ? MediaQuery.textScalerOf(context).scale(widget.height) : widget.height;

    Widget block(Decoration decoration) => SizedBox(
      width: widget.width,
      height: height,
      child: DecoratedBox(decoration: decoration),
    );

    return AuraPart(
      id: 'container',
      child: still
          ? block(BoxDecoration(color: base, borderRadius: corners))
          : AnimatedBuilder(
              animation: _clock,
              builder: (BuildContext context, Widget? _) {
                final double t = _phaseStart + (_phaseEnd - _phaseStart) * _clock.value;
                return block(
                  BoxDecoration(
                    borderRadius: corners,
                    gradient: LinearGradient(
                      // Directional, so a right-to-left layout mirrors the whole sweep.
                      begin: AlignmentDirectional(t - 1, 0),
                      end: AlignmentDirectional(t + 1, 0),
                      colors: <Color>[base, highlight, base],
                      stops: const <double>[0, 0.5, 1],
                    ),
                    // Outside the gradient the block is base.
                    color: base,
                  ),
                );
              },
            ),
    );
  }
}

/// One labelled node for a region of skeleton blocks (skeleton.md, Accessibility). The blocks are
/// hidden from screen readers; the node becomes a live region only after [AuraMotion.waitDelay],
/// so a short wait is never announced.
class AuraSkeletonGroup extends StatefulWidget {
  const AuraSkeletonGroup({super.key, required this.semanticLabel, required this.child});

  /// What is loading, for example "Loading pay statement".
  final String semanticLabel;

  /// The blocks of one region.
  final Widget child;

  @override
  State<AuraSkeletonGroup> createState() => _AuraSkeletonGroupState();
}

class _AuraSkeletonGroupState extends State<AuraSkeletonGroup> {
  Timer? _timer;
  bool _live = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_timer == null && !_live) {
      _timer = Timer(context.aura.motion.waitDelay, () {
        if (mounted) setState(() => _live = true);
      });
    }
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      label: widget.semanticLabel,
      liveRegion: _live,
      child: ExcludeSemantics(child: widget.child),
    );
  }
}
