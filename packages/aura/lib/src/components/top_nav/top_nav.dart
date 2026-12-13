import 'dart:math' as math;

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../avatar/avatar.dart';
import '../glass/glass.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The glyph of a built-in tool (top-nav.md, Anatomy 8 to 10; Sizes: `actionIconSize`).
const double _toolGlyph = 22;

/// The account disc (top-nav.md, Anatomy 4).
const double _avatarSize = 36;

/// The account disc once condensed: the avatar's smallest size (top-nav.md, Sizes: Condensed).
const double _avatarCondensed = 24;

/// The title never grows past this text scale (top-nav.md, Layout & behaviour).
const double _titleMaxScale = 1.3;

/// The bottom line (top-nav.md, Anatomy 1).
const double _hairline = 1;

/// The share of the tint over the page in glass (top-nav.md, Glass: `surface`).
const double _paneFrost = 0.7;

/// How much of the page's colour lies over the page under the glass, at the bar's head
/// (top-nav.md, Glass: the fade).
const double _glassFadeOpacity = 0.8;

/// One of a page's own tools in the top bar: a mark and what it does (top-nav.md, Anatomy 8).
@immutable
class AuraTopNavTool {
  const AuraTopNavTool({required this.icon, required this.semanticsLabel, required this.onTap});

  final AuraIconName icon;

  /// The tool's spoken name, localized: "Filters".
  final String semanticsLabel;

  final VoidCallback onTap;
}

/// The bar at the top of a main page: account picture, title, your actions and up to three tools
/// (top-nav.md).
///
/// One variant. Search, To-do and Assistant each draw only when their label and callback are both
/// given. The bar is as tall as the content row plus 10, plus the top safe-area inset.
class AuraTopNav extends StatelessWidget {
  const AuraTopNav({
    super.key,
    required this.title,
    this.initials,
    this.accountAvatar,
    required this.accountSemanticsLabel,
    required this.onAccountTap,
    this.actions = const <Widget>[],
    this.tools = const <AuraTopNavTool>[],
    this.searchSemanticsLabel,
    this.onSearchTap,
    this.todoSemanticsLabel,
    this.onTodoTap,
    this.assistantSemanticsLabel,
    this.onAssistantTap,
    this.assistantIcon = AuraIconName.sparkle,
    this.showTodoBadge = false,
    this.condensed = false,
  }) : assert(
         (initials == null) != (accountAvatar == null),
         'Supply exactly one of initials and accountAvatar',
       ),
       assert(
         (searchSemanticsLabel == null) == (onSearchTap == null),
         'searchSemanticsLabel and onSearchTap come together',
       ),
       assert(
         (todoSemanticsLabel == null) == (onTodoTap == null),
         'todoSemanticsLabel and onTodoTap come together',
       ),
       assert(
         (assistantSemanticsLabel == null) == (onAssistantTap == null),
         'assistantSemanticsLabel and onAssistantTap come together',
       );

  /// A short single-line workspace title.
  final String title;

  /// Up to two initials for the default account disc.
  final String? initials;

  /// An avatar of your own, placed unchanged in the account target.
  final Widget? accountAvatar;

  final String accountSemanticsLabel;
  final VoidCallback onAccountTap;

  /// Widgets after the title and before the page's tools.
  final List<Widget> actions;

  /// The page's own tools, such as Filters: each the mark alone, drawn as the built-in tools are,
  /// before them. A rule follows what the page added when a built-in tool comes after.
  final List<AuraTopNavTool> tools;

  final String? searchSemanticsLabel;
  final VoidCallback? onSearchTap;
  final String? todoSemanticsLabel;
  final VoidCallback? onTodoTap;
  final String? assistantSemanticsLabel;
  final VoidCallback? onAssistantTap;

  /// The Assistant glyph.
  final AuraIconName assistantIcon;

  /// A quiet dot on To-do: something is waiting.
  final bool showTodoBadge;

