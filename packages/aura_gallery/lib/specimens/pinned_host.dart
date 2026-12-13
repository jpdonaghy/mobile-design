import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The fold the pinned bar shrinks with, in its four forms: keeping the top, keeping the bottom,
/// narrowing too, and sideways. At rest each is open, whole. On the stage it opens the page by
/// folding most of the way once and coming back, then answers the hand: drag up or toward the start to fold,
/// the other way to open; on release it glides to the end it was heading for, as the bar settles.
/// `data-state` of `half` or `folded` holds it midway through its collapse or at its end.
final Specimen specimen = Specimen(
  id: 'pinned-host',
  variants: const <String>['fold', 'from-end', 'narrows', 'across'],
  labels: const <String, String>{'from-end': 'From the end', 'narrows': 'Narrows too'},
  captions: const <String, String>{
    'fold': 'Keeps the top part and hides the rest.',
    'from-end': 'Keeps the bottom part instead.',
    'narrows': 'Gets narrower too, so the cell closes in.',
    'across': 'Folds sideways and keeps the start.',
  },
  states: const <SpecimenState>[(id: 'half', label: 'Halfway'), (id: 'folded', label: 'Folded')],
  // Back to front: the cell and its day, then the fold and the content it keeps part of.
  parts: const <SpecimenPart>[
    (id: 'cell', label: 'Cell'),
    (id: 'day', label: 'Day'),
    (id: 'fold', label: 'Fold'),
    (id: 'content', label: 'Content'),
  ],
  measures: const <SpecimenMeasure>[
    SpecimenMeasure.height(
      id: 'full-height',
      label: 'Full height',
      part: 'content',
      variants: <String>['fold', 'from-end'],
    ),
    SpecimenMeasure.height(
      id: 'kept-height',
      label: 'Kept height',
      part: 'fold',
      variants: <String>['fold', 'from-end', 'narrows'],
    ),
    SpecimenMeasure.width(
      id: 'full-width',
      label: 'Full width',
      part: 'content',
      variants: <String>['narrows', 'across'],
    ),
    SpecimenMeasure.width(
      id: 'kept-width',
      label: 'Kept width',
      part: 'fold',
      variants: <String>['narrows', 'across'],
    ),
  ],
  builder: (BuildContext context, SpecimenArgs args) => _FoldDemo(
    key: ValueKey<String>(args.variant),
    variant: args.variant,
    state: args.state,
    byHand: args.byHand,
    performs: args.mode == SpecimenMode.stage && args.state == null,
  ),
);

/// Open: the bar before the page has scrolled.
const double _rest = 1;

/// Halfway: the bar midway through its collapse.
const double _half = 0.5;

/// How far the opening folds before it comes back: most of the way, so something stays to watch.
const double _dip = 0.3;

/// The demo stays centred, so as it folds each edge moves half the change; twice the travel
/// keeps the moving edge under the finger.
const double _handGain = 2;

class _FoldDemo extends StatefulWidget {
  const _FoldDemo({
    super.key,
    required this.variant,
    required this.state,
    required this.byHand,
    required this.performs,
  });

  final String variant;
  final String? state;

  /// Whether a drag folds it. Only on the stage, so a tile on a scrolling page never takes the
  /// page's scroll.
  final bool byHand;

  /// Whether it opens the page by folding away once and coming back. Only at rest on the stage.
  final bool performs;

  @override
  State<_FoldDemo> createState() => _FoldDemoState();
}

class _FoldDemoState extends State<_FoldDemo> with TickerProviderStateMixin {
  late final AnimationController _glide = AnimationController(vsync: this)..addListener(_onGlide);

  /// The opening: a wait, the fold away, a wait, the way back. One clock, in four equal-weight
  /// beats, so a hand or a held state can stop it anywhere.
  late final AnimationController _opening = AnimationController(vsync: this)..addListener(_onOpening);

  /// The factor a drag or a glide set; null: the state's.
  double? _byHand;
  double _from = 0, _to = 0;
  Curve _curve = Curves.linear;

  /// The content's full size, as the fold lays it out.
  Size _natural = Size.zero;

  /// The last drag step, in factor: below 0 folding, above 0 opening.
  double _lastStep = 0;

  double get _held => switch (widget.state) {
    'half' => _half,
    'folded' => 0,
    _ => _rest,
  };

  double get _factor => _byHand ?? _held;

  bool get _sideways => widget.variant == 'narrows' || widget.variant == 'across';

  @override
  void initState() {
    super.initState();
    if (widget.performs) WidgetsBinding.instance.addPostFrameCallback((_) => _perform());
  }

