import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../notification_link/notification_link.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The leading glyph's size (banner.md, Sizes / Dimensions).
const double _iconSize = 22;

/// The dismiss glyph's size (banner.md, Sizes / Dimensions).
const double _dismissGlyph = 19;

/// The entrance rises from this far below its resting place; `s2` (banner.md, Motion).
const double _entranceRise = 8;

/// Base padding: `s3` 12 + `s1`/2 2 (banner.md, Sizes / Dimensions).
const double _pad = 14;

/// Icon to text: `s2` 8 + `s1`/2 2 (banner.md, Sizes / Dimensions).
const double _iconGap = 10;

/// Title to updated, and title or updated to message: `s1`/2 (banner.md, Sizes / Dimensions).
const double _lineGap = 2;

/// The dismiss box starts this far above the content's top edge: -(`s1` + `s1`/2)
/// (banner.md, Sizes / Dimensions: Dismiss vertical shift).
const double _dismissShift = 6;

/// How loud a banner is, and with it the colours and the default glyph (banner.md, Variants).
enum AuraBannerTone {
  /// Something the person should know. The default.
  info,

  /// A page-wide problem has cleared.
  success,

  /// Something needs attention soon.
  warning,

  /// Something is wrong.
  danger,

  /// Context, such as acting for someone else.
  neutral,

  /// On the shared enum for toasts; not a banner severity.
  brand,
}

/// How a screen reader announces the banner (banner.md, Variants: Level).
enum AuraBannerLevel {
  /// A polite status.
  medium,

  /// Announced at once when first shown; for a required fix or a safety alert.
  high,
}

/// A message across the top of the page about something that affects the whole page
/// (banner.md).
///
/// A rounded block in its tone's soft colour, with a title and optionally an icon, an updated
/// line, a message, a link and a dismiss button. It is not interactive itself.
class AuraBanner extends StatelessWidget {
  const AuraBanner({
    super.key,
    required this.title,
    this.message,
    this.updated,
    this.tone = AuraBannerTone.info,
    this.level = AuraBannerLevel.medium,
    this.icon,
    this.showIcon = true,
    this.onDismiss,
    this.dismissSemanticLabel,
    this.actionLabel,
    this.onAction,
  }) : assert(
         (actionLabel == null) == (onAction == null),
         'actionLabel and onAction are given together',
       ),
       _sheetBody = false;

  /// For a failure or guidance in a sheet body: a required message, no updated line, no action,
  /// always [AuraBannerLevel.medium]. A dismiss button needs a spoken label.
  const AuraBanner.sheetBody({
    super.key,
    required String this.message,
    this.title = '',
    this.tone = AuraBannerTone.info,
    this.icon,
    this.showIcon = true,
    this.onDismiss,
    this.dismissSemanticLabel,
  }) : assert(message != '', 'a sheet body banner needs a message'),
       assert(
         onDismiss == null || (dismissSemanticLabel != null && dismissSemanticLabel != ''),
         'a dismissible sheet body banner needs a dismissSemanticLabel',
       ),
       updated = null,
       level = AuraBannerLevel.medium,
       actionLabel = null,
       onAction = null,
       _sheetBody = true;

  /// The primary line. May be empty; the message is then the headline.
  final String title;

  /// Supporting text under the title.
  final String? message;

  /// A line such as "Updated 2 min ago", between the title and the message.
  final String? updated;

  final AuraBannerTone tone;
  final AuraBannerLevel level;

  /// Overrides the tone's glyph; ignored when [showIcon] is false.
  final AuraIconName? icon;
  final bool showIcon;

  /// Shows the dismiss button when set. The banner does not remember dismissal.
  final VoidCallback? onDismiss;

  /// The dismiss button's spoken name; `Dismiss` when null.
  final String? dismissSemanticLabel;

  /// The link under the message; given with [onAction].
  final String? actionLabel;
  final VoidCallback? onAction;

  /// The sheet body form, which brings its own gutters (banner.md, Layout).
  final bool _sheetBody;

  static bool _has(String? s) => s != null && s.trim().isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final _Tone look = _Tone.of(aura.colors, tone);
    final bool hasTitle = _has(title);
    final bool hasUpdated = _has(updated);
    final bool hasMessage = _has(message);
    final bool hasAction = actionLabel != null && onAction != null;
    final bool dismissible = onDismiss != null;

    // The whole text is read once, as one label (banner.md, Accessibility).
    final String label = <String>[
      if (hasTitle) title,
      if (hasUpdated) updated!,
      if (hasMessage) message!,
    ].join('. ');

    final TextStyle plain = aura.typography.metadata.copyWith(fontFeatures: const <FontFeature>[]);
    final TextStyle plainStrong = aura.typography.metadataStrong.copyWith(
      fontFeatures: const <FontFeature>[],
    );
    // A lone message is the headline (banner.md, Layout & behaviour).
    final TextStyle messageStyle = hasTitle || hasUpdated ? plain : aura.typography.labelSmall;

