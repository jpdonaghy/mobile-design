import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The chevron's size (card.md, Sizes / Dimensions).
const double _chevronSize = 22;

/// A per-instance shadow, replacing only the card style's shadow (card.md, Variants).
enum AuraCardElevation {
  /// No shadow.
  level0,

  /// Subtle: the default card style's shadow.
  level1,

  /// Raised: the elevated card style's shadow.
  level2,

  /// Overlay depth.
  level3,
}

/// A container for one record that comes from outside the current page (card.md).
///
/// Its surface follows the theme's card axis. Static, it is a plain shell; with [onTap] or
/// [onLongPress] the whole card is one tap target, named by [semanticLabel], and a trailing
/// chevron shows when [onTap] is set.
class AuraCard extends StatelessWidget {
  const AuraCard({
    super.key,
    required this.child,
    this.media,
    this.onTap,
    this.onLongPress,
    this.semanticLabel,
    this.elevation,
    this.fillBody = false,
  }) : assert(
         (onTap == null && onLongPress == null) || semanticLabel != null,
         'An interactive card needs a semanticLabel.',
       );

  /// Content owned by the represented object.
  final Widget child;

  /// Edge-to-edge media before the padded body.
  final Widget? media;

  /// Whole-card tap; shows the chevron.
  final VoidCallback? onTap;

  /// Whole-card long press; no chevron.
  final VoidCallback? onLongPress;

  /// The spoken name; required when the card is interactive.
  final String? semanticLabel;

  /// Replaces the card style's shadow for this card; null keeps the theme's.
  final AuraCardElevation? elevation;

  /// With [media] and an exact height, the body takes the space below the media.
  final bool fillBody;

  bool get _interactive => onTap != null || onLongPress != null;

  @override
  Widget build(BuildContext context) {
    if (onTap == null) return _card(context, null, null);
    final BorderRadius corners = BorderRadius.circular(context.aura.radii.lg);
    return _CardFocus(
      corners: corners,
      builder: (FocusNode node, ValueChanged<bool> onFocusChange) => _card(context, node, onFocusChange),
    );
  }

  Widget _card(BuildContext context, FocusNode? focus, ValueChanged<bool>? onFocusChange) {
    final aura = context.aura;
    final tokens = aura.card;
    final BorderRadius corners = BorderRadius.circular(aura.radii.lg);
    final List<BoxShadow> shadow = switch (elevation) {
      null => tokens.shadow,
      AuraCardElevation.level0 => aura.shadows.level0,
      AuraCardElevation.level1 => aura.shadows.level1,
      AuraCardElevation.level2 => aura.shadows.level2,
      AuraCardElevation.level3 => aura.shadows.level3,
    };

    final Widget bodyRow = Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: <Widget>[
        Expanded(child: child),
        if (onTap != null) ...<Widget>[
          SizedBox(width: aura.spacing.s3),
          AuraPart(
            id: 'chevron',
            child: AuraIcon(
              name: AuraIconName.chevron,
              size: _chevronSize,
              color: aura.colors.ink.quaternary,
            ),
          ),
        ],
      ],
    );
    Widget body(bool expand) {
      final Widget padded = AuraPart.around(
        id: 'body',
        child: Padding(padding: EdgeInsets.all(aura.spacing.padCard), child: bodyRow),
      );
      return expand ? Expanded(child: padded) : padded;
    }

    Widget content(bool expand) {
      if (media == null) return body(false);
      return Column(
        mainAxisSize: expand ? MainAxisSize.max : MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          AuraPart(id: 'media', child: media!),
          body(expand),
        ],
      );
    }

    // The press stays inside the clip, so its wash is cut by the card's corners as it always was.
    // Its focus ring is drawn outside the clip by [_CardFocus], which a clip would cut.
    Widget wrapPress(Widget c) => !_interactive
        ? c
        : AuraPressable(
            onTap: onTap,
            onLongPress: onLongPress,
            treatment: AuraPressTreatment.tint,
            borderRadius: corners,
            semanticLabel: semanticLabel,
            excludeChildSemantics: true,
            enforceMinTapTarget: false,
            beatBeforeTap: true,
            focusNode: focus,
            onFocusChange: onFocusChange,
            // The ring is not drawn here.
            focusBuilder: (BuildContext context, bool focusVisible, Widget child) => child,
            child: c,
          );

    // Only a card that may fill its body asks for its constraints, so the others can still be
    // measured by intrinsic passes.
    final Widget inside = fillBody && media != null
        ? LayoutBuilder(
            builder: (BuildContext context, BoxConstraints constraints) =>
                wrapPress(content(constraints.hasTightHeight)),
          )
        : wrapPress(content(false));

    // The surface paints outside the clip so the shadow is not cut; the border paints over the
    // clipped content, inside the box.
    return AuraPart.around(
      id: 'surface',
      builder: (BuildContext context, bool drawn, Widget inner) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(color: tokens.background, borderRadius: corners, boxShadow: shadow)
            : const BoxDecoration(),
        child: DecoratedBox(
          position: DecorationPosition.foreground,
          decoration: drawn
              ? BoxDecoration(
                  borderRadius: corners,
                  border: Border.all(color: tokens.borderColor, width: tokens.borderWidth),
                )
              : const BoxDecoration(),
          child: inner,
        ),
      ),
      child: AuraPart.around(
        id: 'clip',
        builder: (BuildContext context, bool drawn, Widget inner) =>
            drawn ? ClipRRect(borderRadius: corners, child: inner) : inner,
        child: inside,
      ),
    );
  }
}

/// Holds the card's focus and draws its canonical ring round the whole card, outside the clip that
/// would cut it (card.md, States: Focused). The press inside takes the keys and the node.
class _CardFocus extends StatefulWidget {
  const _CardFocus({required this.corners, required this.builder});

  final BorderRadius corners;
  final Widget Function(FocusNode node, ValueChanged<bool> onFocusChange) builder;

  @override
  State<_CardFocus> createState() => _CardFocusState();
}

class _CardFocusState extends State<_CardFocus> {
  final FocusNode _node = FocusNode(debugLabel: 'AuraCard');
  bool _focused = false;

  @override
  void initState() {
    super.initState();
    AuraKeyboardFocus.addListener(_onKeyboardFocus);
  }

  @override
  void dispose() {
    AuraKeyboardFocus.removeListener(_onKeyboardFocus);
    _node.dispose();
    super.dispose();
  }

  void _onKeyboardFocus() {
    if (_focused && mounted) setState(() {});
  }

  void _onFocusChange(bool focused) => setState(() => _focused = focused);

  @override
  Widget build(BuildContext context) => AuraFocusRing(
    visible: _focused && AuraKeyboardFocus.shown,
    borderRadius: widget.corners,
    child: widget.builder(_node, _onFocusChange),
  );
}
