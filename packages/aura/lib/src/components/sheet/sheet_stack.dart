import 'package:flutter/scheduler.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../overlay_scope/overlay_scope.dart';
import 'sheet_logic.dart';
import 'sheet_pane.dart';
import 'sheet_route.dart';

/// What one layer of a sheet stack holds and how it sizes (sheet.md, AuraSheetStack: Layer
/// data). Each layer chooses a detent or fits its content on its own.
@immutable
class AuraSheetLayer {
  const AuraSheetLayer({
    required this.head,
    this.body = const <Widget>[],
    this.bodySliver,
    this.pinnedSubject,
    this.belowHead,
    this.footer,
    this.initialDetent = AuraSheetDetent.half,
    this.fitContent = false,
    this.onDispose,
  });

  /// Pinned identity and its dismiss or back affordance.
  final Widget head;

  /// Blocks in the layer's one scroller.
  final List<Widget> body;

  /// One lazy sliver in place of [body].
  final Widget? bodySliver;

  /// A compound subject pinned above the scroller.
  final Widget? pinnedSubject;

  /// A narrator pinned under the head.
  final Widget? belowHead;

  /// Pinned actions, only when earned.
  final Widget? footer;

  /// The first layer's opening height when it does not fit its content. A second layer has one
  /// fixed height and ignores it.
  final AuraSheetDetent initialDetent;

  /// Size to the content.
  final bool fitContent;

  /// On a second layer, runs exactly once: when it closes, when another replaces it, or when the
  /// stack goes.
  final VoidCallback? onDispose;
}

/// Builds the second layer; [closeLayer] closes it.
typedef AuraSheetLayerBuilder = AuraSheetLayer Function(VoidCallback closeLayer);

/// Opens a second layer over the first, replacing one already open.
typedef AuraSheetLayerOpener = void Function(AuraSheetLayerBuilder builder);

/// Two related sheets in one route under one barrier: a first layer, and at most one second
/// layer over it (sheet.md, AuraSheetStack). A third is not possible.
///
/// While the second is open the first recedes: inset `s3` on every side, a detented first layer
/// rises to the full detent, and it takes no touch, focus, semantics or scrolling, keeping its
/// draft state. The second stands at a fixed height 22 below the full detent's top and cannot be
/// dragged. Back, the barrier and a pull close the second first, then the route. Opened with
/// [showAuraSheetStack]; drawn in place it dismisses nothing.
class AuraSheetStack<T> extends StatefulWidget {
  const AuraSheetStack({
    super.key,
    required this.primaryBuilder,
    this.registerLayerOpener,
    this.isDismissible = true,
    this.enableDrag = true,
    this.canDismiss,
  });

  /// The first layer. `dismiss` closes the route with an optional result, if [canDismiss] lets it.
  final AuraSheetLayer Function(BuildContext context, void Function([T? result]) dismiss) primaryBuilder;

  /// Hands over the one way to open a second layer, once, as the stack starts.
  final void Function(AuraSheetLayerOpener openLayer)? registerLayerOpener;

  /// A tap on the barrier dismisses.
  final bool isDismissible;

  /// A pull down, with the body at its top, dismisses the layer on top.
  final bool enableDrag;

  /// When given, Back and the first layer's own dismiss go only if it returns true, and the
  /// barrier and the pull no longer dismiss the first layer.
  final bool Function()? canDismiss;

  @override
  State<AuraSheetStack<T>> createState() => _AuraSheetStackState<T>();
}

class _AuraSheetStackState<T> extends State<AuraSheetStack<T>> with SingleTickerProviderStateMixin {
  late final AnimationController _arrival = AnimationController(vsync: this);
  final FocusScopeNode _firstScope = FocusScopeNode(debugLabel: 'AuraSheetStack layer one');
  final FocusScopeNode _secondScope = FocusScopeNode(debugLabel: 'AuraSheetStack layer two');

  AuraSheetLayer? _second;
  bool _secondDisposed = true;
  bool _closing = false;

  /// Counts second layers, so a replacement starts afresh and a stale close is ignored.
  int _generation = 0;

  /// Where focus was on the first layer when the second opened.
  FocusNode? _restore;

  SheetRoute<Object?>? _route;

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  bool get _secondUp => _second != null && !_closing;

  @override
  void initState() {
    super.initState();
    widget.registerLayerOpener?.call(_open);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final SheetRoute<Object?>? route = SheetRouteScope.maybeOf(context);
    if (route != _route) {
      _route = route;
      _syncBarrier();
    }
  }

