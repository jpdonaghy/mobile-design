// The open menu's panel and its rows, shared by the route and the drawing in place
// (select-menu.md, Anatomy 2 to 4; States; Accessibility).
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/semantics.dart' show SemanticsRole;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';
import '../select_panel/select_panel.dart' show AuraSelectOption;

/// The panel's edge, painted inside it (select-menu.md, Sizes / Dimensions: Panel).
const double _edgeWidth = 1;

/// The panel's corner at most, whatever the radius scale: a list is never a stadium
/// (select-menu.md, Sizes / Dimensions: Panel, "pill 14 at most").
const double _mostCorner = 14;

/// The panel: `surfaces.surface` with a hairline inside, `radius.md` (at most 14), the action
/// menu's level 3 shadow, and its rows between 6 above and 6 below (select-menu.md, Anatomy 2).
///
/// It owns the keys: Up and Down move through the enabled values and stop at the ends, Home and
/// End go to the first and the last, Enter and Space pick, Esc and Tab close with nothing picked.
/// It is a list named [semanticLabel]; each row is one node.
class SelectMenuPanel<T extends Object> extends StatefulWidget {
  const SelectMenuPanel({
    super.key,
    required this.options,
    required this.value,
    required this.semanticLabel,
    required this.onPick,
    required this.onClose,
    required this.focusOnOpen,
  });

  final List<AuraSelectOption<T>> options;

  /// The chosen value: its row carries the check.
  final T? value;

  /// The list's spoken name.
  final String semanticLabel;

  /// A row was picked: its value, the chosen one included.
  final ValueChanged<T> onPick;

  /// Esc, Tab, or a screen reader's dismiss: nothing is picked.
  final VoidCallback onClose;

  /// Moves focus to the chosen value, or the first enabled one, once the rows are built, and
  /// again each time this turns true.
  final bool focusOnOpen;

  @override
  State<SelectMenuPanel<T>> createState() => _SelectMenuPanelState<T>();
}

