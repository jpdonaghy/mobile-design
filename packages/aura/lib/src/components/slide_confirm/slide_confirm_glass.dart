// The slide confirm in `material: glass` (slide-confirm.md, Glass): the track is the rail of a
// lens field and the thumb is its one lens. Where the thumb is, the commit and the phases stay in
// slide_confirm.dart; this file draws them and opens the lens.
import 'dart:math' as math;

import 'package:flutter/physics.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../glass/lens_scene.dart' show grownRail, kThroughSteps, stepSwell;
import '../part/part.dart';
import '../pressable/shown_state.dart';
import 'slide_confirm_pieces.dart';

/// Open, the thumb is a capsule this wide and this tall about its centre: 18 more across and 12
/// more up and down at each side than its 50 circle (slide-confirm.md, Glass: Press).
const double _openWidth = 86;
const double _openHeight = 74;

/// Open, the thumb is glass tinted with its fill at this share (Glass: `thumb`).
const double _openTint = 0.6;

/// A glide keeps the lens open until it is this share of the thumb's width from where it is
/// going: the rule a lens track's lens travels by (the glass primitive, States: Let go).
const double _arrived = 0.06;

/// A glass spring as Flutter's: mass 1, stiffness omega squared, damping 2 x zeta x omega.
SpringDescription slideConfirmSpring(AuraGlassSpring spring) => SpringDescription(
  mass: 1,
  stiffness: spring.omega * spring.omega,
  damping: 2 * spring.zeta * spring.omega,
);

/// The track and the thumb in glass. [travel] is the thumb's place, 0 at the start and 1 at the
/// end. The lens opens while the thumb is [held] and [live], while the gallery holds it pressed,
/// and while it glides to a [goal] the person sent it to.
class SlideConfirmGlassTrack extends StatefulWidget {
  const SlideConfirmGlassTrack({
    super.key,
    required this.look,
    required this.glyph,
    required this.label,
    required this.labelOpacity,
    required this.travel,
    required this.goal,
    required this.held,
    required this.live,
    required this.height,
    required this.thumb,
    required this.onExtent,
    required this.handle,
  });

  final SlideConfirmLook look;
  final SlideConfirmGlyph glyph;
  final String label;

  /// The label's opacity with the thumb at a place along its travel.
  final double Function(double travel) labelOpacity;
  final Animation<double> travel;

  /// Where a glide the person started is taking the thumb; null when none is.
  final double? goal;
  final bool held;

  /// Whether the thumb takes a press.
  final bool live;

  /// The track's height, also the label's room at each side; the thumb's diameter.
  final double height;
  final double thumb;

  /// Told at layout how far the thumb can travel.
  final ValueChanged<double> onExtent;

  /// Wraps the thumb in the gestures that drag it.
  final Widget Function(Widget thumb) handle;

  @override
  State<SlideConfirmGlassTrack> createState() => _SlideConfirmGlassTrackState();
}

class _SlideConfirmGlassTrackState extends State<SlideConfirmGlassTrack> with TickerProviderStateMixin {
  /// How open the lens is, 0 closed to 1 open; the press spring overshoots both.
  late final AnimationController _open = AnimationController.unbounded(vsync: this);
  double _aimed = 0;

  /// The label's text swap: the text it had fades out as the new one fades in (Motion).
  late final AnimationController _swap = AnimationController(
    vsync: this,
    duration: slideConfirmSettle,
    value: 1,
  );
  String? _was;
  late Listenable _ticks;

  bool _shown = false;
  double _extent = 0;

  /// Whether the gallery draws the track and the label: both are painted here.
  bool _trackDrawn = true;
  bool _labelDrawn = true;

  final _LabelText _text = _LabelText();
  final _LabelText _wasText = _LabelText();

  @override
  void initState() {
    super.initState();
    _listen();
  }

  void _listen() {
    widget.travel.addListener(_aim);
    _ticks = Listenable.merge(<Listenable>[widget.travel, _open, _swap]);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _shown = AuraShownState.maybeOf(context)?.pressed ?? false;
    _aim();
  }

