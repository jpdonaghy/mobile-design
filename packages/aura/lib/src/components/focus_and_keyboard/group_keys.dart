import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

/// Where a key sends the choice in a group the arrow keys move through
/// (focus-and-keyboard.md, Arrow keys inside groups).
enum AuraGroupMove { previous, next, first, last }

/// How a group's members lie, which is how its arrow keys are read.
enum AuraGroupLayout {
  /// Side by side (segments, a two way choice): Left and Right go the way they point, so they
  /// swap in right-to-left. Down does what the key toward the end does, and Up the other.
  row,

  /// Side by side over the content they choose (tabs): Left and Right as in a [row]. Up and
  /// Down are not the group's, so they still scroll the page under it.
  strip,

  /// One under another (radio rows, select rows): Down and Right are next, Up and Left are
  /// previous, whatever the reading direction.
  column,

  /// A value that rises (a rating, a range's handle): Up and the key toward the end are one
  /// more ([AuraGroupMove.next]); Down and the key toward the start are one less.
  value,
}

/// What [key] asks of a group, or null when the key is not the group's. Home and End are
/// [AuraGroupMove.first] and [AuraGroupMove.last] in every layout.
///
/// A chord is never the group's: Alt or Command with Left is the browser's way back, and it
/// stays the browser's. Nor is a key held with Shift.
AuraGroupMove? auraGroupMove(
  LogicalKeyboardKey key, {
  required AuraGroupLayout layout,
  TextDirection direction = TextDirection.ltr,
}) {
  final HardwareKeyboard keyboard = HardwareKeyboard.instance;
  if (keyboard.isControlPressed || keyboard.isMetaPressed || keyboard.isAltPressed || keyboard.isShiftPressed) {
    return null;
  }
  if (key == LogicalKeyboardKey.home) return AuraGroupMove.first;
  if (key == LogicalKeyboardKey.end) return AuraGroupMove.last;
  final bool swapped = direction == TextDirection.rtl && layout != AuraGroupLayout.column;
  if (key == LogicalKeyboardKey.arrowRight) return swapped ? AuraGroupMove.previous : AuraGroupMove.next;
  if (key == LogicalKeyboardKey.arrowLeft) return swapped ? AuraGroupMove.next : AuraGroupMove.previous;
  if (layout == AuraGroupLayout.strip) return null;
  final bool rises = layout == AuraGroupLayout.value;
  if (key == LogicalKeyboardKey.arrowDown) return rises ? AuraGroupMove.previous : AuraGroupMove.next;
  if (key == LogicalKeyboardKey.arrowUp) return rises ? AuraGroupMove.next : AuraGroupMove.previous;
  return null;
}

/// Where [move] lands from member [from] of [count], or null when there is nowhere else to go.
///
/// Members [enabled] refuses are passed over. With [wrap] a step past an end goes round to the
/// other end; without it the move stops there. [from] outside the group (-1: nothing has focus
/// yet) makes a step forward land on the first member and a step back on the last.
int? auraGroupTarget({
  required int from,
  required AuraGroupMove move,
  required int count,
  bool Function(int index)? enabled,
  bool wrap = false,
}) {
  bool ok(int i) => enabled == null || enabled(i);
  final bool inside = from >= 0 && from < count;
  AuraGroupMove to = move;
  if (!inside) {
    to = move == AuraGroupMove.next || move == AuraGroupMove.first ? AuraGroupMove.first : AuraGroupMove.last;
  }
  switch (to) {
    case AuraGroupMove.first:
      for (int i = 0; i < count; i++) {
        if (ok(i)) return i == from ? null : i;
      }
      return null;
    case AuraGroupMove.last:
      for (int i = count - 1; i >= 0; i--) {
        if (ok(i)) return i == from ? null : i;
      }
      return null;
    case AuraGroupMove.next:
    case AuraGroupMove.previous:
      final int step = to == AuraGroupMove.next ? 1 : -1;
      if (wrap) {
        for (int k = 1; k < count; k++) {
          final int i = (from + step * k) % count;
          if (ok(i)) return i;
        }
        return null;
      }
      for (int i = from + step; i >= 0 && i < count; i += step) {
        if (ok(i)) return i;
      }
      return null;
  }
}

/// Reads the arrow keys, Home and End for the control below, which holds the focus: a control
/// that is one Tab stop, or the rows of a roving one.
///
/// [onMove] is called for each press, and for each repeat while the key is held. The key is
/// then the control's, whether or not there was anywhere to go, so the page behind does not
/// scroll. It takes no focus itself and adds no stop: wrap the `AuraFocusable` that does.
///
/// ```dart
/// AuraGroupKeys(
///   layout: AuraGroupLayout.row,
///   onMove: (AuraGroupMove move) => choose(auraGroupTarget(from: chosen, move: move, count: n, wrap: true)),
///   child: AuraFocusable(
///     enabled: true,
///     builder: (context, focusVisible) => AuraFocusRing(visible: focusVisible, borderRadius: corners, child: track),
///   ),
/// )
/// ```
class AuraGroupKeys extends StatelessWidget {
  const AuraGroupKeys({super.key, required this.layout, required this.onMove, required this.child});

  final AuraGroupLayout layout;

  /// Null: the keys are left alone, as for a control that is off.
  final ValueChanged<AuraGroupMove>? onMove;

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final ValueChanged<AuraGroupMove>? onMove = this.onMove;
    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      onKeyEvent: onMove == null
          ? null
          : (FocusNode node, KeyEvent event) {
              if (event is KeyUpEvent) return KeyEventResult.ignored;
              final AuraGroupMove? move = auraGroupMove(
                event.logicalKey,
                layout: layout,
                direction: Directionality.of(context),
              );
              if (move == null) return KeyEventResult.ignored;
              onMove(move);
              return KeyEventResult.handled;
            },
      child: child,
    );
  }
}