class _SelectMenuPanelState<T extends Object> extends State<SelectMenuPanel<T>> {
  final List<FocusNode> _rows = <FocusNode>[];
  final ScrollController _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _syncRows();
    if (widget.focusOnOpen) _focusStartAfterFrame();
  }

  @override
  void didUpdateWidget(SelectMenuPanel<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    _syncRows();
    if (widget.focusOnOpen && !oldWidget.focusOnOpen) _focusStartAfterFrame();
  }

  @override
  void dispose() {
    for (final FocusNode node in _rows) {
      node.dispose();
    }
    _scroll.dispose();
    super.dispose();
  }

  void _syncRows() {
    final int n = widget.options.length;
    while (_rows.length < n) {
      _rows.add(FocusNode(debugLabel: 'select menu row'));
    }
    if (_rows.length > n) {
      final List<FocusNode> gone = _rows.sublist(n);
      _rows.removeRange(n, _rows.length);
      // Their rows leave the tree in this build; the nodes go after it.
      SchedulerBinding.instance.addPostFrameCallback((_) {
        for (final FocusNode node in gone) {
          node.dispose();
        }
      });
    }
  }

  bool _enabled(int i) => widget.options[i].enabled;

  /// The chosen value if it can be picked, else the first enabled value (select-menu.md,
  /// Accessibility: Keys).
  int? get _start {
    final int chosen = widget.options.indexWhere((AuraSelectOption<T> o) => o.value == widget.value);
    if (chosen >= 0 && _enabled(chosen)) return chosen;
    return _step(-1, 1);
  }

  /// The next enabled row from [from] going [by], or null at the end.
  int? _step(int from, int by) {
    for (int i = from + by; i >= 0 && i < widget.options.length; i += by) {
      if (_enabled(i)) return i;
    }
    return null;
  }

  int? get _focused {
    final int i = _rows.indexWhere((FocusNode n) => n.hasPrimaryFocus);
    return i < 0 ? null : i;
  }

  void _focusStartAfterFrame() {
    SchedulerBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      final int? start = _start;
      if (start != null) _focus(start, down: true);
    });
  }

  void _focus(int i, {required bool down}) {
    final FocusNode node = _rows[i]..requestFocus();
    // Only the panel's own rows scroll, and only when large text makes it pass the safe area.
    final RenderObject? row = node.context?.findRenderObject();
    if (row != null && _scroll.hasClients) {
      _scroll.position.ensureVisible(
        row,
        alignmentPolicy: down
            ? ScrollPositionAlignmentPolicy.keepVisibleAtEnd
            : ScrollPositionAlignmentPolicy.keepVisibleAtStart,
      );
    }
  }

  KeyEventResult _onKey(FocusNode _, KeyEvent event) {
    if (event is KeyUpEvent) return KeyEventResult.ignored;
    final LogicalKeyboardKey key = event.logicalKey;
    if (key == LogicalKeyboardKey.tab) {
      if (event is KeyDownEvent) widget.onClose();
      return KeyEventResult.handled;
    }
    final int last = widget.options.length;
    final int? at = _focused;
    final (int?, bool)? to = switch (key) {
      LogicalKeyboardKey.arrowDown => (_step(at ?? -1, 1), true),
      LogicalKeyboardKey.arrowUp => (_step(at ?? last, -1), false),
      LogicalKeyboardKey.home => (_step(-1, 1), false),
      LogicalKeyboardKey.end => (_step(last, -1), true),
      _ => null,
    };
    if (to == null) return KeyEventResult.ignored;
    // At an end the key is still the menu's: it stops there and the page does not scroll.
    final (int? row, bool down) = to;
    if (row != null) _focus(row, down: down);
    return KeyEventResult.handled;
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final bool highContrast = MediaQuery.maybeHighContrastOf(context) ?? false;
    // More contrast asks for the control's edge, as the action menu's panel does.
    final Color edge = highContrast ? colors.hairlines.lineControl : colors.hairlines.line;
    final BorderRadius corners = BorderRadius.circular(math.min(aura.radii.md, _mostCorner));
    final double inset = spacing.s1 + spacing.s1 / 2;
    final int? start = _start;

    // The list sits inside the scroll view, so each row's parent node is the list itself.
    final Widget list = Semantics(
      container: true,
      explicitChildNodes: true,
      role: SemanticsRole.list,
      label: widget.semanticLabel,
      onDismiss: widget.onClose,
      child: Padding(
        padding: EdgeInsets.symmetric(vertical: inset),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            for (int i = 0; i < widget.options.length; i++)
              SelectMenuRow(
                option: widget.options[i],
                chosen: widget.options[i].value == widget.value,
                focusNode: _rows[i],
                tabStop: i == start,
                onActivate: () => widget.onPick(widget.options[i].value),
              ),
          ],
        ),
      ),
    );

    // A fresh text style: nothing from where the menu is used reaches the rows. Only a panel
    // taller than its room scrolls; one that fits takes no drag, so a press shows at once.
    final Widget rows = DefaultTextStyle(
      style: aura.typography.label(color: colors.ink.primary),
      child: SingleChildScrollView(
        controller: _scroll,
        primary: false,
        physics: const ClampingScrollPhysics(),
        child: list,
      ),
    );

    return AuraEscapeDismiss(
      onDismiss: widget.onClose,
      child: Focus(
      canRequestFocus: false,
      skipTraversal: true,
      includeSemantics: false,
      onKeyEvent: _onKey,
      child: AuraPart.around(
        id: 'panel',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(
                  color: colors.surfaces.surface,
                  borderRadius: corners,
                  boxShadow: aura.shadows.level3,
                )
              : const BoxDecoration(),
          child: ClipRRect(
            borderRadius: corners,
            clipBehavior: drawn ? Clip.antiAlias : Clip.none,
            // The edge goes over the rows, so a row's wash never covers it.
            child: DecoratedBox(
              position: DecorationPosition.foreground,
              decoration: drawn
                  ? BoxDecoration(
                      border: Border.all(color: edge, width: _edgeWidth),
                      borderRadius: corners,
                    )
                  : const BoxDecoration(),
              child: child,
            ),
          ),
        ),
        child: rows,
      ),
      ),
    );
  }
}

