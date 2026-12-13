import 'package:flutter/semantics.dart' show SemanticsRole;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../../theme/theme.dart';
import '../button/button.dart';
import '../glass/glass.dart';
import '../overlay_scope/overlay_scope.dart';
import '../part/part.dart';

/// The widest the dialog gets (confirm-dialog.md, Sizes / Dimensions: `dialogMaxWidth`).
const double _dialogMaxWidth = 312;

/// `auto` stacks the actions when text is scaled to this or more (confirm-dialog.md, Variants).
const double _stackTextScale = 1.3;

/// `auto` stacks the actions when either label is longer than this many graphemes
/// (confirm-dialog.md, Variants).
const int _stackLabelLength = 12;

/// The scrim's share of the route that it fades in, 180 of 220 ms (confirm-dialog.md, Motion).
const double _scrimShare = 180 / 220;

/// The pane's share of its tint over the picture behind it (confirm-dialog.md, Glass).
const double _glassFrost = 0.8;

/// The blur over the pane, logical pixels: more than the theme's, so the page's words behind do
/// not stand among the dialog's own (confirm-dialog.md, Glass).
const double _glassBlur = 3;

/// Which answer the confirming action stands for (confirm-dialog.md, Variants).
enum AuraConfirmDialogTone {
  /// A primary confirming button.
  neutral,

  /// A destructive confirming button, for deleting or discarding.
  destructive,
}

/// How the two actions sit (confirm-dialog.md, Variants).
enum AuraConfirmDialogActionLayout {
  /// Side by side, stacking when the labels or the text size need the room.
  auto,

  /// Always stacked, confirming on top.
  stacked,
}

/// Whether `auto` puts the actions one above the other (confirm-dialog.md, Variants).
///
/// [contentWidth] is the room inside the container's padding. Labels are measured on one line at
/// [labelStyle], at [textScaler].
bool auraConfirmDialogStacks({
  required AuraConfirmDialogActionLayout layout,
  required String confirmLabel,
  required String cancelLabel,
  required double contentWidth,
  required double padCard,
  required double gap,
  required TextStyle labelStyle,
  required TextScaler textScaler,
  required TextDirection textDirection,
}) {
  if (layout == AuraConfirmDialogActionLayout.stacked) return true;
  if (textScaler.scale(1) >= _stackTextScale) return true;
  final List<String> labels = <String>[confirmLabel, cancelLabel];
  if (labels.any((String l) => l.characters.length > _stackLabelLength)) return true;
  final double room = (contentWidth - gap) / 2 - 2 * padCard;
  for (final String label in labels) {
    final TextPainter painter = TextPainter(
      text: TextSpan(text: label, style: labelStyle),
      textDirection: textDirection,
      textScaler: textScaler,
      maxLines: 1,
    )..layout();
    final double width = painter.width;
    painter.dispose();
    if (width > room) return true;
  }
  return false;
}

/// Asks one question and completes with true (confirm), false (back out) or null (dismissed by
/// Back or Esc; treat it as back out). A tap on the scrim never dismisses (confirm-dialog.md).
///
/// [useRootNavigator] null takes the [AuraOverlayScope] above, and with none opens on the root
/// navigator, so the scrim covers the whole screen (overlays.md).
Future<bool?> showAuraConfirmDialog(
  BuildContext context, {
  required String title,
  String? message,
  required String confirmLabel,
  required String cancelLabel,
  AuraConfirmDialogTone tone = AuraConfirmDialogTone.neutral,
  AuraConfirmDialogActionLayout actionLayout = AuraConfirmDialogActionLayout.auto,
  bool? useRootNavigator,
}) {
  final aura = context.aura;
  final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
  return Navigator.of(
    context,
    rootNavigator: AuraOverlayScope.rootNavigator(context, useRootNavigator),
  ).push<bool>(
    _ConfirmDialogRoute(
      theme: aura,
      duration: reduceMotion ? aura.motion.durReveal : aura.motion.durMedium,
      reduceMotion: reduceMotion,
      title: title,
      message: message,
      confirmLabel: confirmLabel,
      cancelLabel: cancelLabel,
      tone: tone,
      actionLayout: actionLayout,
    ),
  );
}

/// The dialog's container: the question, its consequence and the two answers, without scrim or
/// route (confirm-dialog.md, API). Galleries and tests use it directly.
class AuraConfirmDialog extends StatelessWidget {
  const AuraConfirmDialog({
    super.key,
    required this.title,
    this.message,
    required this.confirmLabel,
    required this.cancelLabel,
    this.tone = AuraConfirmDialogTone.neutral,
    this.actionLayout = AuraConfirmDialogActionLayout.auto,
    required this.onConfirm,
    required this.onCancel,
    this.autofocusCancel = false,
  });

