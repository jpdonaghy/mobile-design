// AuraFullScreenModal: a page that slides up over everything, for a task with several fields or
// steps (specs/components/09-overlays/full-screen-modal.md).
library;

import 'dart:async';

import 'package:flutter/scheduler.dart';
import 'package:flutter/semantics.dart' show SemanticsRole;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../../theme/theme.dart';
import '../badge/badge.dart';
import '../confirm_dialog/confirm_dialog.dart';
import '../overlay_scope/overlay_scope.dart';
import '../part/part.dart';
import '../screen/screen.dart';
import '../sheet_header/sheet_header.dart';

part 'full_screen_modal_route.dart';

/// The line under the head (full-screen-modal.md, Sizes: header container, 1 px).
const double _headLineWidth = 1;

/// The question asked before a dirty page closes (full-screen-modal.md, API). Always shown as a
/// destructive confirm dialog whose confirming answer leaves.
@immutable
class AuraFullScreenModalDiscard {
  const AuraFullScreenModalDiscard({
    required this.title,
    this.message,
    required this.confirmLabel,
    required this.cancelLabel,
  });

  /// The question: "Discard this request?"
  final String title;

  /// What is lost, in at most two sentences.
  final String? message;

  /// The verb that leaves: "Discard".
  final String confirmLabel;

  /// The verb that stays: "Keep editing".
  final String cancelLabel;
}

/// A page over the whole screen with the sheet header over a line, one scrolling body and an
/// optional footer pinned at the bottom (full-screen-modal.md).
///
/// Open it with [pushAuraFullScreenModal]. Close, Esc, Back and the back gesture take one path:
/// with [dirty] and a [discard] question they ask first, and while [busy] they do nothing. Pass
/// [onClose] to leave with a value instead of the default pop.
class AuraFullScreenModal extends StatefulWidget {
  const AuraFullScreenModal({
    super.key,
    required this.title,
    this.subtitle,
    this.badgeLabel,
    this.badgeTone = AuraBadgeTone.neutral,
    required this.closeSemanticLabel,
    required this.body,
    this.footer,
    this.padTop,
    this.dirty = false,
    this.discard,
    this.busy = false,
    this.onClose,
  }) : assert(title != '', 'a full-screen modal needs a title'),
       assert(closeSemanticLabel != '', 'Close needs a spoken label');

  /// Says the task: "Request time off". Also the dialog's spoken name.
  final String title;

  final String? subtitle;

  /// A worded status under the title.
  final String? badgeLabel;
  final AuraBadgeTone badgeTone;

  /// The spoken label of Close.
  final String closeSemanticLabel;

  /// The blocks of the one scrolling column, placed with no gap: they space themselves. Wrap an
  /// edge-to-edge block in [AuraFullBleed].
  final List<Widget> body;

  /// Pinned below the body, usually a page footer holding the main action. It owns the bottom
  /// safe area.
  final Widget? footer;

  /// The space between the head's line and the first block; null is `spacing.s5` (20). A value
  /// of its own, 0 included, wins. A body that opens with rows that draw lines edge to edge
  /// passes 0, so the first row starts at the line; any other opening (an alert, a legend, a
  /// field, a paragraph) keeps the 20.
  final double? padTop;

  /// Closing would throw away what was entered.
  final bool dirty;

  /// The question asked before closing while [dirty].
  final AuraFullScreenModalDiscard? discard;

  /// Something is in flight: Close is unavailable, and Back and Esc do nothing.
  final bool busy;

  /// Called instead of popping the route, once closing is settled. The route's own pop is then
  /// blocked, so the flow decides how to leave and with what value.
  final VoidCallback? onClose;

  @override
  State<AuraFullScreenModal> createState() => _AuraFullScreenModalState();
}

class _AuraFullScreenModalState extends State<AuraFullScreenModal> {
  /// Holds keyboard focus inside the page when Close cannot, so Esc still reaches it.
  final FocusNode _holder = FocusNode(debugLabel: 'AuraFullScreenModal', skipTraversal: true);

  /// The discard question is on its way or up: a second request does not ask again.
  bool _asking = false;

  /// Back can pop the route directly only when there is nothing to ask and nothing to wait for.
  bool get _canPopNatively =>
      !widget.busy && widget.onClose == null && !(widget.dirty && widget.discard != null);

  @override
  void didUpdateWidget(AuraFullScreenModal oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Going busy disables Close; if it had focus, keep focus in the page rather than lose it to
    // the route, so Esc is still heard once the page is free again.
    if (widget.busy && !oldWidget.busy && _holder.hasFocus) {
      SchedulerBinding.instance.addPostFrameCallback((Duration _) {
        if (mounted && !_holder.hasFocus) _holder.requestFocus();
      });
    }
  }