/// One value: at least 48 tall and the panel's full width, `s4` at each side, its label at the
/// start and the check at the end of the chosen one (select-menu.md, Sizes / Dimensions: Row,
/// Label, Check; States).
class SelectMenuRow extends StatelessWidget {
  const SelectMenuRow({
    super.key,
    required this.option,
    required this.chosen,
    required this.focusNode,
    required this.tabStop,
    required this.onActivate,
  });

  final AuraSelectOption<Object> option;
  final bool chosen;
  final FocusNode focusNode;

  /// The menu's one Tab stop; every other row skips Tab.
  final bool tabStop;
  final VoidCallback onActivate;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final spacing = aura.spacing;
    final bool enabled = option.enabled;
    final Color ink = enabled ? colors.ink.primary : colors.ink.quaternary;
    final VoidCallback? action = enabled ? onActivate : null;
    // The fill stops `s3` short of the panel's sides; its corner is the panel's less the panel's
    // own padding, so it sits concentric with it (select-menu.md, States: Chosen value).
    final double fillInset = spacing.s3;
    final double fillRadius = math.max(
      0,
      math.min(aura.radii.md, _mostCorner) - (spacing.s1 + spacing.s1 / 2),
    );

    final BorderRadius boxCorners = BorderRadius.circular(fillRadius);
    final EdgeInsetsDirectional box = EdgeInsetsDirectional.symmetric(horizontal: fillInset);

    // The label and the check centre on the row; with large text the row grows with its label,
    // `s2` clear above and below it.
    final Widget content = ConstrainedBox(
      constraints: BoxConstraints(minHeight: aura.affordance.standardTapTarget),
      child: Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: spacing.s4 - fillInset, vertical: spacing.s2),
        child: Row(
          children: <Widget>[
            Expanded(
              child: AuraPart(
                id: 'label',
                child: Text(
                  option.label,
                  style: aura.typography.label(color: ink),
                  maxLines: 1,
                  softWrap: false,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ),
            if (chosen) ...<Widget>[
              SizedBox(width: spacing.s2),
              AuraPart(
                id: 'check',
                child: AuraIcon(name: AuraIconName.check, size: spacing.s5, color: ink),
              ),
            ],
          ],
        ),
      ),
    );

    // One node per row: its words, whether it is the chosen value, whether it can be picked.
    return Semantics(
      container: true,
      excludeSemantics: true,
      role: SemanticsRole.listItem,
      label: option.semanticLabel ?? option.label,
      selected: chosen,
      enabled: enabled,
      focusable: enabled,
      onTap: action,
      child: AuraFocusable(
        focusNode: focusNode,
        enabled: enabled,
        skipTraversal: !tabStop,
        onActivate: action,
        builder: (BuildContext context, bool focusVisible) => AuraPart.around(
          id: 'row',
          // The row's box, the one the chosen fill has: the fill, the press wash and the focus
          // ring stand on it.
          child: AuraRowFocus(
            visible: focusVisible,
            box: box,
            borderRadius: boxCorners,
            // The tap area is the full row; the wash is only on the box.
            child: AuraPressable(
              focusable: false,
              onTap: action,
              disabled: !enabled,
              treatment: AuraPressTreatment.tint,
              contentColor: ink,
              borderRadius: boxCorners,
              washInset: box,
              // The row is the panel's full width and at least 48 tall.
              enforceMinTapTarget: false,
              child: Padding(
                padding: box,
                child: chosen
                    ? AuraPart.around(
                        id: 'fill',
                        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                          decoration: drawn
                              ? BoxDecoration(color: colors.surfaces.surface2, borderRadius: boxCorners)
                              : const BoxDecoration(),
                          child: child,
                        ),
                        child: content,
                      )
                    : content,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
