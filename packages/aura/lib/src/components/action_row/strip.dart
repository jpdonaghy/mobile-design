// The strip layout: `fullBleed`, and a condensed value card (action-row.md, Anatomy: Strip).
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../button/button.dart';
import '../icon/icon.dart';
import '../kicker/kicker.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../text_button/text_button.dart';
import 'action_row.dart';
import 'shared.dart';

/// The brand fill ends at `brand.soft` at this alpha over `surfaces.paper` (action-row.md,
/// Variants: Tones, Fill).
const double _brandFillEnd = 0.5;

/// The settled fill: `brand.soft` at this alpha over `surfaces.paper` (action-row.md, Tones).
const double _settledFill = 0.18;

/// The brand border: `brand.primary` at this alpha (action-row.md, Tones, Border).
const double _brandBorder = 0.22;

/// A strip's top and bottom border (action-row.md, Tones, Border).
const double _borderWidth = 1;

/// The most of the row the action slot may take, so the text keeps room at large text. Not in
/// the spec.
const double _slotShare = 0.5;

/// The title's line limit in the strip (action-row.md, Sizes: Strip, Title).
const int _titleLines = 2;

/// The support line's limit when the caller sets none (action-row.md, API: `subMaxLines`).
const int _subLines = 2;

/// The value's line limit (action-row.md, Sizes: Strip, Value block).
const int _valueLines = 2;

/// The inline spinner's inset from the top of the support line. Not in the spec for the strip;
/// the card's (action-row.md, Sizes: Ribbon card, Support).
const double _spinnerTop = 2;

