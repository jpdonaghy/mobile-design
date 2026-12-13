import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';

/// What a progress bar or a progress ring says with its colour (progress-bar.md, Variants,
/// Tone). The caller picks it; neither widget changes it by itself.
enum AuraProgressTone {
  /// The default: uploads, steps, tasks.
  brand,

  /// An amount with no good or bad meaning.
  neutral,

  /// Done, when finishing is good news.
  positive,

  /// Close to a limit.
  warning,

  /// Failed, denied or over a limit.
  negative,
}

/// The two colours of one tone: the fill (the bar's fill and band, the ring's arc) and the
/// track under it.
typedef AuraProgressToneColors = ({Color fill, Color track});

/// Reads a tone's colours from the theme.
extension AuraProgressToneOf on AuraProgressTone {
  AuraProgressToneColors of(AuraColors colors) => switch (this) {
    // The brand and neutral tracks share the neutral tint: an empty track has to read on the
    // page and on a card (progress-bar.md, Variants).
    AuraProgressTone.brand => (fill: colors.brand.primary, track: colors.neutral.soft),
    AuraProgressTone.neutral => (fill: colors.ink.tertiary, track: colors.neutral.soft),
    AuraProgressTone.positive => (fill: colors.positive.color, track: colors.positive.soft),
    AuraProgressTone.warning => (fill: colors.warning.color, track: colors.warning.soft),
    AuraProgressTone.negative => (fill: colors.negative.color, track: colors.negative.soft),
  };
}
