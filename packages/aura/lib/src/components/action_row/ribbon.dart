// The Ribbon card: `card` and `compact` (action-row.md, Anatomy: Ribbon card; Sizes: Ribbon card).
import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../kicker/kicker.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../spinner/spinner.dart';
import 'action_row.dart';
import 'artwork.dart';
import 'shared.dart';

/// The lane's seam: its logical-start border, or a footer's top border (action-row.md, Sizes:
/// Ribbon card, Action lane).
const double _seam = 1;

/// The busy lane's spinner, in the 24 glyph box (action-row.md, Sizes: Lane glyph).
const double _laneSpinner = 20;

/// The support spinner's inset from the top of the support line (action-row.md, Sizes: Support).
const double _spinnerTop = 2;

bool _has(String? text) => text != null && text.trim().isNotEmpty;

/// Where the lane goes and how much room its label gets (action-row.md, Sizes: Ribbon card,
/// the footer rule).
typedef _LaneFit = ({bool footer, double padInline});

/// The Ribbon card: the face, the action lane at its side or as a footer, on one rounded,
/// clipped, bordered, shadowed surface. It lays out by its own width.
class ActionRowRibbon extends StatelessWidget {
  const ActionRowRibbon({super.key, required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final bool compact = row.variant == AuraActionRowVariant.compact;
    final String? cta = row.cta;
    // Busy keeps the lane even without a callback; otherwise no callback, no lane.
    final bool hasLane = cta != null && (row.onPressed != null || row.busy);

    return _Surface(
      settled: row.tone == AuraActionRowTone.settled,
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints constraints) {
          assert(
            constraints.hasBoundedWidth,
            'The card and compact action rows lay out by their width: give them a bounded one.',
          );
          final bool narrow = constraints.maxWidth <= spacing.actionRowNarrowCardWidth;
          final double inset = narrow ? spacing.actionRowInsetNarrow : spacing.actionRowInset;
          final double laneWidth = narrow ? spacing.actionRowLaneWidthNarrow : spacing.actionRowLaneWidth;
          final _LaneFit? fit = hasLane ? _fit(context, cta, laneWidth) : null;
          final bool footer = fit?.footer ?? false;

          final Widget face = compact
              ? _CompactFace(row: row, inset: inset)
              : _CardFace(row: row, inset: inset);
          // One shape whatever the lane does, so the face keeps its state (and its cross-fades)
          // as the lane comes and goes.
          return IntrinsicHeight(
            child: Flex(
              direction: footer ? Axis.vertical : Axis.horizontal,
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                Flexible(
                  key: const ValueKey<String>('face'),
                  flex: footer ? 0 : 1,
                  fit: FlexFit.tight,
                  child: face,
                ),
                if (fit != null)
                  SizedBox(
                    key: const ValueKey<String>('lane'),
                    width: footer ? null : laneWidth,
                    child: _Lane(row: row, cta: cta!, fit: fit, compact: compact, faceInset: inset),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }

  /// A footer at large text, or when the widest word of [cta] does not fit the lane with 12 of
  /// padding or with 4; otherwise a side lane with the larger padding that fits.
  _LaneFit _fit(BuildContext context, String cta, double laneWidth) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final double base = aura.typography.body.fontSize!;
    if (scaler.scale(base) / base >= spacing.actionRowFooterTextScale) return (footer: true, padInline: 0);
    final TextDirection direction = Directionality.of(context);
    double word = 0;
    for (final String w in cta.split(RegExp(r'\s+'))) {
      if (w.isEmpty) continue;
      final TextPainter painter = TextPainter(
        text: TextSpan(text: w, style: aura.typography.label),
        textDirection: direction,
        textScaler: scaler,
        maxLines: 1,
      )..layout();
      word = math.max(word, painter.width);
      painter.dispose();
    }
    for (final double pad in <double>[spacing.actionRowLanePadInline, spacing.s1]) {
      if (word <= laneWidth - 2 * pad - _seam) return (footer: false, padInline: pad);
    }
    return (footer: true, padInline: 0);
  }
}

/// `surfaces.surface`, `radius.lg`, clipped; level 2 shadow, level 1 settled; the hairline drawn
/// over the content (action-row.md, Sizes: Ribbon card, Surface).
class _Surface extends StatelessWidget {
  const _Surface({required this.settled, required this.child});

  final bool settled;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final BorderRadius corners = BorderRadius.circular(aura.radii.lg);
    return TweenAnimationBuilder<List<BoxShadow>>(
      tween: _ShadowTween(end: settled ? aura.shadows.level1 : aura.shadows.level2),
      duration: actionRowDuration(context, aura.motion.durMedium),
      curve: aura.motion.decelerate,
      child: ClipRRect(borderRadius: corners, child: child),
      builder: (BuildContext context, List<BoxShadow> shadow, Widget? clipped) => AuraPart.around(
        id: 'surface',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(color: aura.colors.surfaces.surface, borderRadius: corners, boxShadow: shadow)
              : const BoxDecoration(),
          child: DecoratedBox(
            position: DecorationPosition.foreground,
            decoration: drawn
                ? BoxDecoration(
                    borderRadius: corners,
                    border: Border.all(color: aura.colors.hairlines.line, width: aura.card.borderWidth),
                  )
                : const BoxDecoration(),
            child: child,
          ),
        ),
        child: clipped!,
      ),
    );
  }
}

class _ShadowTween extends Tween<List<BoxShadow>> {
  _ShadowTween({super.end});

  @override
  List<BoxShadow> lerp(double t) => BoxShadow.lerpList(begin, end, t)!;
}

/// The art the lifecycle puts in the slot: error, then busy, then settled, then the caller's art;
/// none draws the icon disc (action-row.md, Lifecycle states: Ribbon artwork precedence).
ActionRowScene? _scene(AuraActionRow row) {
  if (row.error) return ActionRowScene.error;
  if (row.busy) return ActionRowScene.working;
  if (row.tone == AuraActionRowTone.settled) return ActionRowScene.check;
  final AuraActionRowArt? art = row.art;
  return art == null ? null : actionRowSceneOf(art);
}

Widget _artwork(AuraActionRow row) => AuraPart(
  id: 'artwork',
  child: ActionRowArtwork(scene: _scene(row), icon: row.glyph),
);

/// Wraps the face for screen readers: a text row reads as one, "kicker, title, sub", with the
/// header excluded; a value row lets its kicker, value button and support read as they are.
/// Either is a live region while busy or failed, so the change is announced.
Widget _faceSemantics(AuraActionRow row, Widget face) {
  final bool live = row.busy || row.error;
  if (row.isValue) return Semantics(container: true, liveRegion: live, child: face);
  return Semantics(
    container: true,
    liveRegion: live,
    label: actionRowJoin(<String?>[row.kicker, row.title, row.sub]),
    excludeSemantics: true,
    child: face,
  );
}

Widget? _support(BuildContext context, AuraActionRow row) {
  if (!_has(row.sub)) return null;
  final colors = context.aura.colors;
  return ActionRowSupport(
    text: row.sub!,
    color: row.error ? colors.negative.color : colors.ink.secondary,
    maxLines: row.subMaxLines,
    // One spinner only: the busy lane's.
    spinner: row.subLoading && !row.busy ? colors.ink.tertiary : null,
    spinnerTop: _spinnerTop,
  );
}

/// The card face: a header of art and kicker, then 12, then the title or value and the support
/// (action-row.md, Sizes: Ribbon card, Card face padding).
class _CardFace extends StatelessWidget {
  const _CardFace({required this.row, required this.inset});

  final AuraActionRow row;
  final double inset;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final String? kicker = row.shownKicker;
    final Widget? support = _support(context, row);

    final Widget header = Row(
      children: <Widget>[
        _artwork(row),
        if (kicker != null) ...<Widget>[
          SizedBox(width: spacing.actionRowArtGap),
          Expanded(
            child: AuraPart(
              id: 'kicker',
              child: ActionRowFade(
                id: kicker,
                child: AuraKicker(text: kicker),
              ),
            ),
          ),
        ],
      ],
    );

    final List<(String, Widget)> body = <(String, Widget)>[
      if (row.isValue) ...<(String, Widget)>[
        if (_has(row.kickerDetail)) ('detail', _KickerDetail(text: row.kickerDetail!)),
        ('value', _RibbonValue(row: row)),
      ] else
        (
          'title',
          AuraPart(
            id: 'title',
            child: ActionRowFade(
              id: row.title!,
              child: Text(row.title!, style: aura.typography.title(color: aura.colors.ink.primary)),
            ),
          ),
        ),
      if (support != null) ('sub', support),
    ];

    return _faceSemantics(
      row,
      AuraPart.around(
        id: 'face',
        child: Padding(
          padding: EdgeInsetsDirectional.fromSTEB(
            inset,
            spacing.actionRowHeaderTop,
            inset,
            spacing.actionRowBodyBottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              KeyedSubtree(key: const ValueKey<String>('header'), child: header),
              SizedBox(key: const ValueKey<String>('gap-header'), height: spacing.actionRowBodyTop),
              for (final (String id, Widget line) in body) ...<Widget>[
                // The support line sits 6 under what it supports; the value block carries its own air.
                if (id == 'sub')
                  SizedBox(key: const ValueKey<String>('gap-sub'), height: spacing.actionRowSupportGap),
                KeyedSubtree(key: ValueKey<String>(id), child: line),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

/// The compact face: art, 12, then the title and support, in one row with 16 above and below
/// (action-row.md, Sizes: Ribbon card, `compact` face padding).
class _CompactFace extends StatelessWidget {
  const _CompactFace({required this.row, required this.inset});

  final AuraActionRow row;
  final double inset;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final Widget? support = _support(context, row);
    return _faceSemantics(
      row,
      AuraPart.around(
        id: 'face',
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(
            horizontal: inset,
            vertical: spacing.actionRowCompactBlock,
          ),
          child: Row(
            children: <Widget>[
              _artwork(row),
              SizedBox(width: spacing.actionRowCompactArtGap),
              Expanded(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    AuraPart(
                      id: 'title',
                      child: ActionRowFade(
                        id: row.title!,
                        child: Text(
                          row.title!,
                          style: aura.typography.bodyStrong(color: aura.colors.ink.primary),
                        ),
                      ),
                    ),
                    if (support != null) ...<Widget>[
                      SizedBox(key: const ValueKey<String>('gap-sub'), height: spacing.actionRowSupportGap),
                      KeyedSubtree(key: const ValueKey<String>('sub'), child: support),
                    ],
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _KickerDetail extends StatelessWidget {
  const _KickerDetail({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPart(
      id: 'kicker-detail',
      child: Text(text, style: aura.typography.bodySmall(color: aura.colors.ink.secondary)),
    );
  }
}

/// The ribbon's value: a pressable at least 44 tall holding the value, 8 and a chevron, spoken as
/// the detail label (action-row.md, Sizes: Ribbon card, Value).
class _RibbonValue extends StatelessWidget {
  const _RibbonValue({required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPressable(
      onTap: row.onOpen,
      borderRadius: BorderRadius.circular(aura.radii.sm),
      semanticLabel: row.detailSemanticLabel,
      excludeChildSemantics: true,
      enforceMinTapTarget: false,
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: aura.affordance.touchTarget),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: <Widget>[
            Flexible(
              child: AuraPart(
                id: 'value',
                child: ActionRowFade(
                  id: row.value!,
                  child: Text(
                    row.value!,
                    style: aura.typography.tabular(aura.typography.headlineSmall)(
                      color: aura.colors.ink.primary,
                    ),
                  ),
                ),
              ),
            ),
            SizedBox(width: aura.spacing.s2),
            AuraPart(
              id: 'chevron',
              child: AuraIcon(
                name: AuraIconName.chevron,
                size: aura.spacing.s5,
                color: aura.colors.ink.quaternary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The action lane: a tinted panel with the arrow (or the busy spinner) over the label at the
/// card's side, or a footer row under the face (action-row.md, Sizes: Ribbon card, Action lane;
/// States: Ribbon card lane).
class _Lane extends StatelessWidget {
  const _Lane({
    required this.row,
    required this.cta,
    required this.fit,
    required this.compact,
    required this.faceInset,
  });

  final AuraActionRow row;
  final String cta;
  final _LaneFit fit;
  final bool compact;

  /// A footer's side padding: the face's own inset, so its row lines up with the face.
  final double faceInset;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final Color ink = colors.ink.primary;
    final Color base = colors.surfaces.surface2;
    final bool busy = row.busy;
    final VoidCallback? action = busy ? null : row.onPressed;
    final double gap = compact ? spacing.actionRowCompactLaneGap : spacing.actionRowLaneGap;
    final BorderSide seam = BorderSide(color: colors.hairlines.line, width: _seam);
    final double focusInset = spacing.actionRowFocusInset;
    final double focusWidth = spacing.actionRowFocusRing;

    final Widget glyph = AuraPart(
      id: 'lane-glyph',
      child: SizedBox.square(
        dimension: spacing.actionRowLaneGlyph,
        child: ActionRowFade(
          id: busy,
          alignment: Alignment.center,
          child: busy
              ? AuraSpinner(size: _laneSpinner, stroke: spacing.s1 / 2, color: ink)
              : AuraIcon(name: AuraIconName.arrowRight, size: spacing.actionRowLaneGlyph, color: ink),
        ),
      ),
    );
    final Widget label = AuraPart(
      id: 'lane-label',
      child: ActionRowFade(
        id: cta,
        alignment: Alignment.center,
        child: Text(
          cta,
          style: aura.typography.label(color: ink),
          textAlign: TextAlign.center,
        ),
      ),
    );

    final Widget content = fit.footer
        ? ConstrainedBox(
            constraints: BoxConstraints(minHeight: spacing.actionRowFooterMinHeight),
            child: Padding(
              // Vertical 12; the side padding is the face's, which the spec leaves open.
              padding: EdgeInsetsDirectional.fromSTEB(faceInset, _seam + spacing.s3, faceInset, spacing.s3),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: <Widget>[
                  Flexible(child: label),
                  SizedBox(width: gap),
                  glyph,
                ],
              ),
            ),
          )
        : ConstrainedBox(
            constraints: BoxConstraints(
              minWidth: aura.affordance.touchTarget,
              minHeight: aura.affordance.touchTarget,
            ),
            child: Padding(
              padding: EdgeInsetsDirectional.fromSTEB(
                _seam + fit.padInline,
                compact ? spacing.actionRowCompactLanePadBlock : spacing.actionRowLanePadBlock,
                fit.padInline,
                compact ? spacing.actionRowCompactLanePadBlock : spacing.actionRowLanePadBlock,
              ),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: <Widget>[
                  glyph,
                  SizedBox(height: gap),
                  label,
                ],
              ),
            ),
          );

    return AuraPressable(
      onTap: action,
      // Busy: announced as a button that cannot be used now.
      disabled: busy,
      treatment: AuraPressTreatment.darken,
      fillColor: base,
      // Pressed: the lane's surface with `pressMix` of its ink blended in.
      pressedFillColor: Color.alphaBlend(ink.withValues(alpha: ink.a * aura.affordance.pressMix), base),
      fillPart: 'action-lane',
      border: fit.footer ? Border(top: seam) : BorderDirectional(start: seam),
      contentColor: ink,
      haptic: AuraPressHaptic.none,
      semanticLabel: row.actionLabel,
      excludeChildSemantics: true,
      // The lane is at least 44 x 44 by its own size.
      enforceMinTapTarget: false,
      focusBuilder: (BuildContext context, bool focusVisible, Widget child) => AuraFocusRing(
        visible: focusVisible,
        color: ink,
        width: focusWidth,
        // Inside the lane: the ring's outer edge is 5 in from every lane edge.
        gap: -(focusInset + focusWidth),
        // The ring's outer corners are `radius.sm`.
        borderRadius: BorderRadius.circular(aura.radii.sm + focusInset),
        child: child,
      ),
      child: content,
    );
  }
}
