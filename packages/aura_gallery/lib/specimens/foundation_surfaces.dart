import 'dart:math' as math;

import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import '../src/registry.dart';

/// The system's surfaces as the specs define them (radii-elevation-surfaces.md, overlays.md),
/// on one phone-sized screen at true proportions: fill, edge, radius and shadow from the theme,
/// and nothing drawn on them. Each surface is a part, so the Layers view can lift them apart in
/// the order the specs stack them.
final Specimen specimen = Specimen(
  id: 'foundation-surfaces',
  variants: const <String>['page', 'sheet', 'dialog', 'toast'],
  captions: const <String, String>{
    'page': 'The page, a band across its top, and a card on both.',
    'sheet': 'A sheet rises over a dimmed page.',
    'dialog': 'A dialog sits on a dimmed page.',
    'toast': 'A toast floats over everything.',
  },
  // Back to front, as overlays.md > Stacking rules has them: the page's own planes, then the
  // modal barrier, the modal surface on it, and the toast over everything.
  parts: const <SpecimenPart>[
    (id: 'paper', label: 'Paper'),
    (id: 'band', label: 'Band'),
    (id: 'card', label: 'Card'),
    (id: 'scrim', label: 'Scrim'),
    (id: 'sheet', label: 'Sheet'),
    (id: 'dialog', label: 'Dialog'),
    (id: 'toast', label: 'Toast'),
  ],
  measures: <SpecimenMeasure>[
    SpecimenMeasure.corner(
      id: 'card-corner',
      label: 'Card corner',
      part: 'card',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
    SpecimenMeasure.corner(
      id: 'sheet-corner',
      label: 'Sheet corner',
      part: 'sheet',
      corner: MeasureCorner.topStart,
      value: (AuraThemeData theme) => theme.radii.lg,
      token: 'radius.lg',
    ),
    const SpecimenMeasure.height(id: 'toast-height', label: 'Toast height', part: 'toast'),
  ],
  builder: (BuildContext context, SpecimenArgs args) => Surfaces(variant: args.variant),
);

// The diagram's own geometry: the screen it draws on and where the page's planes sit on it.
// Everything a surface draws comes from the theme.

/// A common phone screen, in logical pixels. The gallery scales it whole to fit its view.
const Size _screen = Size(390, 844);

/// The band runs across the top of the page, this share of the screen tall.
const double _bandHeight = 0.30;

/// The card rides over the band's lower edge, from this share of the screen down...
const double _cardTop = 0.235;

/// ...for this share of its height.
const double _cardHeight = 0.26;

/// sheet.md > Detents: a sheet opens at `half`, 0.68 of the height available to it.
const double _sheetHalfDetent = 0.68;

/// toast.md > Visual tokens: the pill's border is 1 px of `ink.onInverse` at 8%, which lifts it
/// off a near-black page. The toast spec states both values outright; no token carries them yet.
const double _toastRimWidth = 1;
const double _toastRimOpacity = 0.08;

/// The surfaces of one screen at true proportions.
class Surfaces extends StatelessWidget {
  const Surfaces({super.key, required this.variant});

  /// `page`, `sheet`, `dialog` or `toast`.
  final String variant;

  @override
  Widget build(BuildContext context) => SizedBox.fromSize(size: _screen, child: _Screen(variant: variant));
}

class _Screen extends StatelessWidget {
  const _Screen({required this.variant});

  final String variant;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors colors = aura.colors;
    final AuraSpacing spacing = aura.spacing;
    final Radius lg = Radius.circular(aura.radii.lg);
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    double line(TextStyle style) => scaler.scale(style.fontSize! * style.height!);

    final bool sheet = variant == 'sheet', dialog = variant == 'dialog', toast = variant == 'toast';

    // confirm-dialog.md: 24 all round; a one-line title, the gap, a two-line message, the gap
    // before the actions, one row of buttons. Text lines follow the reader's text size.
    final double dialogWidth = math.min(spacing.dialogMaxWidth, _screen.width - 2 * spacing.s6);
    final double dialogHeight =
        spacing.s6 +
        line(aura.typography.headlineSmall) +
        spacing.s2 +
        2 * line(aura.typography.bodySmall) +
        spacing.s6 +
        spacing.controlH +
        spacing.s6;
    // toast.md: one line of `body` between 12 above and below.
    final double toastHeight = line(aura.typography.body) + 2 * spacing.s3;

    return _surface(
      'paper',
      BoxDecoration(color: colors.surfaces.paper),
      child: Stack(
        fit: StackFit.expand,
        children: <Widget>[
          Positioned(
            top: 0,
            left: 0,
            right: 0,
            height: _screen.height * _bandHeight,
            child: _surface('band', BoxDecoration(color: colors.surfaces.canvas)),
          ),
          PositionedDirectional(
            start: spacing.padScreen,
            end: spacing.padScreen,
            top: _screen.height * _cardTop,
            height: _screen.height * _cardHeight,
            child: _surface(
              'card',
              BoxDecoration(
                color: aura.card.background,
                border: aura.card.border,
                borderRadius: BorderRadius.all(lg),
                boxShadow: aura.card.shadow,
              ),
            ),
          ),
          if (sheet || dialog)
            Positioned.fill(
              child: _surface(
                'scrim',
                BoxDecoration(color: aura.pageDim()),
              ),
            ),
          if (sheet)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: _screen.height * _sheetHalfDetent,
              child: _surface(
                'sheet',
                BoxDecoration(
                  color: colors.surfaces.surface,
                  borderRadius: BorderRadius.vertical(top: lg),
                ),
              ),
            ),
          if (dialog)
            Center(
              child: SizedBox(
                width: dialogWidth,
                height: dialogHeight,
                child: _surface(
                  'dialog',
                  BoxDecoration(
                    color: colors.surfaces.surface,
                    borderRadius: BorderRadius.all(lg),
                    boxShadow: aura.shadows.level3,
                  ),
                ),
              ),
            ),
          if (toast)
            Positioned(
              left: spacing.s4,
              right: spacing.s4,
              bottom: spacing.s2,
              height: toastHeight,
              child: _surface(
                'toast',
                BoxDecoration(
                  color: colors.surfaces.inverse,
                  border: Border.all(
                    color: colors.ink.onInverse.withValues(alpha: _toastRimOpacity),
                    width: _toastRimWidth,
                  ),
                  borderRadius: BorderRadius.all(lg),
                  boxShadow: aura.shadows.level2,
                ),
              ),
            ),
        ],
      ),
    );
  }
}

/// One surface: its own paint when drawn, and whatever rests on it either way.
Widget _surface(String id, BoxDecoration decoration, {Widget child = const SizedBox.expand()}) => AuraPart.around(
  id: id,
  builder: (BuildContext context, bool drawn, Widget child) =>
      DecoratedBox(decoration: drawn ? decoration : const BoxDecoration(), child: child),
  child: child,
);
