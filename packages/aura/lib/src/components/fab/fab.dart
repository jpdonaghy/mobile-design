import 'dart:math' as math;

import 'package:flutter/foundation.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../icon/icon_glyph.dart';
import '../icon/icon_names.g.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';
import '../screen/screen.dart';

part 'fab_glass.dart';

/// Space between leading, label and detail (fab.md, Sizes / Dimensions: content gap).
const double _gap = 9;

/// The widest the pill may be, in circles (fab.md, Sizes: Pill max width).
const double _pillMaxCircles = 2.5;

/// What ends a label that was shortened to fit.
const String _ellipsis = '\u2026';

/// The widest the pill may be: 2.5 circles, and more by as much as the text is enlarged, so a
/// label that fits at the default size fits at every size (fab.md, Sizes: Pill max width).
double _pillWidest(BuildContext context, double height, TextStyle style) {
  final double size = style.fontSize!;
  return height * _pillMaxCircles * math.max(1, MediaQuery.textScalerOf(context).scale(size) / size);
}

/// What is left for the detail beside a leading glyph, with the label shortened to nothing.
double _pillDetailRoom(double widest, double height) => widest - height - _gap * 2;

/// The surface's edge, drawn over the content (fab.md, Anatomy 2).
const double _edgeWidth = 1;
const double _edgeAlpha = 0.12;

/// The surface scales to this while pressed (fab.md, States).
const double _pressScale = 0.95;

/// A face change resizes the surface over this (fab.md, Motion).
const Duration _resize = Duration(milliseconds: 240);

/// The two-layer shadow: scrim at an alpha, offset down, blur radius (fab.md, Variants: colours).
const double _shadowNearAlpha = 0.18;
const double _shadowNearDy = 6;
const double _shadowNearBlur = 20;
const double _shadowFarAlpha = 0.10;
const double _shadowFarDy = 2;
const double _shadowFarBlur = 6;

/// The two forms of the floating button (fab.md, Variants).
enum AuraFabVariant {
  /// A label, with an optional leading widget and live detail.
  pill,

  /// One icon.
  circle,
}

/// The screen's one floating action (fab.md): a pill with a label, or a circle with an icon.
///
/// It lives only in [AuraScreen.fab] (or under [AuraFabRegistry.specimen] in a preview); debug
/// builds throw anywhere else. Null [onPressed] draws it outlined and inert.
class AuraFab extends StatefulWidget {
  const AuraFab.pill({
    super.key,
    this.leading,
    required String this.label,
    this.detail,
    this.semanticLabel,
    required this.onPressed,
  }) : variant = AuraFabVariant.pill,
       icon = null;

  const AuraFab.circle({
    super.key,
    required AuraIconName this.icon,
    required String this.semanticLabel,
    required this.onPressed,
  }) : variant = AuraFabVariant.circle,
       leading = null,
       label = null,
       detail = null;

  final AuraFabVariant variant;

  /// Drawn before the label, usually a 24 px icon or a status dot in a 24 px box.
  final Widget? leading;

  final String? label;

  /// A live value after the label, such as a running timer.
  final String? detail;

  /// The circle's glyph.
  final AuraIconName? icon;

  /// The spoken name; a pill reads `"<label> <detail>"` without it.
  final String? semanticLabel;

  /// Null: inert.
  final VoidCallback? onPressed;

  /// The height of a pill and the diameter of the circle: 56.
  static double extentOf(BuildContext context) => context.aura.spacing.s9;

  /// The circle's glyph, and the size a leading glyph should take: 24.
  static double glyphOf(BuildContext context) => context.aura.spacing.s6;

  /// The ink on the chip, for a leading widget's colour.
  static Color foregroundOf(BuildContext context) => context.aura.colors.contrast.ink;

  /// The transparent tap padding on every side: 2.
  static double hitInsetOf(BuildContext context) => context.aura.spacing.s1 / 2;

