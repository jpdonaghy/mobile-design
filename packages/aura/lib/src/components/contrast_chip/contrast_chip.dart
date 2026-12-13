import '../../theme/theme.dart';

/// The colours of a small thing that floats over any page (contrast-chip.md): `fill`, `ink`,
/// `positive`, `warning` and `muted`. Dark on a light page, light on a dark one.
///
/// The name the spec gives the set the theme already carries as `colors.contrast`.
typedef AuraContrastChip = AuraContrastColors;

/// The contrast chip colours for [theme] (contrast-chip.md, Contract).
///
/// `fill` and `ink` come from [theme] itself: `surfaces.inverse` and `ink.onInverse` when it is
/// light, `ink.primary` and `surfaces.paper` when it is dark. `positive`, `warning` and `muted`
/// (an idle status) come from the same palette at the opposite brightness, so they stay visible
/// on the chip. Only palette and brightness change the result.
///
/// Call it at build time with the theme in force, as `auraContrastChip(context.aura)`.
AuraContrastChip auraContrastChip(AuraThemeData theme) => theme.colors.contrast;