/// The strip: a leading icon disc, the content column and the action slot, on the tone's
/// surface (action-row.md, Anatomy: Strip; Sizes: Strip).
class ActionRowStrip extends StatelessWidget {
  const ActionRowStrip({super.key, required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool card = row.variant == AuraActionRowVariant.card;
    return TweenAnimationBuilder<_Look>(
      tween: _LookTween(end: _Look.resolve(aura, row.tone, card: card)),
      duration: actionRowDuration(context, aura.motion.durMedium),
      curve: aura.motion.decelerate,
      builder: (BuildContext context, _Look look, Widget? _) => _Surface(
        look: look,
        card: card,
        child: Padding(
          padding: EdgeInsetsDirectional.symmetric(
            horizontal: card ? aura.spacing.padCard : aura.spacing.padScreen,
            vertical: aura.spacing.s3,
          ),
          child: LayoutBuilder(
            builder: (BuildContext context, BoxConstraints constraints) => Row(
              children: <Widget>[
                _Disc(glyph: row.glyph, look: look),
                SizedBox(width: aura.spacing.s5),
                Expanded(child: row.isValue && !row.condensed ? _ValueColumn(row: row) : _TextColumn(row: row)),
                ConstrainedBox(
                  constraints: BoxConstraints(maxWidth: constraints.maxWidth * _slotShare),
                  child: _Slot(row: row),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The fill and its border: a full-bleed strip's top and bottom rules, or the card style's
/// chrome round a condensed card (action-row.md, Sizes: Strip, Container).
class _Surface extends StatelessWidget {
  const _Surface({required this.look, required this.card, required this.child});

  final _Look look;
  final bool card;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final BorderRadius? corners = card ? BorderRadius.circular(aura.radii.lg) : null;
    final BorderSide side = BorderSide(color: look.border, width: card ? aura.card.borderWidth : _borderWidth);
    return AuraPart.around(
      id: 'surface',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                // Logical start to end, so it flips with the reading direction.
                gradient: LinearGradient(
                  begin: AlignmentDirectional.centerStart,
                  end: AlignmentDirectional.centerEnd,
                  colors: <Color>[look.fillStart, look.fillEnd],
                ),
                borderRadius: corners,
                boxShadow: card ? aura.card.shadow : null,
              )
            : const BoxDecoration(),
        // The border is drawn over the content and takes no room.
        child: DecoratedBox(
          position: DecorationPosition.foreground,
          decoration: drawn
              ? BoxDecoration(
                  border: card ? Border.fromBorderSide(side) : Border(top: side, bottom: side),
                  borderRadius: corners,
                )
              : const BoxDecoration(),
          child: child,
        ),
      ),
      child: child,
    );
  }
}

/// The leading icon disc: 40, with a 20 glyph that cross-fades when it changes.
class _Disc extends StatelessWidget {
  const _Disc({required this.glyph, required this.look});

  final AuraIconName glyph;
  final _Look look;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPart.around(
      id: 'leading-icon-disc',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn ? BoxDecoration(color: look.discFill, shape: BoxShape.circle) : const BoxDecoration(),
        child: child,
      ),
      child: SizedBox.square(
        dimension: aura.spacing.s8,
        child: Center(
          child: AuraPart(
            id: 'icon',
            child: ActionRowFade(
              id: glyph,
              alignment: Alignment.center,
              child: AuraIcon(name: glyph, size: aura.spacing.s5, color: look.glyph),
            ),
          ),
        ),
      ),
    );
  }
}

/// The kicker in the tone's colour, cross-fading when its text or colour changes.
Widget _kicker(String text, AuraActionRowTone tone) {
  final AuraKickerColor color = tone == AuraActionRowTone.brand ? AuraKickerColor.brand : AuraKickerColor.muted;
  return AuraPart(
    id: 'kicker',
    child: ActionRowFade(
      id: (text, color),
      child: AuraKicker(text: text, color: color),
    ),
  );
}

Widget _support(BuildContext context, AuraActionRow row) => ActionRowSupport(
  text: row.sub!,
  color: context.aura.colors.ink.secondary,
  maxLines: row.subMaxLines ?? _subLines,
  spinner: row.subLoading ? context.aura.colors.brand.primary : null,
  spinnerTop: _spinnerTop,
);

bool _has(String? text) => text != null && text.trim().isNotEmpty;

/// A text row's column, read as one: "kicker, title, sub". A condensed value row's column holds
/// its kicker, kicker detail and support, read as "kicker, sub".
class _TextColumn extends StatelessWidget {
  const _TextColumn({required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double gap = aura.spacing.s1;
    final String? kicker = row.shownKicker;
    final String? title = row.title;
    final bool hasDetail = row.isValue && _has(row.kickerDetail);
    final bool hasSub = _has(row.sub);
    // Keyed, so a line that comes or goes does not hand its neighbours' state on.
    final List<(String, Widget)> lines = <(String, Widget)>[
      if (kicker != null) ('kicker', _kicker(kicker, row.tone)),
      if (hasDetail) ('detail', _KickerDetail(text: row.kickerDetail!)),
      if (title != null)
        (
          'title',
          AuraPart(
            id: 'title',
            child: ActionRowFade(
              id: title,
              child: Text(
                title,
                style: aura.typography.bodyStrong(color: aura.colors.ink.primary),
                maxLines: _titleLines,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
        ),
      if (hasSub) ('sub', _support(context, row)),
    ];
    return Semantics(
      container: true,
      label: actionRowJoin(row.isValue ? <String?>[row.kicker, row.sub] : <String?>[row.kicker, title, row.sub]),
      excludeSemantics: true,
      child: AuraPart.around(
        id: 'content-column',
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            for (final (int i, (String id, Widget line)) in lines.indexed) ...<Widget>[
              if (i > 0) SizedBox(key: ValueKey<String>('gap-$id'), height: gap),
              KeyedSubtree(key: ValueKey<String>(id), child: line),
            ],
          ],
        ),
      ),
    );
  }
}

/// A value row's column: one pressable that opens the detail, read as [AuraActionRow.detailSemanticLabel]
/// (action-row.md, Sizes: Strip, Value block).
class _ValueColumn extends StatelessWidget {
  const _ValueColumn({required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final double gap = aura.spacing.s1;
    final String? kicker = row.shownKicker;
    final List<Widget> lines = <Widget>[
      if (kicker != null) _kicker(kicker, row.tone),
      if (_has(row.kickerDetail)) _KickerDetail(text: row.kickerDetail!),
      _Value(text: row.value!),
      if (_has(row.sub)) _support(context, row),
    ];
    return AuraPart.around(
      id: 'content-column',
      child: AuraPressable(
        onTap: row.onOpen,
        borderRadius: BorderRadius.circular(aura.radii.sm),
        semanticLabel: row.detailSemanticLabel,
        excludeChildSemantics: true,
        // At least controlH tall by its own minimum, which is the value block's whole target.
        enforceMinTapTarget: false,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: aura.spacing.controlH),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            mainAxisAlignment: MainAxisAlignment.center,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              for (int i = 0; i < lines.length; i++) ...<Widget>[if (i > 0) SizedBox(height: gap), lines[i]],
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

/// The value with its chevron: `headlineSmall` with tabular figures, 8, a 20 chevron.
class _Value extends StatelessWidget {
  const _Value({required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: <Widget>[
        Flexible(
          child: AuraPart(
            id: 'value',
            child: ActionRowFade(
              id: text,
              child: Text(
                text,
                style: aura.typography.tabular(aura.typography.headlineSmall)(color: aura.colors.ink.primary),
                maxLines: _valueLines,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ),
        ),
        SizedBox(width: aura.spacing.s2),
        AuraPart(
          id: 'chevron',
          child: AuraIcon(name: AuraIconName.chevron, size: aura.spacing.s5, color: aura.colors.ink.quaternary),
        ),
      ],
    );
  }
}

/// The action slot, 8 from the content: the button or text button, or a condensed row's value.
/// It grows and shrinks from its end and cross-fades what it holds (action-row.md, Motion).
class _Slot extends StatelessWidget {
  const _Slot({required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Duration duration = actionRowDuration(context, aura.motion.durMedium);
    final String? cta = row.cta;
    final VoidCallback? onPressed = row.onPressed;

    final (Object, Widget)? held = row.condensed
        ? ('value', _CondensedValue(row: row))
        : cta != null && onPressed != null
        ? ((row.actionStyle, cta), _Action(row: row, cta: cta, onPressed: onPressed))
        : null;

    return AnimatedSize(
      duration: duration,
      curve: aura.motion.decelerate,
      alignment: AlignmentDirectional.centerEnd,
      child: AnimatedSwitcher(
        duration: duration,
        layoutBuilder: (Widget? current, List<Widget> previous) =>
            Stack(alignment: AlignmentDirectional.centerEnd, children: <Widget>[...previous, ?current]),
        child: held == null
            ? const SizedBox.shrink(key: ValueKey<String>('none'))
            : KeyedSubtree(
                key: ValueKey<Object>(held.$1),
                child: Padding(
                  padding: EdgeInsetsDirectional.only(start: aura.spacing.s2),
                  child: held.$2,
                ),
              ),
      ),
    );
  }
}

/// The action: a `md` primary button or a brand text button, spoken as the row's action label.
class _Action extends StatelessWidget {
  const _Action({required this.row, required this.cta, required this.onPressed});

  final AuraActionRow row;
  final String cta;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    button: true,
    enabled: true,
    label: row.actionLabel,
    onTap: onPressed,
    excludeSemantics: true,
    child: AuraPart(
      id: 'action-slot',
      child: switch (row.actionStyle) {
        AuraActionRowActionStyle.solid => AuraButton(label: cta, onPressed: onPressed),
        AuraActionRowActionStyle.text => AuraTextButton(label: cta, onPressed: onPressed),
      },
    ),
  );
}

/// A condensed row's value in the trailing slot: one button, at least controlH tall and a 48
/// target (action-row.md, Sizes: Strip, Condensed value).
class _CondensedValue extends StatelessWidget {
  const _CondensedValue({required this.row});

  final AuraActionRow row;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPart.around(
      id: 'action-slot',
      child: AuraPressable(
        onTap: row.onOpen,
        borderRadius: BorderRadius.circular(aura.radii.sm),
        semanticLabel: row.detailSemanticLabel,
        excludeChildSemantics: true,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: aura.spacing.controlH),
          child: _Value(text: row.value!),
        ),
      ),
    );
  }
}

/// The strip's colours for one tone (action-row.md, Variants: Tones).
@immutable
class _Look {
  const _Look({
    required this.fillStart,
    required this.fillEnd,
    required this.border,
    required this.discFill,
    required this.glyph,
  });

  final Color fillStart;
  final Color fillEnd;
  final Color border;
  final Color discFill;
  final Color glyph;

  static _Look resolve(AuraThemeData aura, AuraActionRowTone tone, {required bool card}) {
    final colors = aura.colors;
    final Color paper = colors.surfaces.paper;
    final Color soft = colors.brand.soft;
    Color over(double alpha) => Color.alphaBlend(soft.withValues(alpha: soft.a * alpha), paper);
    final _Look look = switch (tone) {
      AuraActionRowTone.brand => _Look(
        fillStart: soft,
        fillEnd: over(_brandFillEnd),
        border: colors.brand.primary.withValues(alpha: colors.brand.primary.a * _brandBorder),
        discFill: colors.brand.primary,
        glyph: colors.brand.ink,
      ),
      AuraActionRowTone.settled => _Look(
        fillStart: over(_settledFill),
        fillEnd: over(_settledFill),
        border: colors.hairlines.line,
        discFill: colors.positive.color,
        // Not white: the dark theme's green is too bright for it.
        glyph: colors.surfaces.paper,
      ),
      AuraActionRowTone.neutral => _Look(
        fillStart: paper,
        fillEnd: paper,
        border: colors.hairlines.line,
        discFill: colors.surfaces.surface2,
        glyph: colors.ink.tertiary,
      ),
    };
    if (!card) return look;
    // A condensed card takes the card style's border instead of the tone's.
    return _Look(
      fillStart: look.fillStart,
      fillEnd: look.fillEnd,
      border: aura.card.borderColor,
      discFill: look.discFill,
      glyph: look.glyph,
    );
  }

  static _Look lerp(_Look a, _Look b, double t) => _Look(
    fillStart: Color.lerp(a.fillStart, b.fillStart, t)!,
    fillEnd: Color.lerp(a.fillEnd, b.fillEnd, t)!,
    border: Color.lerp(a.border, b.border, t)!,
    discFill: Color.lerp(a.discFill, b.discFill, t)!,
    glyph: Color.lerp(a.glyph, b.glyph, t)!,
  );

  @override
  bool operator ==(Object other) =>
      other is _Look &&
      other.fillStart == fillStart &&
      other.fillEnd == fillEnd &&
      other.border == border &&
      other.discFill == discFill &&
      other.glyph == glyph;

  @override
  int get hashCode => Object.hash(fillStart, fillEnd, border, discFill, glyph);
}

class _LookTween extends Tween<_Look> {
  _LookTween({super.end});

  @override
  _Look lerp(double t) => _Look.lerp(begin!, end!, t);
}
