import 'package:flutter/widgets.dart';

import '../icon/icon.dart';
import 'ribbon.dart';
import 'strip.dart';

/// What the row is doing; the surface answers it (action-row.md, Variants: Tones).
enum AuraActionRowTone {
  /// A proposition: something to act on.
  brand,

  /// A receipt: the action has run.
  settled,

  /// Nothing is available.
  neutral,
}

/// The strip's action (action-row.md, Variants: Action style). The Ribbon card ignores it.
enum AuraActionRowActionStyle {
  /// A `md` primary button.
  solid,

  /// A brand text button.
  text,
}

/// The three presentations (action-row.md, Purpose).
enum AuraActionRowVariant {
  /// An edge-to-edge strip, the lifecycle band slot.
  fullBleed,

  /// The Ribbon card: art, a kicker and a side action lane, for mixed pages.
  card,

  /// The Ribbon card in one row with no drawn kicker, for single-subject pages. Text rows only.
  compact,
}

/// The scene the Ribbon card draws in its art slot (action-row.md, Variants: Artwork).
enum AuraActionRowArt { calendar, chart, clock, document, delivery, expense }

/// A row that offers an action and stays in place while it runs and once it is done
/// (action-row.md).
///
/// It starts as a proposition, may show work in progress or an error (Ribbon card only), and
/// ends as a receipt. The caller drives the lifecycle by changing [tone], [title], [sub], [cta],
/// [actionStyle], [busy] and [error] on the same widget, so the change animates.
///
/// The card and compact kinds fill the width they are given and lay out by it: never put them in
/// a parent that sizes itself to its content.
class AuraActionRow extends StatelessWidget {
  /// A text row: a headline with an action.
  const AuraActionRow({
    super.key,
    required String this.title,
    this.kicker,
    this.sub,
    this.subMaxLines,
    this.subLoading = false,
    this.cta = 'Run',
    this.icon,
    this.art,
    this.tone = AuraActionRowTone.brand,
    this.actionStyle = AuraActionRowActionStyle.solid,
    this.variant = AuraActionRowVariant.fullBleed,
    this.actionSemanticLabel,
    this.onPressed,
    this.busy = false,
    this.error = false,
  }) : value = null,
       kickerDetail = null,
       detailSemanticLabel = null,
       onOpen = null,
       condensed = false,
       assert(subMaxLines == null || subMaxLines > 0, 'subMaxLines must be above zero.');

  /// A value row: a tracked amount whose middle column opens its detail.
  const AuraActionRow.value({
    super.key,
    required String this.kicker,
    required String this.value,
    required String this.detailSemanticLabel,
    required VoidCallback this.onOpen,
    this.kickerDetail,
    this.sub,
    this.subMaxLines,
    this.subLoading = false,
    this.cta,
    this.icon,
    this.art,
    this.tone = AuraActionRowTone.brand,
    this.actionStyle = AuraActionRowActionStyle.solid,
    this.variant = AuraActionRowVariant.fullBleed,
    this.actionSemanticLabel,
    this.onPressed,
    this.busy = false,
    this.error = false,
    this.condensed = false,
  }) : title = null,
       assert(variant != AuraActionRowVariant.compact, 'A value row is never compact.'),
       assert(!condensed || cta == null, 'A condensed value row takes no cta.'),
       assert(subMaxLines == null || subMaxLines > 0, 'subMaxLines must be above zero.');

  /// The headline of a text row; null on a value row.
  final String? title;

  /// The lifecycle eyebrow. Null or blank omits it on a text row; a value row requires it.
  final String? kicker;

  /// The support line.
  final String? sub;

  /// A visual line limit for [sub]. Null: 2 in a strip, unlimited in a card. Semantics keep the
  /// whole text.
  final int? subMaxLines;

  /// Inline progress after [sub].
  final bool subLoading;

  /// The action's label; null removes the action.
  final String? cta;

  /// The leading glyph for brand and neutral (settled always draws a check); also the card's
  /// fallback when [art] is null.
  final AuraIconName? icon;

  /// The Ribbon card's artwork; the other presentations draw [icon].
  final AuraActionRowArt? art;

  final AuraActionRowTone tone;

  /// The strip's action; the Ribbon card ignores it.
  final AuraActionRowActionStyle actionStyle;

  final AuraActionRowVariant variant;

  /// The spoken action. Null: `"<cta>, <title>"` (a value row: `"<cta>, <kicker>"`).
  final String? actionSemanticLabel;

  /// The action. Null hides it.
  final VoidCallback? onPressed;

  /// A task in flight (Ribbon card only): a spinner lane that ignores taps.
  final bool busy;

  /// The last attempt failed (Ribbon card only): negative support and warning art.
  final bool error;

  /// The tracked amount of a value row.
  final String? value;

  /// A second line under the kicker of a value row.
  final String? kickerDetail;

  /// What the value block says it opens, read as one button.
  final String? detailSemanticLabel;

  /// Opens the value's detail.
  final VoidCallback? onOpen;

  /// A value row's value moves into the trailing slot. Needs no [cta].
  final bool condensed;

  @override
  Widget build(BuildContext context) => switch (variant) {
    AuraActionRowVariant.compact => ActionRowRibbon(row: this),
    AuraActionRowVariant.card when !condensed => ActionRowRibbon(row: this),
    _ => ActionRowStrip(row: this),
  };
}
