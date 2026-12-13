import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

/// Escape closes the topmost thing that covers the page (focus-and-keyboard.md, Escape). This is
/// the one place the key is bound: [onDismiss] takes the way out Back takes, so whatever guards a
/// close holds for the key too.
///
/// It hears the key from anywhere inside it, that is while focus is inside it. With [onDismiss]
/// null nothing is bound and the key goes on to whatever is behind.
class AuraEscapeDismiss extends StatelessWidget {
  const AuraEscapeDismiss({super.key, required this.onDismiss, required this.child});

  final VoidCallback? onDismiss;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final VoidCallback? dismiss = onDismiss;
    // Not a stop of its own: it only listens to the keys that rise from inside. It is there with
    // no callback too, letting every key by, so the tree keeps one shape as a callback comes and
    // goes and what is inside keeps its state.
    return Focus(
      canRequestFocus: false,
      skipTraversal: true,
      descendantsAreFocusable: true,
      onKeyEvent: (FocusNode _, KeyEvent event) {
        if (dismiss == null || event.logicalKey != LogicalKeyboardKey.escape) return KeyEventResult.ignored;
        if (event is KeyDownEvent) dismiss();
        return KeyEventResult.handled;
      },
      child: child,
    );
  }
}
