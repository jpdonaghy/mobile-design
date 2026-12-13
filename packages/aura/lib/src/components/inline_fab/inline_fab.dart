import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../part/part.dart';
import '../pressable/shown_state.dart';

/// Space between leading, label and detail (inline-fab.md, Sizes / Dimensions: gap).
const double _gap = 9;

/// The surface's edge, drawn over the content (inline-fab.md, Anatomy 2).
const double _edgeWidth = 1;
const double _edgeAlpha = 0.12;

/// The surface scales to this while pressed (inline-fab.md, States).
const double _pressScale = 0.95;

/// A face change resizes the surface over this (inline-fab.md, Motion).
const Duration _resize = Duration(milliseconds: 240);

/// The floating action pill placed in a card's layout (inline-fab.md): same look as the floating
/// button, at the card's control height, with no shadow.
///
/// Allowed only in a section container; it takes no part in the screen's single-button slot.
/// Null [onPressed] draws it outlined and inert.
class AuraInlineFab extends StatefulWidget {
  const AuraInlineFab({
    super.key,
    this.leading,
    required this.label,
    this.detail,
    this.semanticLabel,
    required this.onPressed,
  });

  /// Drawn before the label, in [foregroundOf]: an icon at [glyphOf] or a status dot in a
  /// [glyphOf] box.
  final Widget? leading;

  final String label;

  /// A live value after the label, such as a running timer.
  final String? detail;

  /// The spoken name; reads `"<label> <detail>"` without it.
  final String? semanticLabel;

  /// Null: inert.
  final VoidCallback? onPressed;

  /// The height, and the least width: `controlH` (48, 40 or 52 by density).
  static double extentOf(BuildContext context) => context.aura.spacing.controlH;

  /// The size of a leading glyph: 20.
  static double glyphOf(BuildContext context) => context.aura.spacing.s5;

  /// The ink on the chip, for a leading widget's colour.
  static Color foregroundOf(BuildContext context) => context.aura.colors.contrast.ink;

  @override
  State<AuraInlineFab> createState() => _AuraInlineFabState();
}

class _AuraInlineFabState extends State<AuraInlineFab> with SingleTickerProviderStateMixin {
  // 0 at rest, 1 pressed; press-in jumps, release eases.
  late final AnimationController _press = AnimationController(vsync: this);

  // Ours: the semantics node reads whether it holds focus from it.
  final FocusNode _focusNode = FocusNode(debugLabel: 'AuraInlineFab');

  bool get _enabled => widget.onPressed != null;
  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void didUpdateWidget(AuraInlineFab oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!_enabled) _press.value = 0;
  }

  @override
  void dispose() {
    _focusNode.dispose();
    _press.dispose();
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

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final chip = aura.colors.contrast;
    final bool enabled = _enabled;
    final AuraShownState? shown = enabled ? AuraShownState.maybeOf(context) : null;
    final Color fill = enabled ? chip.fill : aura.colors.surfaces.surface2;
    final Color ink = enabled ? chip.ink : aura.colors.ink.quaternary;
    final Color edge = enabled ? chip.ink.withValues(alpha: _edgeAlpha) : aura.colors.hairlines.line;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final double height = aura.spacing.controlH;
    final double floor = aura.affordance.standardTapTarget;
    final double padding = (height - aura.spacing.s5) / 2;
    final TextStyle style = aura.typography.tabular(aura.typography.label)(color: ink);
    Widget text(String value, String id) => AuraPart(
      id: id,
      child: Text(value, style: style, softWrap: false, overflow: TextOverflow.visible),
    );

    final Widget face = AuraPart.around(
      id: 'face',
      child: ConstrainedBox(
        constraints: BoxConstraints(minWidth: height, minHeight: height, maxHeight: height),
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(horizontal: padding),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            children: <Widget>[
              if (widget.leading != null) ...<Widget>[
                AuraPart(id: 'leading', child: widget.leading!),
                const SizedBox(width: _gap),
              ],
              text(widget.label, 'label'),
              if (widget.detail != null) ...<Widget>[
                const SizedBox(width: _gap),
                text(widget.detail!, 'detail'),
              ],
            ],
          ),
        ),
      ),
    );

    final Duration resize = _reduceMotion ? Duration.zero : _resize;
    final Widget surface = AnimatedBuilder(
      animation: _press,
      builder: (BuildContext context, Widget? child) {
        final double press = shown?.pressed == true ? 1 : _press.value;
        return Transform.scale(
          scale: 1 - (1 - _pressScale) * press,
          child: AuraPart.around(
            id: 'surface',
            builder: (BuildContext context, bool drawn, Widget inner) => DecoratedBox(
              decoration: drawn ? BoxDecoration(color: fill, borderRadius: corners) : const BoxDecoration(),
              child: ClipRRect(
                borderRadius: corners,
                child: DecoratedBox(
                  position: DecorationPosition.foreground,
                  decoration: drawn
                      ? BoxDecoration(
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

    final String name = widget.semanticLabel ?? <String>[widget.label, ?widget.detail].join(' ');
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
            child: GestureDetector(
              behavior: HitTestBehavior.opaque,
              onTapDown: enabled ? (_) => _press.value = 1 : null,
              onTapUp: enabled ? (_) => _release() : null,
              onTapCancel: enabled ? _release : null,
              onTap: widget.onPressed,
              child: ConstrainedBox(
                constraints: BoxConstraints(minWidth: floor, minHeight: floor),
                child: Center(
                  widthFactor: 1,
                  heightFactor: 1,
                  child: AuraFocusRing(visible: focusVisible, borderRadius: corners, child: surface),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