  @override
  void didUpdateWidget(_FoldDemo oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.state != widget.state) {
      _opening.stop();
      _glide.stop();
      _byHand = null;
    }
  }

  @override
  void dispose() {
    _opening.dispose();
    _glide.dispose();
    super.dispose();
  }

  /// Folds most of the way once and comes back, so the page shows what a fold does before a hand asks.
  /// Each move takes the theme's morph time and each wait as long; still under reduced motion.
  void _perform() {
    if (!mounted || MediaQuery.disableAnimationsOf(context)) return;
    _opening
      ..duration = context.aura.motion.compositionMorph * 4
      ..forward(from: 0);
  }

  void _onOpening() {
    final Curve curve = context.aura.motion.decelerate;
    final double beat = _opening.value * 4;
    final double factor = switch (beat) {
      < 1 => 1,
      < 2 => 1 - (1 - _dip) * curve.transform(beat - 1),
      < 3 => _dip,
      _ => _dip + (1 - _dip) * curve.transform((beat - 3).clamp(0.0, 1.0)),
    };
    setState(() => _byHand = _opening.isCompleted ? null : factor);
  }

  void _onGlide() => setState(() => _byHand = _from + (_to - _from) * _curve.transform(_glide.value));

  void _drag(double delta) {
    final double extent = _sideways ? _natural.width : _natural.height;
    if (extent <= 0) return;
    _opening.stop();
    _glide.stop();
    _lastStep = _handGain * delta / extent;
    setState(() => _byHand = (_factor + _lastStep).clamp(0.0, 1.0));
  }

  /// Glides to the end the hand was heading for, as the pinned bar settles (screen.md, Pinned
  /// rail: 180 ms decelerate; instant under reduced motion).
  void _release() {
    final double target = _lastStep < 0
        ? 0
        : _lastStep > 0
        ? 1
        : (_factor < 0.5 ? 0 : 1);
    _lastStep = 0;
    final motion = context.aura.motion;
    if (MediaQuery.disableAnimationsOf(context)) {
      setState(() => _byHand = target);
      return;
    }
    _from = _factor;
    _to = target;
    _curve = motion.decelerate;
    _glide
      ..duration = motion.durBase
      ..forward(from: 0);
  }

  @override
  Widget build(BuildContext context) {
    final Widget demo = _Demo(
      variant: widget.variant,
      factor: _factor,
      onNatural: (Size size) => _natural = size,
    );
    if (!widget.byHand || widget.state != null) return demo;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    // The whole stage takes the drag, so a fold closed to nothing can still be opened.
    return GestureDetector(
      behavior: HitTestBehavior.opaque,
      onVerticalDragUpdate: _sideways ? null : (DragUpdateDetails d) => _drag(d.delta.dy),
      onVerticalDragEnd: _sideways ? null : (DragEndDetails _) => _release(),
      onVerticalDragCancel: _sideways ? null : _release,
      onHorizontalDragUpdate: _sideways
          ? (DragUpdateDetails d) => _drag(rtl ? -d.delta.dx : d.delta.dx)
          : null,
      onHorizontalDragEnd: _sideways ? (DragEndDetails _) => _release() : null,
      onHorizontalDragCancel: _sideways ? _release : null,
      child: Center(child: demo),
    );
  }
}

/// One form, folded to [factor].
class _Demo extends StatelessWidget {
  const _Demo({required this.variant, required this.factor, required this.onNatural});

  final String variant;
  final double factor;
  final ValueChanged<Size> onNatural;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final type = aura.typography;

    Widget fold(
      Widget content, {
      Axis axis = Axis.vertical,
      bool anchorEnd = false,
      bool foldsWidth = false,
    }) => AuraPart.around(
      id: 'fold',
      // A fold draws nothing of its own: it keeps part of the content and hides the rest.
      builder: (BuildContext context, bool drawn, Widget child) => child,
      child: AuraFold(
        factor: factor,
        axis: axis,
        anchorEnd: anchorEnd,
        foldsWidth: foldsWidth,
        child: AuraMeasureSize(
          onSize: onNatural,
          child: AuraPart(id: 'content', child: content),
        ),
      ),
    );

    Widget cell(Widget child) {
      final BoxDecoration outline = BoxDecoration(
        border: Border.all(color: colors.hairlines.lineStrong),
        borderRadius: BorderRadius.circular(aura.radii.md),
      );
      return AuraPart.around(
        id: 'cell',
        builder: (BuildContext context, bool drawn, Widget child) =>
            DecoratedBox(decoration: drawn ? outline : const BoxDecoration(), child: child),
        child: Padding(
          padding: EdgeInsets.symmetric(horizontal: spacing.s3, vertical: spacing.s2),
          child: child,
        ),
      );
    }

    final Widget day = AuraPart(
      id: 'day',
      child: Text('Tue 4', style: type.label(color: colors.ink.primary)),
    );

    return switch (variant) {
      'narrows' => cell(
        Column(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            day,
            fold(Text('9:00 to 17:30', style: type.bodySmall(color: colors.ink.secondary)), foldsWidth: true),
          ],
        ),
      ),
      'across' => cell(
        Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            day,
            fold(
              Padding(
                padding: EdgeInsetsDirectional.only(start: spacing.s2),
                child: Text('7.5 h', style: type.label(color: colors.ink.secondary)),
              ),
              axis: Axis.horizontal,
            ),
          ],
        ),
      ),
      _ => fold(
        DecoratedBox(
          decoration: BoxDecoration(
            color: colors.surfaces.surface,
            border: Border.all(color: colors.hairlines.line),
            borderRadius: BorderRadius.circular(aura.radii.lg),
          ),
          child: Padding(
            padding: EdgeInsets.all(spacing.padCard),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              spacing: spacing.s1,
              children: <Widget>[
                Text('This week', style: type.kicker(color: colors.ink.secondary)),
                Text('38 hours planned', style: type.title(color: colors.ink.primary)),
                Text('Two days off, Saturday and Sunday', style: type.bodySmall(color: colors.ink.secondary)),
              ],
            ),
          ),
        ),
        anchorEnd: variant == 'from-end',
      ),
    };
  }
}
