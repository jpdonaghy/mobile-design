// The two ways a select panel opens (select-panel.md, Variants: Adapters): its own sheet, which
// completes with the pick, and a layer of a sheet stack, which hands the pick to `onCommit`.
// Both commit at once or through Apply, by `AuraSelectCommitMode`.
import 'package:flutter/widgets.dart';

import '../banner/banner.dart';
import '../pressable/pressable.dart';
import '../sheet/sheet.dart';
import '../sheet_actions/sheet_actions.dart';
import '../sheet_header/sheet_header.dart';
import '../toast/toast.dart';
import 'select_arrows.dart';
import 'select_panel.dart';
import 'select_panel_logic.dart';

bool _has(String? s) => s != null && s.trim().isNotEmpty;

bool _copyComplete(AuraSelectCommitMode mode, String? applyLabel, String? requiredSelectionMessage) =>
    mode == AuraSelectCommitMode.immediate || (_has(applyLabel) && _has(requiredSelectionMessage));

const String _copyMissing = 'Explicit mode needs a non-blank applyLabel and requiredSelectionMessage.';

/// Opens a sheet that lists [options] under a header with [title], [subtitle] and Close, at the
/// full detent, and completes with the pick, or null when it closes with no change
/// (select-panel.md, Variants: Adapters).
///
/// [AuraSelectCommitMode.immediate]: a tap on another option completes with it; a tap on the
/// chosen one closes with null. [AuraSelectCommitMode.explicit]: taps change a draft and the
/// footer's [applyLabel] button completes with it; with nothing chosen it shows
/// [requiredSelectionMessage] above the button and in a toast. [initialValue] starts the draft
/// only when it names an enabled option. [useRootNavigator] null takes the overlay scope above.
Future<T?> showAuraSelect<T extends Object>(
  BuildContext context, {
  required String title,
  required String barrierLabel,
  required String closeSemanticLabel,
  required List<AuraSelectOption<T>> options,
  required AuraSelectCommitMode commitMode,
  T? initialValue,
  String? subtitle,
  String? applyLabel,
  String? requiredSelectionMessage,
  AuraSelectSearchCopy? search,
  bool? useRootNavigator,
}) {
  assert(_copyComplete(commitMode, applyLabel, requiredSelectionMessage), _copyMissing);
  return showAuraSheet<T>(
    context,
    barrierLabel: barrierLabel,
    useRootNavigator: useRootNavigator,
    builder: (BuildContext context) => _SelectSheet<T>(
      title: title,
      subtitle: subtitle,
      closeSemanticLabel: closeSemanticLabel,
      options: options,
      commitMode: commitMode,
      initialValue: initialValue,
      applyLabel: applyLabel,
      requiredSelectionMessage: requiredSelectionMessage,
      search: search,
    ),
  );
}

/// A layer builder for a sheet stack that lists [options] the way [showAuraSelect] does, and
/// hands the pick to [onCommit] as it closes the layer (select-panel.md, Variants: Adapters). A
/// tap on the chosen option in immediate mode closes the layer without calling [onCommit].
AuraSheetLayerBuilder auraSelectLayer<T extends Object>({
  required String title,
  required String closeSemanticLabel,
  required List<AuraSelectOption<T>> options,
  required AuraSelectCommitMode commitMode,
  required ValueChanged<T> onCommit,
  T? initialValue,
  String? subtitle,
  String? applyLabel,
  String? requiredSelectionMessage,
  AuraSelectSearchCopy? search,
}) {
  assert(_copyComplete(commitMode, applyLabel, requiredSelectionMessage), _copyMissing);
  return (VoidCallback closeLayer) {
    final SelectDraft<T> draft = SelectDraft<T>(selectInitialDraft<T>(options, initialValue));
    void commit(T value) {
      // Once: a second tap while the layer leaves commits nothing.
      if (draft.settled) return;
      draft.settled = true;
      onCommit(value);
      closeLayer();
    }

    return AuraSheetLayer(
      initialDetent: AuraSheetDetent.full,
      head: _Unheld(
        child: AuraSheetHeader(
          title: title,
          subtitle: subtitle,
          closeSemanticLabel: closeSemanticLabel,
          onClose: closeLayer,
        ),
      ),
      body: <Widget>[
        _SelectBody<T>(
          draft: draft,
          options: options,
          commitMode: commitMode,
          search: search,
          semanticLabel: title,
          onCommit: commit,
          onClose: closeLayer,
        ),
      ],
      footer: commitMode == AuraSelectCommitMode.explicit
          ? _SelectFooter<T>(
              draft: draft,
              options: options,
              applyLabel: applyLabel!,
              requiredSelectionMessage: requiredSelectionMessage!,
              onCommit: commit,
            )
          : null,
      onDispose: draft.dispose,
    );
  };
}

/// The pick so far, the inline message, and the toast that repeats it. Changing the pick clears
/// both.
class SelectDraft<T extends Object> extends ChangeNotifier {
  SelectDraft(this.value);

  T? value;

  /// The inline validation message, or null.
  String? message;

  /// Committed or closing: nothing more commits.
  bool settled = false;

  AuraToastHandle? _toast;

  void choose(T next) {
    value = next;
    message = null;
    _dismissToast();
    notifyListeners();
  }

  /// Apply with nothing chosen: the message above the button and in a toast.
  void require(BuildContext context, String text) {
    message = text;
    notifyListeners();
    if (_toast?.isActive ?? false) return;
    _toast = showAuraToast(context, message: text, tone: AuraBannerTone.danger);
  }

