// The route the menu opens in: an unseen catcher over the screen and the panel hung from the
// Field's enclosure (select-menu.md, Anatomy 1 and 2; Layout & behaviour; Motion).
import 'dart:ui' show lerpDouble;

import 'package:flutter/rendering.dart';
import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../select_panel/select_panel.dart' show AuraSelectOption;
import 'select_menu_layout.dart';
import 'select_menu_panel.dart';

/// The panel grows from this share of its size as it comes in, and shrinks to it as it leaves
/// (select-menu.md, Motion).
const double selectMenuEnterScale = 0.96;

/// A popup route with no dim: a tap anywhere outside the panel closes it with nothing picked and
/// goes no further; Back and Esc do the same. The page behind does not move.
class SelectMenuRoute<T extends Object> extends PopupRoute<T> {
  SelectMenuRoute({
    required this.options,
    required this.value,
    required this.semanticLabel,
    required this.link,
    required this.leader,
    required this.field,
    required this.room,
    required this.theme,
    required this.reduceMotion,
  });

  final List<AuraSelectOption<T>> options;
  final T? value;
  final String semanticLabel;

  /// The Field's enclosure: the panel follows it.
  final LayerLink link;
  final RenderLeaderLayer? leader;

  /// The Field's whole box, label row and all: over the field, the panel hangs from its top.
  final RenderBox? field;

  /// The room round the enclosure as it was measured when the menu was asked for.
  final SelectMenuRoom? room;

  /// The theme where it was opened, for a navigator with none above it.
  final AuraThemeData theme;

  /// Opens and closes at once.
  final bool reduceMotion;

  CurvedAnimation? _shown;

  @override
  Color? get barrierColor => null;

  @override
  bool get barrierDismissible => true;

  @override
  String? get barrierLabel => null;

  // The catcher is not announced.
  @override
  bool get semanticsDismissible => false;

  @override
  Duration get transitionDuration => reduceMotion ? Duration.zero : theme.motion.durFast;

  @override
  Duration get reverseTransitionDuration => transitionDuration;

  @override
  Widget buildModalBarrier() => const AuraPart(
    id: 'catcher',
    child: ModalBarrier(dismissible: true, barrierSemanticsDismissible: false),
  );

  /// Closes with [result], once: a second tap while it leaves reaches nothing below.
  void close([T? result]) {
    if (isCurrent) navigator?.pop<T>(result);
  }

  @override
  Widget buildPage(BuildContext context, Animation<double> animation, Animation<double> secondaryAnimation) {
    final Cubic ease = theme.motion.easeOut;
    // In on `easeOut`, and out the same way: it starts leaving at once and settles.
    final CurvedAnimation shown = _shown ??= CurvedAnimation(
      parent: animation,
      curve: ease,
      reverseCurve: ease.flipped,
    );
    Widget page = _MenuPage<T>(route: this, shown: shown);
    if (context.getInheritedWidgetOfExactType<AuraTheme>() == null) {
      page = AuraTheme(data: theme, child: page);
    }
    return page;
  }

  @override
  Widget buildTransitions(
    BuildContext context,
    Animation<double> animation,
    Animation<double> secondaryAnimation,
    Widget child,
  ) => child;

  @override
  void dispose() {
    _shown?.dispose();
    super.dispose();
  }
}

class _MenuPage<T extends Object> extends StatefulWidget {
  const _MenuPage({super.key, required this.route, required this.shown});

  final SelectMenuRoute<T> route;
  final Animation<double> shown;

  @override
  State<_MenuPage<T>> createState() => _MenuPageState<T>();
}

class _MenuPageState<T extends Object> extends State<_MenuPage<T>> {
  late SelectMenuRoom? _room = widget.route.room;
  EdgeInsets _safe = EdgeInsets.zero;

  @override
  void initState() {
    super.initState();
    SchedulerBinding.instance.addPostFrameCallback(_measure);
  }

  // After every frame while it is open, where the boxes may be read: the room round the
  // enclosure, which the panel is laid out from. The panel follows the enclosure through the link
  // as it moves; which side it hangs on, and how tall it may stand, catch up a frame later.
  void _measure(Duration _) {
    if (!mounted) return;
    final SelectMenuRoute<T> route = widget.route;
    final RenderObject? stage = route.navigator?.overlay?.context.findRenderObject();
    final SelectMenuRoom? room = measureSelectMenuRoom(
      leader: route.leader,
      field: route.field,
      stage: stage is RenderBox ? stage : null,
      safe: _safe,
    );
    if (room != null && room != _room) setState(() => _room = room);
    SchedulerBinding.instance.addPostFrameCallback(_measure);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final SelectMenuRoute<T> route = widget.route;
    final Animation<double> shown = widget.shown;
    _safe = selectMenuSafe(MediaQuery.of(context));
    final Widget panel = FadeTransition(
      opacity: shown,
      child: Semantics(
        scopesRoute: true,
        explicitChildNodes: true,
        child: SelectMenuPanel<T>(
          options: route.options,
          value: route.value,
          semanticLabel: route.semanticLabel,
          // The chosen value again changes nothing.
          onPick: (T picked) => route.close(picked == route.value ? null : picked),
          onClose: route.close,
          focusOnOpen: true,
        ),
      ),
    );
    return SelectMenuStage(
      child: CompositedTransformFollower(
        link: route.link,
        showWhenUnlinked: false,
        child: AnimatedBuilder(
          animation: shown,
          child: panel,
          builder: (BuildContext context, Widget? panel) => SelectMenuHang(
            room: _room,
            gap: aura.spacing.s1 + aura.spacing.s1 / 2,
            scale: lerpDouble(selectMenuEnterScale, 1, shown.value)!,
            child: panel,
          ),
        ),
      ),
    );
  }
}