  @override
  void didUpdateWidget(AuraSheetStack<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isDismissible != oldWidget.isDismissible || widget.canDismiss != oldWidget.canDismiss) {
      _syncBarrier();
    }
  }

  @override
  void dispose() {
    _disposeSecond();
    _arrival.dispose();
    _firstScope.dispose();
    _secondScope.dispose();
    super.dispose();
  }

  /// The barrier closes the second layer while one is up, and otherwise the route, unless
  /// [AuraSheetStack.canDismiss] guards it.
  void _syncBarrier() {
    final SheetRoute<Object?>? route = _route;
    if (route == null) return;
    final bool enabled = widget.isDismissible && (_secondUp || widget.canDismiss == null);
    void apply() => route.setBarrier(action: _onBarrier, enabled: enabled);
    if (SchedulerBinding.instance.schedulerPhase == SchedulerPhase.persistentCallbacks) {
      SchedulerBinding.instance.addPostFrameCallback((Duration _) => apply());
    } else {
      apply();
    }
  }

  void _onBarrier() {
    if (_secondUp) {
      _close();
    } else {
      Navigator.maybePop(context);
    }
  }

  void _open(AuraSheetLayerBuilder builder) {
    if (!mounted) return;
    final bool replacing = _second != null;
    if (replacing) {
      _disposeSecond();
    } else {
      final FocusNode? focus = FocusManager.instance.primaryFocus;
      _restore = focus != null && (focus == _firstScope || focus.ancestors.contains(_firstScope)) ? focus : null;
    }
    setState(() {
      _generation++;
      _second = builder(_close);
      _secondDisposed = false;
      _closing = false;
    });
    if (_reduceMotion) {
      _arrival.value = 1;
    } else if (!replacing || !_arrival.isCompleted) {
      _arrival
        ..duration = context.aura.motion.durMedium
        ..forward();
    }
    _syncBarrier();
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (mounted && _second != null) _secondScope.requestFocus();
    });
  }

  void _close() {
    if (!mounted || !_secondUp) return;
    setState(() => _closing = true);
    _syncBarrier();
    if (_reduceMotion) {
      _remove();
      return;
    }
    final int generation = _generation;
    _arrival
      ..duration = context.aura.motion.durMedium
      ..reverse().whenCompleteOrCancel(() {
        if (mounted && generation == _generation && _closing) _remove();
      });
  }

  void _remove() {
    _disposeSecond();
    setState(() {
      _second = null;
      _closing = false;
    });
    _syncBarrier();
    final FocusNode? restore = _restore;
    _restore = null;
    SchedulerBinding.instance.addPostFrameCallback((Duration _) {
      if (!mounted) return;
      if (restore != null && restore.context != null && restore.canRequestFocus) {
        restore.requestFocus();
      } else {
        _firstScope.requestFocus();
      }
    });
  }

  void _disposeSecond() {
    final AuraSheetLayer? layer = _second;
    if (layer == null || _secondDisposed) return;
    _secondDisposed = true;
    layer.onDispose?.call();
  }

  void _dismiss([T? result]) {
    if (!mounted || _route == null) return;
    final bool Function()? guard = widget.canDismiss;
    if (guard != null && !guard()) return;
    Navigator.of(context).pop(result);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final SheetRoute<Object?>? route = _route;
    final AuraSheetLayer first = widget.primaryBuilder(context, _dismiss);
    final AuraSheetLayer? second = _second;
    final bool receded = _secondUp;
    // The first layer's pull closes the route only when nothing guards it.
    final bool firstPulls = route != null && widget.enableDrag && widget.canDismiss == null;

    Widget stack = Stack(
      fit: StackFit.expand,
      children: <Widget>[
        FocusScope(
          node: _firstScope,
          child: SheetPane(
            head: first.head,
            body: first.body,
            bodySliver: first.bodySliver,
            pinnedSubject: first.pinnedSubject,
            belowHead: first.belowHead,
            footer: first.footer,
            initialDetent: first.initialDetent,
            fitContent: first.fitContent,
            inset: receded ? aura.spacing.s3 : 0,
            forceFull: receded,
            interactive: !receded,
            onDismiss: firstPulls ? () => sheetPopRoute(context, route) : null,
            entrance: route?.animation,
          ),
        ),
        if (second != null)
          FocusScope(
            node: _secondScope,
            child: SheetPane(
              key: ValueKey<int>(_generation),
              head: second.head,
              body: second.body,
              bodySliver: second.bodySliver,
              pinnedSubject: second.pinnedSubject,
              belowHead: second.belowHead,
              footer: second.footer,
              fitContent: second.fitContent,
              fixedFraction: (double available) => sheetLayerTwoFraction(available, aura.spacing),
              interactive: !_closing,
              onDismiss: widget.enableDrag
                  ? () async {
                      _close();
                      return true;
                    }
                  : null,
              entrance: _arrival,
            ),
          ),
      ],
    );

    if (route != null) {
      // Back and Esc close the second layer first; a guard decides for the first.
      stack = PopScope<Object?>(
        canPop: second == null && widget.canDismiss == null,
        onPopInvokedWithResult: (bool didPop, Object? result) {
          if (didPop) return;
          if (_secondUp) {
            _close();
            return;
          }
          if (second != null) return;
          final bool Function()? guard = widget.canDismiss;
          if (guard != null && guard()) Navigator.of(context).pop(result);
        },
        child: stack,
      );
    }
    return stack;
  }
}

/// Opens a sheet stack and completes with what the first layer's `dismiss` was given, or null
/// (sheet.md, AuraSheetStack). Same barrier and motion as [showAuraSheet]; the route's own drag
/// is off, and the stack tracks the pull itself.
Future<T?> showAuraSheetStack<T>(
  BuildContext context, {
  required String barrierLabel,
  required AuraSheetLayer Function(BuildContext context, void Function([T? result]) dismiss) primaryBuilder,
  void Function(AuraSheetLayerOpener openLayer)? registerLayerOpener,
  bool? useRootNavigator,
  bool isDismissible = true,
  bool enableDrag = true,
  bool Function()? canDismiss,
}) {
  final NavigatorState navigator = Navigator.of(
    context,
    rootNavigator: AuraOverlayScope.rootNavigator(context, useRootNavigator),
  );
  return navigator.push<T>(
    SheetRoute<T>(
      label: barrierLabel,
      isDismissible: isDismissible && canDismiss == null,
      enableDrag: false,
      reduceMotion: MediaQuery.maybeDisableAnimationsOf(context) ?? false,
      theme: context.aura,
      builder: (BuildContext context) => AuraSheetStack<T>(
        primaryBuilder: primaryBuilder,
        registerLayerOpener: registerLayerOpener,
        isDismissible: isDismissible,
        enableDrag: enableDrag,
        canDismiss: canDismiss,
      ),
    ),
  );
}