  @override
  State<AuraFab> createState() => _AuraFabState();
}

class _AuraFabState extends State<AuraFab> with TickerProviderStateMixin {
  // 0 at rest, 1 pressed; press-in jumps, release eases.
  late final AnimationController _press = AnimationController(vsync: this);
  late final AnimationController _hover = AnimationController(vsync: this);
  late final Listenable _paint = Listenable.merge(<Listenable>[_press, _hover]);
  VoidCallback? _checkOut;
  final _SizeBox _faceSize = _SizeBox();
  final _SizeBox _leadingSize = _SizeBox();

  // Ours: the semantics node reads whether it holds focus from it.
  final FocusNode _focusNode = FocusNode(debugLabel: 'AuraFab');

  bool get _enabled => widget.onPressed != null;
  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void initState() {
    super.initState();
    _checkOut = AuraFabRegistry.debugCheckIn(context);
  }

  @override
  void didUpdateWidget(AuraFab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_enabled) {
      _press.value = 0;
      _hover.value = 0;
    }
  }

  @override
  void dispose() {
    _focusNode.dispose();
    _checkOut?.call();
    _press.dispose();
    _hover.dispose();
    super.dispose();
  }

  void _release() {
    final affordance = context.aura.affordance;
    if (_reduceMotion) {
      _press.value = 0;
    } else {
      _press.animateTo(0, duration: affordance.durFast, curve: affordance.easeOut);
    }
  }

  void _setHover(bool inside) {
    if (!mounted || !_enabled) return;
    final affordance = context.aura.affordance;
    final double target = inside ? 1 : 0;
    if (_reduceMotion) {
      _hover.value = target;
    } else {
      _hover.animateTo(target, duration: affordance.durFast, curve: affordance.easeOut);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_enabled && AuraGlass.of(context) == AuraGlassForm.full) return _buildGlass(context);
    final aura = context.aura;
    final chip = aura.colors.contrast;
    final bool enabled = _enabled;
    final AuraShownState? shown = enabled ? AuraShownState.maybeOf(context) : null;
    final Color fill = enabled ? chip.fill : aura.colors.surfaces.surface2;
    final Color ink = enabled ? chip.ink : aura.colors.ink.quaternary;
    final Color edge = enabled ? chip.ink.withValues(alpha: _edgeAlpha) : aura.colors.hairlines.line;
    final double hit = aura.spacing.s1 / 2;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final Color scrim = aura.colors.surfaces.scrim;
    final List<BoxShadow> shadows = enabled
        ? <BoxShadow>[
            BoxShadow(
              color: scrim.withValues(alpha: _shadowNearAlpha),
              offset: const Offset(0, _shadowNearDy),
              blurRadius: _shadowNearBlur,
            ),
            BoxShadow(
              color: scrim.withValues(alpha: _shadowFarAlpha),
              offset: const Offset(0, _shadowFarDy),
              blurRadius: _shadowFarBlur,
            ),
          ]
        : const <BoxShadow>[];

    final Widget face = widget.variant == AuraFabVariant.circle
        ? AuraPart.around(
            id: 'face',
            child: SizedBox.square(
              dimension: aura.spacing.s9,
              child: Center(
                child: AuraPart(
                  id: 'icon',
                  child: AuraIcon(name: widget.icon!, size: aura.spacing.s6, color: ink),
                ),
              ),
            ),
          )
        : _PillFace(
            leading: widget.leading,
            label: widget.label!,
            detail: widget.detail,
            ink: ink,
            height: aura.spacing.s9,
            padding: (aura.spacing.s9 - aura.spacing.s6) / 2,
          );

    final Duration resize = _reduceMotion ? Duration.zero : _resize;
    final Widget surface = AnimatedBuilder(
      animation: _paint,
      builder: (BuildContext context, Widget? child) {
        final double press = shown?.pressed == true ? 1 : _press.value;
        final double hover = shown?.hovered == true ? 1 : _hover.value;
        // A press replaces the hover wash.
        final Color wash = ink.withValues(alpha: ink.a * aura.affordance.hoverMix * hover * (1 - press));
        return Transform.scale(
          scale: 1 - (1 - _pressScale) * press,
          child: AuraPart.around(
            id: 'surface',
            builder: (BuildContext context, bool drawn, Widget inner) => DecoratedBox(
              decoration: drawn
                  ? BoxDecoration(color: fill, borderRadius: corners, boxShadow: shadows)
                  : const BoxDecoration(),
              child: ClipRRect(
                borderRadius: corners,
                child: DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: drawn
                      ? BoxDecoration(
                          color: wash,
                          borderRadius: corners,
                          border: Border.all(color: edge, width: _edgeWidth),
                        )
                      : const BoxDecoration(),
                  child: inner,
                ),
              ),
            ),
            child: child!,
          ),
        );
      },
      // The surface grows or shrinks toward the logical end when its face changes.
      child: AnimatedSize(
        duration: resize,
        curve: aura.motion.decelerate,
        alignment: AlignmentDirectional.centerEnd,
        child: face,
      ),
    );

    final String name = widget.semanticLabel ?? <String>[?widget.label, ?widget.detail].join(' ');
    return AuraPart.around(
      id: 'hit-area',
      child: AuraFocusable(
        focusNode: _focusNode,
        enabled: enabled,
        onActivate: widget.onPressed,
        includeSemantics: false,
        builder: (BuildContext context, bool focusVisible) => Semantics(
          container: true,
          button: true,
          enabled: enabled,
          label: name,
          excludeSemantics: true,
          onTap: widget.onPressed,
          focused: enabled ? _focusNode.hasPrimaryFocus : null,
          onFocus: enabled && defaultTargetPlatform != TargetPlatform.iOS ? _focusNode.requestFocus : null,
          child: MouseRegion(
            cursor: enabled ? SystemMouseCursors.click : MouseCursor.defer,
            onEnter: (_) => _setHover(true),
            onExit: (_) => _setHover(false),
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTapDown: enabled ? (_) => _press.value = 1 : null,
              onTapUp: enabled ? (_) => _release() : null,
              onTapCancel: enabled ? _release : null,
              onTap: widget.onPressed,
              child: Padding(
                padding: EdgeInsets.all(hit),
                child: AuraFocusRing(visible: focusVisible, borderRadius: corners, child: surface),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// The pill's face: leading, label and detail in 16 of padding, at least as wide as it is tall
/// and at most 2.5 times that, where the label shortens (fab.md, Anatomy 4; Sizes: Pill max
/// width).
class _PillFace extends StatelessWidget {
  const _PillFace({
    required this.leading,
    required this.label,
    required this.detail,
    required this.ink,
    required this.height,
    required this.padding,
  });

  final Widget? leading;
  final String label;
  final String? detail;
  final Color ink;
  final double height;
  final double padding;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final TextStyle style = aura.typography.tabular(aura.typography.label)(color: ink);
    final double widest = _pillWidest(context, height, style);
    final double detailRoom = _pillDetailRoom(widest, height);
    Widget text(String value, String id) => AuraPart(
      id: id,
      child: Text(value, style: style, softWrap: false, maxLines: 1, overflow: TextOverflow.ellipsis),
    );
    return AuraPart.around(
      id: 'face',
      child: ConstrainedBox(
        constraints: BoxConstraints(minWidth: height, maxWidth: widest, minHeight: height, maxHeight: height),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: padding),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              if (leading != null) ...<Widget>[
                AuraPart(id: 'leading', child: leading!),
                const SizedBox(width: _gap),
              ],
              Flexible(child: text(label, 'label')),
              if (detail != null) ...<Widget>[
                const SizedBox(width: _gap),
                ConstrainedBox(
                  constraints: BoxConstraints(maxWidth: detailRoom),
                  child: text(detail!, 'detail'),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