  /// The page has scrolled: the bar hugs its content, and opens again when it is set back to
  /// false. The host sets it; the bar does not watch the page (top-nav.md, Sizes: Condensed).
  final bool condensed;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    // One progress, 0 at rest and 1 condensed, moves every measure together.
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(end: condensed ? 1 : 0),
      duration: reduceMotion ? Duration.zero : aura.motion.durMedium,
      curve: aura.motion.decelerate,
      builder: (BuildContext context, double progress, Widget? _) => _build(context, progress),
    );
  }

  Widget _build(BuildContext context, double p) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final double inset = MediaQuery.maybePaddingOf(context)?.top ?? 0;
    double along(double rest, double condensed) => rest + (condensed - rest) * p;
    // Band breathing: `s2 + s1/2`, split evenly above and below the row; none once condensed.
    final double fullBreathing = spacing.s2 + spacing.s1 / 2;
    final double breathing = along(fullBreathing, 0);
    // Condensed, the row is the small avatar and `s3` round it: 6 above and 6 below.
    final double rowHeight = along(spacing.rowH, _avatarCondensed + spacing.s3);
    final double barHeight = rowHeight + breathing;
    final double avatar = along(_avatarSize, _avatarCondensed);
    final double accountBox = along(aura.affordance.standardTapTarget, aura.affordance.touchTarget);
    // A target is never taller than the row it stands in.
    final double targetHeight = math.min(accountBox, rowHeight);
    final double toolWidth = aura.affordance.standardTapTarget;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    // Reduced motion keeps the wash and drops the scale.
    final AuraPressTreatment treatment = reduceMotion ? AuraPressTreatment.tint : AuraPressTreatment.compress;
    final BorderRadius round = BorderRadius.circular(aura.radii.pill);

    Widget target({
      required String label,
      required VoidCallback onTap,
      required Widget visual,
      required String part,
      required double washSize,
      required double width,
      required double height,
    }) => SizedBox(
      // The box fixes the target's size; the loose Center lets the pressable's 48 floor settle at
      // it, so the target travels from 48 to 44 without overflow.
      width: width,
      height: height,
      child: Center(
        child: AuraPart.around(
          id: part,
          child: AuraPressable(
            onTap: onTap,
            treatment: treatment,
            borderRadius: round,
            semanticLabel: label,
            excludeChildSemantics: true,
            child: SizedBox.square(
              dimension: washSize,
              child: Center(child: visual),
            ),
          ),
        ),
      ),
    );

    Widget tool(
      String label,
      VoidCallback onTap,
      AuraIconName icon,
      Color color,
      String part, {
      bool badge = false,
    }) {
      Widget glyph = AuraIcon(name: icon, size: _toolGlyph, color: color);
      if (badge) {
        final double dot = spacing.s2 - spacing.s1 / 4;
        final double ring = spacing.s1 / 2;
        glyph = Stack(
          clipBehavior: Clip.none,
          children: <Widget>[
            glyph,
            PositionedDirectional(
              top: -ring,
              end: -ring,
              child: AuraPart(
                id: 'badge',
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: colors.warning.color,
                    border: Border.all(color: colors.surfaces.paper, width: ring),
                  ),
                  child: SizedBox.square(dimension: dot + ring * 2),
                ),
              ),
            ),
          ],
        );
      }
      return target(
        label: label,
        onTap: onTap,
        visual: glyph,
        part: part,
        washSize: spacing.s7,
        width: toolWidth,
        height: targetHeight,
      );
    }

    final Widget account = target(
      label: accountSemanticsLabel,
      onTap: onAccountTap,
      part: 'account-target',
      washSize: avatar,
      width: accountBox,
      height: targetHeight,
      // A caller's avatar shrinks whole, laid out at the scaled size.
      visual: accountAvatar == null
          ? AuraAvatar(semanticLabel: null, initials: initials!.trim(), size: avatar)
          : SizedBox.square(
              dimension: avatar,
              child: FittedBox(
                child: SizedBox.square(dimension: _avatarSize, child: accountAvatar),
              ),
            ),
    );

    final Widget row = Padding(
      padding: EdgeInsetsDirectional.only(
        start: along(spacing.s3 + spacing.s1 / 2, fullBreathing),
        end: spacing.s2 + spacing.s1 / 4,
      ),
      child: SizedBox(
        height: rowHeight,
        child: AuraPart.around(
          id: 'content-row',
          child: Row(
            children: <Widget>[
              account,
              // 10 from the disc's edge: the target already holds the rest of its size round the disc.
              SizedBox(width: fullBreathing - (accountBox - avatar) / 2),
              Expanded(
                child: AuraPart(
                  id: 'title',
                  child: MediaQuery.withClampedTextScaling(
                    maxScaleFactor: _titleMaxScale,
                    child: Semantics(
                      header: true,
                      label: title,
                      excludeSemantics: true,
                      child: Text(
                        title,
                        maxLines: 1,
                        softWrap: false,
                        overflow: TextOverflow.ellipsis,
                        style: aura.typography.barTitle.copyWith(color: colors.ink.primary),
                      ),
                    ),
                  ),
                ),
              ),
              ...actions,
              for (final AuraTopNavTool own in tools)
                tool(own.semanticsLabel, own.onTap, own.icon, colors.ink.secondary, 'page-tool'),
              // What the page added, set apart from the tools every page has.
              if ((actions.isNotEmpty || tools.isNotEmpty) &&
                  (onSearchTap != null || onTodoTap != null || onAssistantTap != null))
                Padding(
                  padding: EdgeInsets.symmetric(horizontal: spacing.s1 + spacing.s1 / 2),
                  child: AuraPart(
                    id: 'tool-rule',
                    child: SizedBox(
                      width: _hairline,
                      height: along(spacing.s6 + spacing.s1, spacing.s5),
                      child: ColoredBox(color: colors.hairlines.line),
                    ),
                  ),
                ),
              if (onSearchTap != null)
                tool(
                  searchSemanticsLabel!,
                  onSearchTap!,
                  AuraIconName.search,
                  colors.ink.secondary,
                  'search-tool',
                ),
              if (onTodoTap != null)
                tool(
                  todoSemanticsLabel!,
                  onTodoTap!,
                  AuraIconName.checkCircle,
                  colors.ink.secondary,
                  'todo-tool',
                  badge: showTodoBadge,
                ),
              if (onAssistantTap != null)
                tool(assistantSemanticsLabel!, onAssistantTap!, assistantIcon, colors.brand.press, 'assistant-tool'),
            ],
          ),
        ),
      ),
    );

    final bool dark = aura.brightness == Brightness.dark;
    // Only a pane over a declared page is glass; every other answer is the bar as it was.
    final bool glass = AuraGlass.of(context) == AuraGlassForm.full;
    final Widget content = SizedBox(
      height: inset + barHeight,
      child: Stack(
        children: <Widget>[
          Positioned.fill(
            child: AuraPart(
              id: 'safe-area-spacer',
              child: Align(
                alignment: AlignmentDirectional.topStart,
                child: SizedBox(height: inset, width: 0),
              ),
            ),
          ),
          Positioned(top: inset + breathing / 2, left: 0, right: 0, child: row),
          // The line is drawn over the content and adds no height. Glass marks its edge with its rim.
          if (!glass)
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: _hairline,
              child: ColoredBox(color: colors.hairlines.line),
            ),
        ],
      ),
    );
    return AnnotatedRegion<SystemUiOverlayStyle>(
      // Dark theme asks for light status-bar content, light theme for dark.
      value: dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      child: AuraPart.around(
        id: 'surface',
        builder: (BuildContext context, bool drawn, Widget child) {
          if (glass) return drawn ? _GlassBar(frost: _paneFrost, child: child) : child;
          return DecoratedBox(
            decoration: BoxDecoration(
              color: drawn ? colors.surfaces.paper : null,
              boxShadow: drawn ? aura.shadows.level1 : null,
            ),
            child: child,
          );
        },
        child: content,
      ),
    );
  }
}