    final Widget text = Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      spacing: _lineGap,
      children: <Widget>[
        if (hasTitle)
          AuraPart(
            id: 'title',
            child: Text(title, style: aura.typography.labelSmall.copyWith(color: look.color)),
          ),
        if (hasUpdated)
          AuraPart(
            id: 'updated',
            child: Text(updated!, style: plainStrong.copyWith(color: look.color)),
          ),
        if (hasMessage)
          AuraPart(
            id: 'message',
            child: Text(message!, style: messageStyle.copyWith(color: look.color)),
          ),
      ],
    );

    final Widget column = AuraPart.around(
      id: 'text-column',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          Semantics(
            container: true,
            liveRegion: true,
            label: label,
            child: ExcludeSemantics(child: text),
          ),
          if (hasAction)
            Padding(
              padding: EdgeInsets.only(top: aura.spacing.s1),
              child: AuraPart(
                id: 'action-link',
                child: AuraNotificationLink(label: actionLabel!, onTap: onAction!),
              ),
            ),
        ],
      ),
    );

    final double dismissBox = aura.affordance.standardTapTarget;
    final double gap = aura.spacing.s1;
    final Widget content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: dismissible ? _pad - _dismissShift + dismissBox : 0),
      child: Padding(
        padding: EdgeInsetsDirectional.only(
          top: _pad,
          bottom: _pad,
          start: _pad,
          // The dismiss box and the gap to it, when there is one.
          end: dismissible ? gap + dismissBox + gap : _pad,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: <Widget>[
            if (showIcon) ...<Widget>[
              AuraPart(
                id: 'leading-icon',
                child: AuraIcon(name: icon ?? look.icon, size: _iconSize, color: look.color),
              ),
              const SizedBox(width: _iconGap),
            ],
            Expanded(child: column),
          ],
        ),
      ),
    );

    final Widget body = AuraPart.around(
      id: 'container',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(color: look.soft, borderRadius: BorderRadius.circular(aura.radii.md))
            : const BoxDecoration(),
        child: child,
      ),
      child: Stack(
        children: <Widget>[
          content,
          if (dismissible)
            PositionedDirectional(
              top: _pad - _dismissShift,
              end: gap,
              child: AuraPart(
                id: 'dismiss-button',
                child: _Dismiss(
                  onTap: onDismiss!,
                  label: _has(dismissSemanticLabel) ? dismissSemanticLabel! : 'Dismiss',
                ),
              ),
            ),
        ],
      ),
    );

    return _Entrance(
      announce: level == AuraBannerLevel.high ? label : null,
      // A sheet's body runs edge to edge; the banner there keeps the screen's gutters.
      child: _sheetBody
          ? Padding(
              padding: EdgeInsetsDirectional.symmetric(horizontal: aura.spacing.padScreen),
              child: body,
            )
          : body,
    );
  }
}

/// A banner's colours: the fill, the text and icon colour, and the default glyph.
class _Tone {
  const _Tone(this.soft, this.color, this.icon);

  final Color soft;
  final Color color;
  final AuraIconName icon;

  static _Tone of(AuraColors c, AuraBannerTone tone) => switch (tone) {
    AuraBannerTone.info => _Tone(c.info.soft, c.info.color, AuraIconName.info),
    AuraBannerTone.success => _Tone(c.positive.soft, c.positive.color, AuraIconName.checkCircle),
    AuraBannerTone.warning => _Tone(c.warning.soft, c.warning.color, AuraIconName.warning),
    AuraBannerTone.danger => _Tone(c.negative.soft, c.negative.color, AuraIconName.cancelCircle),
    AuraBannerTone.neutral => _Tone(c.neutral.soft, c.neutral.color, AuraIconName.bell),
    AuraBannerTone.brand => _Tone(c.brand.soft, c.brand.primary, AuraIconName.sparkle),
  };
}

/// The dismiss circle: 44 drawn, 48 to hit, with the pressed wash clipped to a circle.
class _Dismiss extends StatelessWidget {
  const _Dismiss({required this.onTap, required this.label});

  final VoidCallback onTap;
  final String label;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    return AuraPressable(
      onTap: onTap,
      treatment: AuraPressTreatment.tint,
      // Half the 48 hit area, so the wash is a circle (banner.md, States).
      borderRadius: BorderRadius.circular(aura.affordance.standardTapTarget / 2),
      haptic: AuraPressHaptic.selection,
      semanticLabel: label,
      excludeChildSemantics: true,
      child: SizedBox.square(
        dimension: aura.affordance.touchTarget,
        child: Center(
          child: AuraIcon(name: AuraIconName.close, size: _dismissGlyph, color: aura.colors.ink.secondary),
        ),
      ),
    );
  }
}

/// Fades in and rises on first appearance; announces a high banner once after first layout
/// (banner.md, Motion; Accessibility).
class _Entrance extends StatefulWidget {
  const _Entrance({required this.child, this.announce});

  final Widget child;

  /// The label to announce assertively, or null.
  final String? announce;

  @override
  State<_Entrance> createState() => _EntranceState();
}

class _EntranceState extends State<_Entrance> with SingleTickerProviderStateMixin {
  AnimationController? _controller;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    final bool reduce = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final String? announce = widget.announce;
    if (announce != null && announce.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        SemanticsService.sendAnnouncement(
          View.of(context),
          announce,
          Directionality.of(context),
          assertiveness: Assertiveness.assertive,
        );
      });
    }
    if (reduce) return;
    _controller = AnimationController(vsync: this, duration: context.aura.motion.durMedium)..forward();
  }

  @override
  void dispose() {
    _controller?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final AnimationController? controller = _controller;
    if (controller == null) return widget.child;
    final Animation<double> t = CurvedAnimation(parent: controller, curve: context.aura.motion.decelerate);
    // Opacity keeps the semantics, so a screen reader never loses the banner while it fades.
    return AnimatedBuilder(
      animation: t,
      child: widget.child,
      builder: (BuildContext context, Widget? child) => Opacity(
        opacity: t.value,
        alwaysIncludeSemantics: true,
        child: Transform.translate(offset: Offset(0, _entranceRise * (1 - t.value)), child: child),
      ),
    );
  }
}
