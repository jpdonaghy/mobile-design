import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../banner/banner.dart';
import '../icon/icon.dart';
import '../notification_link/notification_link.dart';
import '../part/part.dart';

/// Snapshot icon size and icon-to-text gap (inline-alert.md, Variants). The gap is `s1` + `s1`/2.
const double _snapshotIcon = 17;
const double _snapshotGapExtra = 0.5; // times `s1`

/// Field icon size (inline-alert.md, Variants). Its gap is `s2`.
const double _fieldIcon = 18;

/// An inline link lifts the first line to at least this high; `s6` (inline-alert.md, Sizes).
const double _inlineLineMin = 24;

/// Which kind of note this is (inline-alert.md, Variants).
enum AuraInlineAlertVariant {
  /// One strong line under a card's figure.
  snapshot,

  /// A note under a field or in context. The default.
  field,
}

/// A short note with an icon about one thing on the screen, such as a field
/// (inline-alert.md).
///
/// No fill, border or button. An optional link follows the message on the same line when it
/// fits, and takes its own line when it does not.
class AuraInlineAlert extends StatelessWidget {
  const AuraInlineAlert({
    super.key,
    required this.message,
    this.tone = AuraBannerTone.info,
    this.variant = AuraInlineAlertVariant.field,
    this.icon,
    this.actionLabel,
    this.onAction,
  }) : assert(tone != AuraBannerTone.brand, 'an inline alert has no brand tone'),
       assert((actionLabel == null) == (onAction == null), 'actionLabel and onAction are given together');

  /// The text.
  final String message;

  final AuraBannerTone tone;
  final AuraInlineAlertVariant variant;

  /// Overrides the tone's glyph.
  final AuraIconName? icon;

  /// The link after the message; given with [onAction].
  final String? actionLabel;
  final VoidCallback? onAction;

  /// Whether the link sits on the message's line: only when the message, the gap and the link
  /// all fit in [available] (inline-alert.md, Layout & behaviour). Measured at one line.
  static bool linkFitsInline({
    required double messageWidth,
    required double linkWidth,
    required double available,
    required double gap,
  }) => messageWidth + gap + linkWidth <= available;

  /// The vertical inset of the icon when the first line is [firstLine] high (inline-alert.md,
  /// Sizes / Dimensions).
  static double iconInset(double firstLine, double iconSize) {
    final double v = (firstLine - iconSize) / 2;
    return v < 0 ? 0 : v;
  }

  /// The vertical inset of the text, so a taller icon centres on a short line.
  static double textInset(double firstLine, double iconSize) => iconInset(iconSize, firstLine);

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool snapshot = variant == AuraInlineAlertVariant.snapshot;
    final double iconSize = snapshot ? _snapshotIcon : _fieldIcon;
    final double gap = snapshot ? aura.spacing.s1 + aura.spacing.s1 * _snapshotGapExtra : aura.spacing.s2;
    final double linkGap = aura.spacing.s1;
    final (Color color, AuraIconName glyph) = switch (tone) {
      AuraBannerTone.success => (aura.colors.positive.color, AuraIconName.checkCircle),
      AuraBannerTone.warning => (aura.colors.warning.color, AuraIconName.warning),
      AuraBannerTone.danger => (aura.colors.negative.color, AuraIconName.cancelCircle),
      AuraBannerTone.neutral => (aura.colors.neutral.color, AuraIconName.info),
      _ => (aura.colors.info.color, AuraIconName.info),
    };
    // Both variants use plain figures (inline-alert.md, Variants).
    final TextStyle base = snapshot ? aura.typography.metadataStrong : aura.typography.metadata;
    final TextStyle style = base.copyWith(color: color, fontFeatures: const <FontFeature>[]);
    final bool hasLink = actionLabel != null && onAction != null;
    final TextScaler scaler = MediaQuery.textScalerOf(context);
    final TextDirection direction = Directionality.of(context);

    double measure(String text, TextStyle s) {
      final TextPainter p = TextPainter(
        text: TextSpan(text: text, style: s),
        textDirection: direction,
        textScaler: scaler,
        maxLines: 1,
      )..layout();
      final double w = p.width;
      p.dispose();
      return w;
    }

    final TextPainter line = TextPainter(
      text: TextSpan(text: 'A', style: style),
      textDirection: direction,
      textScaler: scaler,
    )..layout();
    final double lineHeight = line.height;
    line.dispose();

    final Widget text = Semantics(
      container: true,
      liveRegion: true,
      label: message,
      child: ExcludeSemantics(
        child: AuraPart(
          id: 'message',
          child: Text(message, style: style),
        ),
      ),
    );
    final Widget? link = hasLink
        ? AuraPart(
            id: 'link',
            child: AuraNotificationLink(label: actionLabel!, onTap: onAction!),
          )
        : null;

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final double available = constraints.maxWidth - iconSize - gap;
        final bool inline =
            hasLink &&
            linkFitsInline(
              messageWidth: measure(message, style),
              linkWidth: measure(actionLabel!, AuraNotificationLink.styleOf(aura)),
              available: available,
              gap: linkGap,
            );
        final double first = inline && lineHeight < _inlineLineMin ? _inlineLineMin : lineHeight;
        final Widget content = inline
            ? Row(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: <Widget>[
                  Flexible(child: text),
                  SizedBox(width: linkGap),
                  link!,
                ],
              )
            : Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: <Widget>[text, ?link],
              );
        return Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            Padding(
              padding: EdgeInsets.only(top: iconInset(first, iconSize)),
              child: AuraPart(
                id: 'icon',
                child: AuraIcon(name: icon ?? glyph, size: iconSize, color: color),
              ),
            ),
            SizedBox(width: gap),
            Expanded(
              child: Padding(
                padding: EdgeInsets.only(top: textInset(first, iconSize)),
                // As tall as its content, whatever height it is offered.
                child: Align(alignment: AlignmentDirectional.topStart, heightFactor: 1, child: content),
              ),
            ),
          ],
        );
      },
    );
  }
}
