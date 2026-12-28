// AuraOverlayScope: where sheets, dialogs and menus are mounted (specs/foundations/overlays.md).
import 'package:flutter/widgets.dart';

/// An inherited setting that decides where transient surfaces are mounted. It adds no visuals,
/// semantics, focus or motion, and it draws and clips nothing.
///
/// With none above, everything mounts at the root, over the app's shell. A gallery, a preview, a
/// split view or a test harness puts [AuraOverlayScope.local] above its own navigator, and
/// everything then stays inside that navigator and its overlay.
class AuraOverlayScope extends InheritedWidget {
  const AuraOverlayScope({
    super.key,
    this.useRootNavigator = true,
    this.useRootOverlay = true,
    required super.child,
  });

  /// Keeps every surface inside the nearest navigator and overlay.
  const AuraOverlayScope.local(Widget child, {super.key})
    : useRootNavigator = false,
      useRootOverlay = false,
      super(child: child);

  /// Navigator-based surfaces: sheets, the action sheet, the confirm dialog, the full-screen modal.
  final bool useRootNavigator;

  /// Overlay-entry surfaces: anchored menus, toasts.
  final bool useRootOverlay;

  /// The scope above [context], if there is one. Reads without subscribing: surfaces ask once,
  /// when they open.
  static AuraOverlayScope? maybeOf(BuildContext context) =>
      context.getInheritedWidgetOfExactType<AuraOverlayScope>();

  /// Whether a navigator-based surface opens on the root navigator: what the call says, else
  /// what the scope says, else the root.
  static bool rootNavigator(BuildContext context, [bool? explicit]) =>
      explicit ?? maybeOf(context)?.useRootNavigator ?? true;

  /// Whether an overlay-entry surface opens in the root overlay: what the call says, else what
  /// the scope says, else the root.
  static bool rootOverlay(BuildContext context, [bool? explicit]) =>
      explicit ?? maybeOf(context)?.useRootOverlay ?? true;

  @override
  bool updateShouldNotify(AuraOverlayScope old) =>
      old.useRootNavigator != useRootNavigator || old.useRootOverlay != useRootOverlay;
}

/// Draws overlays below it in place, where they stand, instead of in an overlay
/// (specs/foundations/overlays.md, AuraOverlayInPlace). A menu is laid out with its trigger in
/// one box that keeps its size whether the menu is open or not, so a gallery or a test can show
/// several at once. A full-screen modal leaves the host's route and focus alone. Apps never use it.
///
/// [open] is how each one starts. After that it behaves as it does in an app: its trigger opens
/// and closes it with the same motion, choosing a row closes it, Escape closes it. In place there
/// is no outside tap and no one-at-a-time rule.
class AuraOverlayInPlace extends InheritedWidget {
  const AuraOverlayInPlace({super.key, this.open = true, required super.child});

  /// Whether each anchored overlay below starts open.
  final bool open;

  /// The nearest hold, or null in an app. Read once, when an overlay component first builds.
  static AuraOverlayInPlace? maybeOf(BuildContext context) =>
      context.getInheritedWidgetOfExactType<AuraOverlayInPlace>();

  @override
  bool updateShouldNotify(AuraOverlayInPlace oldWidget) => false;
}
