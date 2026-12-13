part of 'screen.dart';

/// Where a floating button may be mounted, and how many (screen.md, FAB slot; fab.md, Layout &
/// behaviour).
///
/// A screen keeps one round its `fab` slot with room for one button, and marks its children as
/// outside the slot. A gallery preview puts [AuraFabRegistry.specimen] round its own: any number
/// of buttons, and no screen needed.
class AuraFabRegistry extends StatefulWidget {
  /// A limitless registry, for gallery previews.
  const AuraFabRegistry.specimen({super.key, required this.child});

  final Widget child;

  /// Checks a floating button in where [context] sits; the button calls it once when it mounts
  /// and calls what it returns when it goes.
  ///
  /// Debug builds throw when [context] is not in a screen's `fab` slot (or under a specimen
  /// registry), or when the slot already holds a button. Other builds check nothing.
  static VoidCallback debugCheckIn(BuildContext context) {
    VoidCallback checkOut = _nothing;
    assert(() {
      final _FabScope? scope = context.getInheritedWidgetOfExactType<_FabScope>();
      if (scope == null || !scope.slot) {
        throw FlutterError.fromParts(<DiagnosticsNode>[
          ErrorSummary('An AuraFab is mounted outside a screen\'s fab slot.'),
          ErrorDescription(
            'A floating button lives only in AuraScreen.fab. A gallery preview can put '
            'AuraFabRegistry.specimen round it instead.',
          ),
        ]);
      }
      checkOut = scope.registry.add();
      return true;
    }());
    return checkOut;
  }

  static void _nothing() {}

  @override
  State<AuraFabRegistry> createState() => _AuraFabRegistryState();
}

class _AuraFabRegistryState extends State<AuraFabRegistry> {
  final _FabRegistry _registry = _FabRegistry(limit: null);

  @override
  Widget build(BuildContext context) => _FabScope(registry: _registry, slot: true, child: widget.child);
}

/// Counts the floating buttons checked in under one screen or one preview.
class _FabRegistry {
  _FabRegistry({required this.limit});

  /// How many buttons may be checked in at once; null is any number.
  final int? limit;
  int _count = 0;

  /// Checks one in and returns the call that checks it out again.
  VoidCallback add() {
    final int? limit = this.limit;
    if (limit != null && _count >= limit) {
      throw FlutterError.fromParts(<DiagnosticsNode>[
        ErrorSummary('A second AuraFab is mounted under one screen.'),
        ErrorDescription(
          'A screen holds at most one floating button. Change the one button\'s face instead of '
          'adding another.',
        ),
      ]);
    }
    _count++;
    bool out = false;
    return () {
      if (out) return;
      out = true;
      _count--;
    };
  }
}

/// Tells a floating button which registry it checks in with, and whether it sits in the slot.
class _FabScope extends InheritedWidget {
  const _FabScope({required this.registry, required this.slot, required super.child});

  final _FabRegistry registry;

  /// The button may live here: a screen's `fab` slot, or a specimen registry.
  final bool slot;

  @override
  bool updateShouldNotify(_FabScope oldWidget) => registry != oldWidget.registry || slot != oldWidget.slot;
}