  @override
  void dispose() {
    _holder.dispose();
    super.dispose();
  }

  /// The one close path: Close, Esc, Back and the back gesture all come here.
  Future<void> _requestClose() async {
    if (widget.busy || _asking) return;
    // Only the page on top closes: not while something it opened covers it, nor once it leaves.
    final ModalRoute<Object?>? route = ModalRoute.of(context);
    if (route != null && !route.isCurrent) return;
    final AuraFullScreenModalDiscard? question = widget.discard;
    if (widget.dirty && question != null && Navigator.maybeOf(context) != null) {
      _asking = true;
      final bool? leave;
      try {
        // On the page's own navigator, straight over it.
        leave = await showAuraConfirmDialog(
          context,
          title: question.title,
          message: question.message,
          confirmLabel: question.confirmLabel,
          cancelLabel: question.cancelLabel,
          tone: AuraConfirmDialogTone.destructive,
          useRootNavigator: false,
        );
      } finally {
        _asking = false;
      }
      if (!mounted || leave != true) return;
    }
    _leave();
  }

  void _leave() {
    final VoidCallback? onClose = widget.onClose;
    if (onClose != null) {
      onClose();
      return;
    }
    if (AuraOverlayInPlace.maybeOf(context) != null) return;
    final ModalRoute<Object?>? route = ModalRoute.of(context);
    if (route == null || !route.isCurrent) return;
    Navigator.of(context).pop();
  }

  void _close() => unawaited(_requestClose());

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final EdgeInsets safe = MediaQuery.paddingOf(context);
    final Widget? footer = widget.footer;
    // Focus starts on Close when the page opens as a route; drawn in place it takes none.
    final bool inPlace = AuraOverlayInPlace.maybeOf(context) != null;
    final bool opened = !inPlace && ModalRoute.of(context) != null;

    // A line on the head's bottom edge, edge to edge, painted inside it so the head keeps its
    // height. It stays whether or not the body is scrolled.
    final Widget header = AuraPart.around(
      id: 'header',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn
            ? BoxDecoration(
                border: Border(
                  bottom: BorderSide(color: aura.colors.hairlines.line, width: _headLineWidth),
                ),
              )
            : const BoxDecoration(),
        child: child,
      ),
      child: Padding(
        padding: EdgeInsetsDirectional.only(
          start: spacing.padScreen,
          end: spacing.padScreen,
          top: safe.top + spacing.s3,
          bottom: spacing.s3,
        ),
        child: AuraSheetHeader(
          title: widget.title,
          subtitle: widget.subtitle,
          badgeLabel: widget.badgeLabel,
          badgeTone: widget.badgeTone,
          closeSemanticLabel: widget.closeSemanticLabel,
          onClose: widget.busy ? null : _close,
          autofocusClose: opened,
        ),
      ),
    );

    // The header took the top inset. With no footer the body keeps the bottom one clear inside
    // its scroll; with a footer the footer owns it.
    final Widget body = AuraPart(
      id: 'body',
      child: MediaQuery.removePadding(
        context: context,
        removeTop: true,
        removeBottom: true,
        child: AuraScreen(
          gap: 0,
          padTop: widget.padTop ?? spacing.s5,
          padBottom: spacing.s8 + (footer == null ? safe.bottom : 0),
          children: widget.body,
        ),
      ),
    );

    final Widget page = AuraPart.around(
      id: 'page',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: drawn ? BoxDecoration(color: aura.colors.surfaces.paper) : const BoxDecoration(),
        child: child,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          header,
          Expanded(child: body),
          if (footer != null)
            AuraPart(
              id: 'footer',
              child: MediaQuery.removePadding(context: context, removeTop: true, child: footer),
            ),
        ],
      ),
    );

    // A host can have its own Navigator. Drawing a page in that host must
    // leave its route, back handling and accessibility focus with the host.
    if (inPlace) {
      return Semantics(container: true, explicitChildNodes: true, label: widget.title, child: page);
    }
    return AnnotatedRegion<SystemUiOverlayStyle>(
      // The status bar's icons follow the theme: light on dark, dark on light.
      value: aura.brightness == Brightness.dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
      child: AuraEscapeDismiss(
        onDismiss: _close,
        child: Focus(
            focusNode: _holder,
            // Opened busy, Close cannot take focus; the page holds it instead.
            autofocus: opened && widget.busy,
            child: PopScope<Object?>(
              canPop: _canPopNatively,
              onPopInvokedWithResult: (bool didPop, Object? _) {
                if (!didPop) _close();
              },
              child: Semantics(
                role: SemanticsRole.dialog,
                scopesRoute: true,
                namesRoute: true,
                explicitChildNodes: true,
                label: widget.title,
                child: page,
              ),
            ),
          ),
        ),
    );
  }
}

