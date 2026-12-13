import 'package:flutter/widgets.dart';

/// Marks a surface anchored to the bottom of the screen (the nav pill, a sheet footer, a page
/// footer) so that toasts in the same overlay sit above it (toast.md, Obstruction registry).
///
/// It passes [child] through untouched: no layout, semantics or hit-test change. While it is
/// mounted and its subtree is active (tickers enabled), its bounds count; the toast stack reads
/// its top edge after each frame it is on screen, so moves, route animations, focus and
/// registration changes all reach it. Internal: Aura's own bottom surfaces wrap themselves in it.
class AuraToastObstruction extends StatefulWidget {
  const AuraToastObstruction({super.key, required this.child});

  final Widget child;

  @override
  State<AuraToastObstruction> createState() => _ObstructionState();
}

class _ObstructionState extends State<AuraToastObstruction> {
  bool _active = false;

  @override
  void initState() {
    super.initState();
    ToastObstructions.instance._add(this);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // An inactive subtree (an offstage route, a hidden tab) does not obstruct.
    final bool active = TickerMode.valuesOf(context).enabled;
    if (active == _active) return;
    _active = active;
    ToastObstructions.instance._changed();
  }

  @override
  void dispose() {
    ToastObstructions.instance._remove(this);
    super.dispose();
  }

  /// The child's laid-out box, or null before layout.
  RenderBox? get _box {
    final RenderObject? box = context.findRenderObject();
    return box is RenderBox && box.attached && box.hasSize ? box : null;
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

/// Every mounted [AuraToastObstruction]. A toast stack keeps the ones inside its own overlay.
class ToastObstructions extends ChangeNotifier {
  ToastObstructions._();

  static final ToastObstructions instance = ToastObstructions._();

  final Set<_ObstructionState> _all = <_ObstructionState>{};

  /// The laid-out boxes of the active obstructions.
  Iterable<RenderBox> get boxes sync* {
    for (final _ObstructionState obstruction in _all) {
      if (!obstruction._active) continue;
      final RenderBox? box = obstruction._box;
      if (box != null) yield box;
    }
  }

  void _add(_ObstructionState obstruction) {
    _all.add(obstruction);
    _changed();
  }

  void _remove(_ObstructionState obstruction) {
    if (_all.remove(obstruction)) _changed();
  }

  void _changed() => notifyListeners();
}