  @override
  void didUpdateWidget(SlideConfirmGlassTrack oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.travel != widget.travel) {
      oldWidget.travel.removeListener(_aim);
      _listen();
    }
    if (oldWidget.label != widget.label) {
      _was = oldWidget.label;
      _swap.forward(from: 0);
    }
    _aim();
  }

  @override
  void dispose() {
    widget.travel.removeListener(_aim);
    _open.dispose();
    _swap.dispose();
    _text.dispose();
    _wasText.dispose();
    super.dispose();
  }

  bool get _wantOpen {
    if (widget.live && (widget.held || _shown)) return true;
    final double? goal = widget.goal;
    if (goal == null) return false;
    return (widget.travel.value - goal).abs() * _extent > _arrived * widget.thumb;
  }

  /// Opens or closes the lens on the theme's press spring, from where and how fast it is now.
  void _aim() {
    final double target = _wantOpen ? 1 : 0;
    if (target == _aimed) return;
    _aimed = target;
    _open.animateWith(
      SpringSimulation(
        slideConfirmSpring(context.aura.glass.springPress),
        _open.value,
        target,
        _open.velocity,
        snapToEnd: true,
      ),
    );
  }

  /// The gallery's part filter for a piece painted here: taken on the next frame.
  void _drawn(String id, bool drawn) {
    if ((id == 'track' ? _trackDrawn : _labelDrawn) == drawn) return;
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (!mounted) return;
      setState(() {
        if (id == 'track') {
          _trackDrawn = drawn;
        } else {
          _labelDrawn = drawn;
        }
      });
    });
  }

  @override
  Widget build(BuildContext context) => SizedBox(
    height: widget.height,
    child: LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final double width = constraints.maxWidth;
        _extent = math.max(width - widget.height, 0);
        widget.onExtent(_extent);
        return AnimatedBuilder(
          animation: _ticks,
          builder: (BuildContext context, Widget? _) {
            final double travel = widget.travel.value;
            // The label fades towards where the thumb is over `durFast`, as the flat one does.
            return TweenAnimationBuilder<double>(
              tween: Tween<double>(end: widget.labelOpacity(travel)),
              duration: context.aura.affordance.durFast,
              builder: (BuildContext context, double opacity, Widget? _) =>
                  _field(context, width, travel, opacity),
            );
          },
        );
      },
    ),
  );

  Widget _field(BuildContext context, double width, double travel, double opacity) {
    final AuraThemeData aura = context.aura;
    final SlideConfirmLook look = widget.look;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final double height = widget.height;
    final double size = widget.thumb;
    final double inset = (height - size) / 2;
    final double along = inset + travel * _extent;
    final Rect thumb = Rect.fromLTWH(rtl ? width - along - size : along, inset, size, size);
    final Rect rail = Offset.zero & Size(width, height);
    final double radius = math.min(aura.radii.pill, height / 2);
    final double open = _open.value;
    final Offset grow = Offset((_openWidth - size) / 2, (_openHeight - size) / 2);
    // The rail grows by `trackSwell` of its height all round, and at its ends by what keeps the
    // open lens concentric with them (glass.md, Tokens > Press). The field swells its fill by
    // the same rule; the border painted here follows it.
    final double side = height * aura.glass.trackSwell / 2;
    final Offset fullSwell = Offset(math.max(0, grow.dx - grow.dy) + side, side);
    // The lens's pictures are taken in steps of its press (the glass primitive, Layout &
    // behaviour); what is painted into them keeps to the same steps.
    final int step = (open.clamp(0.0, 1.0) * kThroughSteps).round();
    double stepped(double v) => (v * kThroughSteps).round() / kThroughSteps;

    final double room = math.max(width - 2 * height, 0);
    final TextStyle style = DefaultTextStyle.of(context).style
        .merge(slideConfirmLabelStyle(aura, look.label));
    final TextPainter text = _text.lay(context, widget.label, style, room);
    final double swap = _swap.value;
    final String? was = swap < 1 ? _was : null;
    final TextPainter? wasText = was == null ? null : _wasText.lay(context, was, style, room);

    final _Rail drawing = _Rail(
      rail: rail,
      radius: radius,
      swell: fullSwell * open.clamp(0.0, 1.15),
      seenSwell: stepSwell(fullSwell, step),
      thumb: thumb,
      look: look,
      labelAt: (TextPainter p) => Offset(height + (room - p.width) / 2, (height - p.height) / 2),
      text: _labelDrawn ? text : null,
      wasText: _labelDrawn ? wasText : null,
      alpha: opacity * (wasText == null ? 1 : swap),
      wasAlpha: opacity * (1 - swap),
      seenAlpha: stepped(opacity) * (wasText == null ? 1 : stepped(swap)),
      seenWasAlpha: stepped(opacity) * (1 - stepped(swap)),
      shadow: 1 - open.clamp(0.0, 1.0),
      border: _trackDrawn,
    );

    final Widget field = AuraLensField(
      lenses: <AuraFieldLens>[AuraFieldLens(box: thumb, openness: open, grow: grow)],
      look: AuraLensTrackLook(
        track: _trackDrawn ? look.track : look.track.withValues(alpha: 0),
        thumb: look.thumb,
        line: look.thumb,
        lineWidth: 0,
        // What the lens reads changes with these; the swell's step is the field's own.
        contentKey: (
          text,
          wasText,
          drawing.seenAlpha,
          drawing.seenWasAlpha,
          look.label,
          look.border,
          _trackDrawn,
          _labelDrawn,
        ),
      ),
      rail: rail,
      railRadius: radius,
      paintBeneath: (Canvas canvas, Size size, AuraLensLayer layer) => drawing.paint(canvas, layer),
      child: Stack(
        children: <Widget>[
          // The label is painted on the rail; its part is the room it is centred in.
          Positioned.fill(
            child: Padding(
              padding: EdgeInsetsDirectional.symmetric(horizontal: height),
              child: AuraPart.around(
                id: 'label',
                builder: (BuildContext context, bool drawn, Widget child) {
                  _drawn('label', drawn);
                  return child;
                },
                child: const SizedBox.expand(),
              ),
            ),
          ),
          // The lens is the thumb's fill; the glyph rides over it, open or closed, and the box
          // takes the drag.
          Positioned.fromRect(
            rect: thumb,
            child: widget.handle(
              SlideConfirmThumb(
                look: SlideConfirmLook(
                  track: look.track,
                  border: look.border,
                  thumb: look.thumb.withValues(alpha: 0),
                  glyph: look.glyph,
                  shadow: look.shadow.withValues(alpha: 0),
                  label: look.label,
                ),
                glyph: widget.glyph,
              ),
            ),
          ),
        ],
      ),
    );
    return AuraPart.around(
      id: 'track',
      builder: (BuildContext context, bool drawn, Widget child) {
        _drawn('track', drawn);
        return child;
      },
      child: field,
    );
  }
}