  /// The question.
  final String title;

  /// The consequence, in at most two sentences.
  final String? message;

  /// The verb on the confirming action.
  final String confirmLabel;

  /// The verb on the dismissive action.
  final String cancelLabel;

  final AuraConfirmDialogTone tone;
  final AuraConfirmDialogActionLayout actionLayout;
  final VoidCallback onConfirm;
  final VoidCallback onCancel;

  /// Puts keyboard focus on the dismissive action when the dialog first builds.
  final bool autofocusCancel;

  /// The scrim's colour at [context]: the page dim, halved where the dialog is a pane of glass
  /// over a declared page (confirm-dialog.md, Glass). The route and a gallery's stand-in scrim
  /// both ask here.
  static Color scrimColor(BuildContext context) =>
      context.aura.pageDim(glass: AuraGlass.of(context) == AuraGlassForm.full);

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final BorderRadius corners = BorderRadius.circular(aura.radii.lg);

    final Widget text = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        // The container's own node carries the title as its name, so the text is not read twice.
        ExcludeSemantics(
          child: AuraPart(
            id: 'title',
            child: Text(title, style: aura.typography.headlineSmall(color: colors.ink.primary)),
          ),
        ),
        if (message != null) ...<Widget>[
          SizedBox(height: spacing.s2),
          AuraPart(
            id: 'message',
            child: Text(message!, style: aura.typography.bodySmall(color: colors.ink.secondary)),
          ),
        ],
      ],
    );

    final Widget actions = AuraPart(
      id: 'actions',
      child: LayoutBuilder(
        builder: (BuildContext context, BoxConstraints box) {
          final bool stacked = auraConfirmDialogStacks(
            layout: actionLayout,
            confirmLabel: confirmLabel,
            cancelLabel: cancelLabel,
            contentWidth: box.maxWidth,
            padCard: spacing.padCard,
            gap: spacing.s2,
            labelStyle: aura.typography.label,
            textScaler: MediaQuery.textScalerOf(context),
            textDirection: Directionality.of(context),
          );
          final Widget cancel = AuraButton(
            label: cancelLabel,
            variant: AuraButtonVariant.ghost,
            full: true,
            autofocus: autofocusCancel,
            onPressed: onCancel,
          );
          final Widget confirm = AuraButton(
            label: confirmLabel,
            variant: tone == AuraConfirmDialogTone.destructive
                ? AuraButtonVariant.destructive
                : AuraButtonVariant.primary,
            full: true,
            onPressed: onConfirm,
          );
          if (stacked) {
            return Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              spacing: spacing.s2,
              children: <Widget>[confirm, cancel],
            );
          }
          return Row(
            spacing: spacing.s2,
            children: <Widget>[
              Expanded(child: cancel),
              Expanded(child: confirm),
            ],
          );
        },
      ),
    );

    return Semantics(
      role: SemanticsRole.alertDialog,
      scopesRoute: true,
      namesRoute: true,
      explicitChildNodes: true,
      label: title,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: _dialogMaxWidth),
        child: AuraPart.around(
          id: 'container',
          builder: (BuildContext context, bool drawn, Widget child) {
            // The pane has its own rim and shadow, so the level 3 shadow is not drawn with it.
            if (AuraGlass.of(context) == AuraGlassForm.full) {
              return AuraGlassPane(
                radius: aura.radii.lg,
                tint: colors.surfaces.surface,
                surface: colors.surfaces.paper,
                frost: _glassFrost,
                blur: _glassBlur,
                child: child,
              );
            }
            return DecoratedBox(
              decoration: drawn
                  ? BoxDecoration(
                      color: colors.surfaces.surface,
                      borderRadius: corners,
                      boxShadow: aura.shadows.level3,
                    )
                  : const BoxDecoration(),
              child: child,
            );
          },
          child: Padding(
            padding: EdgeInsets.all(spacing.s6),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                // A safety net: an extreme text size scrolls here and the actions stay put.
                Flexible(child: SingleChildScrollView(child: text)),
                SizedBox(height: spacing.s6),
                actions,
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The route: the scrim and the dialog on one clock (confirm-dialog.md, Motion).
class _ConfirmDialogRoute extends PopupRoute<bool> {
  _ConfirmDialogRoute({
    required this.theme,
    required this.duration,
    required this.reduceMotion,
    required this.title,
    required this.message,
    required this.confirmLabel,
    required this.cancelLabel,
    required this.tone,
    required this.actionLayout,
  });

  /// The caller's theme, carried into a route that mounts above it.
  final AuraThemeData theme;
  final Duration duration;
  final bool reduceMotion;
  final String title;
  final String? message;
  final String confirmLabel;
  final String cancelLabel;
  final AuraConfirmDialogTone tone;
  final AuraConfirmDialogActionLayout actionLayout;

  @override
  Duration get transitionDuration => duration;

  @override
  Duration get reverseTransitionDuration => duration;

  // The scrim is drawn with the dialog so a tap on it can nudge instead of dismiss.
  @override
  bool get barrierDismissible => false;

  @override
  Color? get barrierColor => null;

  @override
  String? get barrierLabel => null;

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondary) {
    return AuraTheme(
      data: theme,
      child: AuraEscapeDismiss(
        onDismiss: () => navigator?.maybePop(),
        child: _ConfirmDialogPage(route: this, animation: animation),
      ),
    );
  }
}

class _ConfirmDialogPage extends StatefulWidget {
  const _ConfirmDialogPage({required this.route, required this.animation});

  final _ConfirmDialogRoute route;
  final Animation<double> animation;

  @override
  State<_ConfirmDialogPage> createState() => _ConfirmDialogPageState();
}

class _ConfirmDialogPageState extends State<_ConfirmDialogPage> with SingleTickerProviderStateMixin {
  late final AnimationController _nudge = AnimationController(vsync: this);

  @override
  void dispose() {
    _nudge.dispose();
    super.dispose();
  }

  void _scrimTap() {
    HapticFeedback.lightImpact();
    if (widget.route.reduceMotion || _nudge.isAnimating) return;
    final motion = context.aura.motion;
    // Two equal halves, 1 to 1.02 and back, on the standard curve.
    _nudge.duration = motion.durBase ~/ 2;
    _nudge.forward(from: 0).then((_) {
      if (mounted) _nudge.reverse();
    });
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final motion = aura.motion;
    final bool reduce = widget.route.reduceMotion;
    final Animation<double> clock = widget.animation;

    final Animation<double> scrimFade = reduce
        ? clock
        : CurvedAnimation(
            parent: clock,
            curve: const Interval(0, _scrimShare, curve: Curves.linear),
          );
    final Animation<double> scrimEased = reduce ? clock : _Eased(scrimFade, motion.standard);
    final Animation<double> containerFade = reduce ? clock : _Eased(clock, motion.decelerate);
    final Animation<double> enterScale = reduce
        ? const AlwaysStoppedAnimation<double>(1)
        : Tween<double>(begin: motion.dialogEnterScale, end: 1).animate(_Eased(clock, motion.decelerate));
    final Animation<double> nudgeScale = Tween<double>(
      begin: 1,
      end: motion.dialogNudgeScale,
    ).animate(_Eased(_nudge, motion.standard));

    return Stack(
      fit: StackFit.expand,
      children: <Widget>[
        ExcludeSemantics(
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: _scrimTap,
            child: FadeTransition(
              opacity: scrimEased,
              child: AuraPart(
                id: 'scrim',
                child: Builder(
                  builder: (BuildContext context) => ColoredBox(color: AuraConfirmDialog.scrimColor(context)),
                ),
              ),
            ),
          ),
        ),
        SafeArea(
          child: Padding(
            padding: EdgeInsets.all(aura.spacing.s6),
            child: Center(
              child: FadeTransition(
                opacity: containerFade,
                child: ScaleTransition(
                  scale: enterScale,
                  child: ScaleTransition(
                    scale: nudgeScale,
                    child: AuraConfirmDialog(
                      title: widget.route.title,
                      message: widget.route.message,
                      confirmLabel: widget.route.confirmLabel,
                      cancelLabel: widget.route.cancelLabel,
                      tone: widget.route.tone,
                      actionLayout: widget.route.actionLayout,
                      autofocusCancel: true,
                      onConfirm: () => Navigator.of(context).pop(true),
                      onCancel: () => Navigator.of(context).pop(false),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}

/// [parent] run through [curve] both ways (the exit is the entrance reversed).
class _Eased extends Animation<double> with AnimationWithParentMixin<double> {
  _Eased(this.parent, this.curve);

  @override
  final Animation<double> parent;
  final Curve curve;

  @override
  double get value => curve.transform(parent.value);
}
