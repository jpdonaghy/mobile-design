import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import 'avatar_hue.dart';

/// Initials are this share of the diameter (avatar.md, Sizes / Dimensions).
const double _initialsRatio = 0.36;

/// The line height is forced to 1.0 (avatar.md, Sizes / Dimensions).
const double _initialsLineHeight = 1.0;

/// The tones of an avatar (avatar.md, Variants).
enum AuraAvatarTone {
  /// One of seven soft hues, picked from the initials.
  neutral,

  /// The brand fill.
  brand,

  /// The positive soft fill.
  pos,

  /// The warning soft fill.
  warn,
}

/// A circle showing up to two initials; it never shows a photo (avatar.md).
///
/// Inert: no press, hover or focus. [semanticLabel] is required; pass null when nearby content
/// already names the person, and the avatar is then hidden from assistive technology.
class AuraAvatar extends StatelessWidget {
  const AuraAvatar({
    super.key,
    required this.semanticLabel,
    this.initials = 'JM',
    this.size = 36,
    this.tone = AuraAvatarTone.neutral,
  }) : assert(semanticLabel == null || semanticLabel != '', 'semanticLabel must not be blank');

  /// The spoken name, or null for a decorative avatar.
  final String? semanticLabel;

  /// Identity text; cut to 2 characters and uppercased.
  final String initials;

  /// The diameter.
  final double size;

  final AuraAvatarTone tone;

  @override
  Widget build(BuildContext context) {
    assert(
      semanticLabel == null || semanticLabel!.trim().isNotEmpty,
      'semanticLabel must not be blank',
    );
    final aura = context.aura;
    final (Color fill, Color ink) = switch (tone) {
      AuraAvatarTone.neutral => () {
        final hue = aura.colors.avatar.values[avatarHueIndex(initials)];
        return (hue.fill, hue.ink);
      }(),
      AuraAvatarTone.brand => (aura.colors.brand.primary, aura.colors.brand.ink),
      AuraAvatarTone.pos => (aura.colors.positive.soft, aura.colors.positive.color),
      AuraAvatarTone.warn => (aura.colors.warning.soft, aura.colors.warning.color),
    };

    final Widget circle = AuraPart.around(
      id: 'circle',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: BoxDecoration(shape: BoxShape.circle, color: drawn ? fill : null),
        child: child,
      ),
      child: SizedBox.square(
        dimension: size,
        child: Center(
          child: AuraPart(
            id: 'initials',
            child: Text(
              avatarKey(initials),
              maxLines: 1,
              softWrap: false,
              overflow: TextOverflow.visible,
              // Fixed share of the diameter: the text size setting does not apply.
              textScaler: TextScaler.noScaling,
              style: aura.typography.label.copyWith(
                color: ink,
                fontSize: size * _initialsRatio,
                height: _initialsLineHeight,
              ),
            ),
          ),
        ),
      ),
    );

    final String? label = semanticLabel;
    if (label == null) return ExcludeSemantics(child: circle);
    return Semantics(container: true, label: label, excludeSemantics: true, child: circle);
  }
}