  void _dismissToast() {
    final AuraToastHandle? toast = _toast;
    _toast = null;
    if (toast != null && toast.isActive) toast.dismiss();
  }

  @override
  void dispose() {
    _dismissToast();
    super.dispose();
  }
}

/// The sheet [showAuraSelect] opens.
class _SelectSheet<T extends Object> extends StatefulWidget {
  const _SelectSheet({
    required this.title,
    required this.subtitle,
    required this.closeSemanticLabel,
    required this.options,
    required this.commitMode,
    required this.initialValue,
    required this.applyLabel,
    required this.requiredSelectionMessage,
    required this.search,
  });

  final String title;
  final String? subtitle;
  final String closeSemanticLabel;
  final List<AuraSelectOption<T>> options;
  final AuraSelectCommitMode commitMode;
  final T? initialValue;
  final String? applyLabel;
  final String? requiredSelectionMessage;
  final AuraSelectSearchCopy? search;

  @override
  State<_SelectSheet<T>> createState() => _SelectSheetState<T>();
}

class _SelectSheetState<T extends Object> extends State<_SelectSheet<T>> {
  late final SelectDraft<T> _draft = SelectDraft<T>(selectInitialDraft<T>(widget.options, widget.initialValue));

  @override
  void dispose() {
    _draft.dispose();
    super.dispose();
  }

  /// Pops with [value] while the sheet is still the top route, so a second tap as it leaves
  /// never pops the page beneath.
  void _pop([T? value]) {
    final ModalRoute<Object?>? route = ModalRoute.of(context);
    if (route == null || !route.isCurrent) return;
    Navigator.of(context).pop(value);
  }

  void _commit(T value) {
    if (_draft.settled) return;
    _draft.settled = true;
    _pop(value);
  }

  @override
  Widget build(BuildContext context) => AuraSheet(
    initialDetent: AuraSheetDetent.full,
    head: _Unheld(
      child: AuraSheetHeader(
        title: widget.title,
        subtitle: widget.subtitle,
        closeSemanticLabel: widget.closeSemanticLabel,
        onClose: _pop,
      ),
    ),
    body: <Widget>[
      _SelectBody<T>(
        draft: _draft,
        options: widget.options,
        commitMode: widget.commitMode,
        search: widget.search,
        semanticLabel: widget.title,
        onCommit: _commit,
        onClose: _pop,
      ),
    ],
    footer: widget.commitMode == AuraSelectCommitMode.explicit
        ? _SelectFooter<T>(
            draft: _draft,
            options: widget.options,
            applyLabel: widget.applyLabel!,
            requiredSelectionMessage: widget.requiredSelectionMessage!,
            onCommit: _commit,
          )
        : null,
  );
}

/// The panel, on the draft. Immediate: a tap on another option commits it, a tap on the chosen
/// one closes, and the arrows move focus without picking (picking would close).
class _SelectBody<T extends Object> extends StatelessWidget {
  const _SelectBody({
    required this.draft,
    required this.options,
    required this.commitMode,
    required this.search,
    required this.semanticLabel,
    required this.onCommit,
    required this.onClose,
  });

  final SelectDraft<T> draft;
  final List<AuraSelectOption<T>> options;
  final AuraSelectCommitMode commitMode;
  final AuraSelectSearchCopy? search;
  final String semanticLabel;
  final ValueChanged<T> onCommit;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final bool immediate = commitMode == AuraSelectCommitMode.immediate;
    final Widget panel = ListenableBuilder(
      listenable: draft,
      builder: (BuildContext context, Widget? _) => AuraSelectPanel<T>(
        options: options,
        value: draft.value,
        search: search,
        semanticLabel: semanticLabel,
        onChanged: (T value) {
          draft.choose(value);
          if (immediate) onCommit(value);
        },
        onReselect: immediate ? onClose : null,
      ),
    );
    return immediate ? SelectArrowsMoveFocusOnly(child: panel) : panel;
  }
}

/// The explicit footer: the shared footer with Apply as its primary, and the validation message
/// as its negative status, whose line keeps its room while empty (select-panel.md, Variants:
/// explicit; Sizes / Dimensions: Inline validation message).
class _SelectFooter<T extends Object> extends StatelessWidget {
  const _SelectFooter({
    required this.draft,
    required this.options,
    required this.applyLabel,
    required this.requiredSelectionMessage,
    required this.onCommit,
  });

  final SelectDraft<T> draft;
  final List<AuraSelectOption<T>> options;
  final String applyLabel;
  final String requiredSelectionMessage;
  final ValueChanged<T> onCommit;

  void _apply(BuildContext context) {
    final T? value = selectInitialDraft<T>(options, draft.value);
    if (value != null) {
      onCommit(value);
    } else {
      draft.require(context, requiredSelectionMessage);
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: draft,
    builder: (BuildContext context, Widget? _) => _Unheld(
      child: AuraSheetActions(
        status: draft.message,
        statusTone: AuraSheetStatusTone.negative,
        reserveStatus: true,
        primary: AuraSheetAction(label: applyLabel, onPressed: () => _apply(context)),
      ),
    ),
  );
}

/// Keeps a state the gallery holds off the header and the footer: it shows on the panel's rows.
class _Unheld extends StatelessWidget {
  const _Unheld({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) =>
      AuraShownState.maybeOf(context) == null ? child : AuraShownState(child: child);
}
