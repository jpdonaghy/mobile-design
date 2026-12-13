import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../overlay_scope/overlay_scope.dart';
import 'sheet_glass.dart';
import 'sheet_logic.dart';
import 'sheet_pane.dart';
import 'sheet_route.dart';

export 'sheet_frame.dart' show AuraSheetFrame;
export 'sheet_logic.dart' show AuraSheetDetent;
export 'sheet_stack.dart'
    show AuraSheetLayer, AuraSheetLayerBuilder, AuraSheetLayerOpener, AuraSheetStack, showAuraSheetStack;

/// A bottom sheet that shows more about a selected record without becoming a screen
/// (sheet.md).
///
/// A pinned head, an optional pinned subject and narrator, one scrolling body and an optional
/// footer of actions the person may take. Only the body scrolls. Detented, it rests at peek,
/// half or full and follows the finger between them, the body moving the sheet before it
/// scrolls; fitting its content, it is as tall as what it holds up to the full detent, a lazy list
/// included, and grows and shrinks as one, or with [keepFitHeight] only grows. Open it with
/// [showAuraSheet]; drawn in place, it drags between its detents and dismisses nothing.
class AuraSheet extends StatelessWidget {
  const AuraSheet({
    super.key,
    required this.head,
    this.body = const <Widget>[],
    this.bodySliver,
    this.pinnedSubject,
    this.belowHead,
    this.footer,
    this.initialDetent = AuraSheetDetent.half,
    this.fitContent = false,
    this.keepFitHeight = false,
    this.flushBody = false,
    this.inset,
  });

  /// Pinned identity and its dismiss or back affordance, usually an `AuraSheetHeader`.
  final Widget head;

  /// Body blocks in the sheet's one scroller. Exclusive with [bodySliver].
  final List<Widget> body;

  /// One lazy sliver body. Exclusive with [body].
  final Widget? bodySliver;

  /// A compound subject pinned above the scroller.
  final Widget? pinnedSubject;

  /// A narrator pinned under the head.
  final Widget? belowHead;

  /// Pinned actions, only when earned.
  final Widget? footer;

  /// The opening height when [fitContent] is false.
  final AuraSheetDetent initialDetent;

  /// Size to the content, up to the full detent.
  final bool fitContent;

  /// With [fitContent]: never get shorter while open. It stays as tall as the tallest its content
  /// has needed, up to the cap as it is now, the room left over between the content and the
  /// footer; for a list that is searched or filtered, so the field being typed in stays put.
  final bool keepFitHeight;

  /// Drops the body's `s3` top and bottom inset, for rows that carry their own (an action
  /// sheet's rows). Other content in a flush sheet pads itself by `s3` vertically. With no
  /// footer, `s6` (or the safe area) still stands under the last row.
  final bool flushBody;

  /// Uniform inset round the frame; recedes a first sheet when a second layer is present.
  final double? inset;

  /// The scrim behind a sheet at [context]: the page dim, halved where the sheet is glass
  /// (sheet.md, showAuraSheet: Barrier; Glass). [showAuraSheet] draws its barrier in it; a host
  /// that draws a sheet in place over its own scrim uses it too.
  static Color scrimOf(BuildContext context) => context.aura.pageDim(glass: sheetDrawsGlass(context));

  @override
  Widget build(BuildContext context) {
    final SheetRoute<Object?>? route = SheetRouteScope.maybeOf(context);
    return SheetPane(
      head: head,
      body: body,
      bodySliver: bodySliver,
      pinnedSubject: pinnedSubject,
      belowHead: belowHead,
      footer: footer,
      initialDetent: initialDetent,
      fitContent: fitContent,
      keepFitHeight: keepFitHeight,
      flushBody: flushBody,
      inset: inset ?? 0,
      onDismiss: route != null && route.enableDrag ? () => sheetPopRoute(context, route) : null,
      entrance: route?.animation,
    );
  }
}

/// Opens the sheet [builder] returns and completes with what it is popped with, or null when it
/// is dismissed (sheet.md, showAuraSheet).
///
/// The barrier is [AuraSheet.scrimOf] (the page dim, half of it under a sheet of glass) and is
/// named [barrierLabel]. A tap on it dismisses when [isDismissible]; a pull down dismisses when
/// [enableDrag]; Back and Esc always do, through any guard the sheet's content sets.
/// [useRootNavigator] null takes the [AuraOverlayScope] above, and with none opens on the root
/// navigator, over the app's shell.
Future<T?> showAuraSheet<T>(
  BuildContext context, {
  required String barrierLabel,
  required WidgetBuilder builder,
  bool? useRootNavigator,
  bool isDismissible = true,
  bool enableDrag = true,
}) {
  final NavigatorState navigator = Navigator.of(
    context,
    rootNavigator: AuraOverlayScope.rootNavigator(context, useRootNavigator),
  );
  return navigator.push<T>(
    SheetRoute<T>(
      label: barrierLabel,
      isDismissible: isDismissible,
      enableDrag: enableDrag,
      reduceMotion: MediaQuery.maybeDisableAnimationsOf(context) ?? false,
      theme: context.aura,
      builder: builder,
    ),
  );
}