/// The bar's pane, cut at the top and both sides, which are the screen's: only its bottom edge
/// shows a rim, and its shadow falls below it. Under the pane the page's colour is laid over the
/// page, held from the top to a step above the bar's bottom edge and clearing to that edge, so
/// what scrolls beneath shows at the edge and thins out behind the title and the safe area.
class _GlassBar extends StatelessWidget {
  const _GlassBar({required this.frost, required this.child});

  final double frost;

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final Color paper = context.aura.colors.surfaces.paper;
    // The fade clears over the bar's last step, below the title's line.
    final double clears = context.aura.spacing.s6;
    // Unclipped below, where the pane's shadow falls on the page.
    return Stack(
      clipBehavior: Clip.none,
      children: <Widget>[
        Positioned.fill(
          // The fade lies over the page in what the glass reads.
          child: AuraGlassBackdrop.over(
            token: Object.hash(paper, clears),
            painter: (Canvas canvas, Size size) =>
                _paintGlassFade(canvas, size, paper: paper, clears: clears),
            child: AuraGlassPane(
              radius: 0,
              tint: paper,
              surface: paper,
              frost: frost,
              cut: const AuraGlassCut(left: true, top: true, right: true),
            ),
          ),
        ),
        child,
      ],
    );
  }
}

/// The fade under the glass (top-nav.md, Glass: the fade): the page's colour, held from the top
/// to [clears] above the bar's bottom edge, then clearing to nothing at that edge.
void _paintGlassFade(Canvas canvas, Size size, {required Color paper, required double clears}) {
  if (size.isEmpty) return;
  final Rect bar = Offset.zero & size;
  final Color held = paper.withValues(alpha: paper.a * _glassFadeOpacity);
  final double stop = math.max(0, 1 - clears / size.height);
  canvas.drawRect(
    bar,
    Paint()
      ..shader = LinearGradient(
        begin: Alignment.topCenter,
        end: Alignment.bottomCenter,
        colors: <Color>[held, held, paper.withValues(alpha: 0)],
        stops: <double>[0, stop, 1],
      ).createShader(bar),
  );
}