/// What is painted on the rail on one frame: on screen ([AuraLensLayer.rest]), and in the picture
/// the open lens bends ([AuraLensLayer.through]).
class _Rail {
  const _Rail({
    required this.rail,
    required this.radius,
    required this.swell,
    required this.seenSwell,
    required this.thumb,
    required this.look,
    required this.labelAt,
    required this.text,
    required this.wasText,
    required this.alpha,
    required this.wasAlpha,
    required this.seenAlpha,
    required this.seenWasAlpha,
    required this.shadow,
    required this.border,
  });

  final Rect rail;
  final double radius;

  /// How far the rail has grown on screen, and in the lens's picture.
  final Offset swell;
  final Offset seenSwell;
  final Rect thumb;
  final SlideConfirmLook look;
  final Offset Function(TextPainter text) labelAt;

  /// The label, and the text it is fading from; null when not drawn.
  final TextPainter? text;
  final TextPainter? wasText;
  final double alpha;
  final double wasAlpha;

  /// The same, in the lens's picture: in its steps.
  final double seenAlpha;
  final double seenWasAlpha;

  /// How much of the flat thumb's shadow is left: it goes as the lens opens.
  final double shadow;
  final bool border;

  void paint(Canvas canvas, AuraLensLayer layer) {
    if (layer == AuraLensLayer.through) {
      _border(canvas, seenSwell);
      _label(canvas, seenAlpha, seenWasAlpha);
      // Open, the thumb is glass tinted with its fill. Laid over all it reads, the tint is
      // what the shader's own tint would be: glass mixed with the fill (Glass: `thumb`).
      canvas.drawPaint(Paint()..color = look.thumb.withValues(alpha: look.thumb.a * _openTint));
      return;
    }
    // As the flat track stacks them: the label, the thumb's shadow cut to the track, the border.
    _label(canvas, alpha, wasAlpha);
    if (shadow > 0 && look.shadow.a > 0) {
      final BoxShadow cast = slideConfirmThumbShadow(look.shadow.withValues(alpha: look.shadow.a * shadow));
      canvas.save();
      canvas.clipRRect(grownRail(rail, radius, swell));
      canvas.drawCircle(
        thumb.center + cast.offset,
        thumb.shortestSide / 2 + cast.spreadRadius,
        cast.toPaint(),
      );
      canvas.restore();
    }
    _border(canvas, swell);
  }

  void _border(Canvas canvas, Offset grown) {
    if (!border) return;
    final RRect edge = grownRail(rail, radius, grown);
    canvas.drawDRRect(edge, edge.deflate(slideConfirmBorderWidth), Paint()..color = look.border);
  }

  void _label(Canvas canvas, double alpha, double wasAlpha) {
    _text(canvas, wasText, wasAlpha);
    _text(canvas, text, alpha);
  }

  void _text(Canvas canvas, TextPainter? text, double alpha) {
    if (text == null || alpha <= 0) return;
    final Offset at = labelAt(text);
    if (alpha >= 1) {
      text.paint(canvas, at);
      return;
    }
    canvas.saveLayer(rail, Paint()..color = look.label.withValues(alpha: alpha));
    text.paint(canvas, at);
    canvas.restore();
  }
}

/// The label laid out as the flat label's text is: one line, centred, ellipsised in its room.
class _LabelText {
  TextPainter? _painter;
  Object? _key;

  TextPainter lay(BuildContext context, String text, TextStyle style, double room) {
    final DefaultTextStyle defaults = DefaultTextStyle.of(context);
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final TextDirection direction = Directionality.of(context);
    final Locale? locale = Localizations.maybeLocaleOf(context);
    final TextHeightBehavior? behaviour =
        defaults.textHeightBehavior ?? DefaultTextHeightBehavior.maybeOf(context);
    final Object key = (text, style, scaler, direction, locale, behaviour, defaults.textWidthBasis, room);
    final TextPainter? kept = _painter;
    if (kept != null && key == _key) return kept;
    kept?.dispose();
    _key = key;
    return _painter = TextPainter(
      text: TextSpan(text: text, style: style),
      textAlign: TextAlign.center,
      textDirection: direction,
      textScaler: scaler,
      maxLines: 1,
      ellipsis: '…',
      locale: locale,
      textWidthBasis: defaults.textWidthBasis,
      textHeightBehavior: behaviour,
    )..layout(maxWidth: room);
  }

  void dispose() => _painter?.dispose();
}
