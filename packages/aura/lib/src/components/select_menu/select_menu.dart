import 'dart:ui' show lerpDouble;

import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../field/field.dart';
import '../overlay_scope/overlay_scope.dart';
import '../part/part.dart';
import '../select_panel/select_panel.dart' show AuraSelectOption;
import 'select_menu_layout.dart';
import 'select_menu_panel.dart';
import 'select_menu_route.dart';

/// The fewest and the most values a menu lists (select-menu.md, Layout & behaviour).
const int _fewest = 2;
const int _most = 8;

bool _valid<T extends Object>(List<AuraSelectOption<T>> options, T? value) {
  assert(
    options.length >= _fewest && options.length <= _most,
    'A select menu lists $_fewest to $_most values, not ${options.length}. '
    'Past $_most, or to search them, use a select panel in a sheet.',
  );
  assert(
    options.map((AuraSelectOption<T> o) => o.value).toSet().length == options.length,
    'Option values must be unique.',
  );
  assert(
    value == null || options.any((AuraSelectOption<T> o) => o.value == value),
    'The value must name an option.',
  );
  return true;
}

/// Opens a small list of [options] under the select field whose [context] is given, as wide as
/// its Field's enclosure, and completes with the value picked, or null when nothing changed
/// (select-menu.md).
///
/// Call it from the select field's `onPressed`, with a context inside its `AuraField`, and set
/// the field's `expanded` while the future is pending. The menu hangs 6 under the enclosure and
/// follows it if the sheet moves; when the room under it is short it opens above the Field, 6
/// over its label row, so the label stays in view. A tap on a
/// value completes with it; a tap on [value], the one already chosen, completes with null, as do
/// a tap outside (which goes no further), Esc, Back and Tab. Focus starts on [value], or on the
/// first enabled value, and goes back to the field when the menu closes. [semanticLabel] names
/// the list: the field's label.
///
/// For a field inside a sheet, with two to eight values. A field on a page, or a longer list,
/// opens a select panel in a sheet (`showAuraSelect`).
Future<T?> showAuraSelectMenu<T extends Object>({
  required BuildContext context,
  required List<AuraSelectOption<T>> options,
  T? value,
  required String semanticLabel,
}) {
  assert(_valid(options, value));
  final LayerLink? link = context.getInheritedWidgetOfExactType<AuraFieldScope>()?.enclosureLink;
  assert(
    link != null,
    'showAuraSelectMenu hangs the menu from the Field round the select field. Call it with a '
    'context inside an AuraField that draws its box (not containerless): the select field\'s '
    'own, or a Builder\'s round it.',
  );
  if (link == null) return Future<T?>.value();

  // The enclosure's box, so the menu can measure the room round it; the Field's whole box, whose
  // top a menu over the field hangs from, so its label stays in view; and the field, to take
  // focus back when the menu closes.
  RenderLeaderLayer? leader;
  RenderBox? whole;
  context.visitAncestorElements((Element element) {
    if (leader == null) {
      final RenderObject? box = element is RenderObjectElement ? element.renderObject : null;
      if (box is RenderLeaderLayer && box.link == link) leader = box;
      return true;
    }
    if (element.widget is AuraField) {
      final RenderObject? box = element.findRenderObject();
      if (box is RenderBox) whole = box;
      return false;
    }
    return true;
  });
  final FocusNode? field = _fieldFocus(context);

  final NavigatorState navigator = Navigator.of(
    context,
    rootNavigator: AuraOverlayScope.rootNavigator(context),
  );
  // The room round the enclosure, measured now, outside any layout, so the first frame already
  // hangs the panel on the right side; the open menu measures it again after every frame.
  final BuildContext? overlay = navigator.overlay?.context;
  final RenderObject? stage = overlay?.findRenderObject();
  final MediaQueryData? screen = overlay?.getInheritedWidgetOfExactType<MediaQuery>()?.data;
  final SelectMenuRoom? room = measureSelectMenuRoom(
    leader: leader,
    field: whole,
    stage: stage is RenderBox ? stage : null,
    safe: screen == null ? EdgeInsets.zero : selectMenuSafe(screen),
  );
  return navigator
      .push<T>(
        SelectMenuRoute<T>(
          options: options,
          value: value,
          semanticLabel: semanticLabel,
          link: link,
          leader: leader,
          field: whole,
          room: room,
          theme: AuraTheme.of(context),
          reduceMotion: MediaQuery.maybeDisableAnimationsOf(context) ?? false,
        ),
      )
      .then((T? picked) {
        final BuildContext? at = field?.context;
        if (at != null && at.mounted && field!.canRequestFocus) field.requestFocus();
        return picked;
      });
}

/// The focusable control nearest [context]: the select field, inside its Field.
FocusNode? _fieldFocus(BuildContext context) {
  final FocusNode? near = Focus.maybeOf(context, createDependency: false);
  if (near == null) return null;
  if (near.canRequestFocus && !near.skipTraversal) return near;
  for (final FocusNode node in near.descendants) {
    if (node.canRequestFocus && !node.skipTraversal) return node;
  }
  return null;
}

/// A select field's menu drawn open in place, under its field, in one box that holds both: for
/// a gallery, a preview or a test, which must show the menu without a tap. Apps call
/// [showAuraSelectMenu].
///
/// [field] is the `AuraField` round the select field. The panel hangs 6 under its enclosure, as
/// wide as it, or with [above] 6 over the Field's top, its label row. The box keeps its size whether [open] or not; opening
/// and closing play the menu's motion, and an opening after the first moves focus into it as the
/// real menu does. A tap on a value calls [onClosed] with it, or with null for the value already
/// chosen; a tap on the catcher, which lies over the whole box, Esc and Tab call it with null.
/// The caller closes it.
class AuraSelectMenuInPlace<T extends Object> extends StatefulWidget {
  AuraSelectMenuInPlace({
    super.key,
    required this.field,
    required this.options,
    required this.semanticLabel,
    this.value,
    this.open = true,
    this.above = false,
    this.onClosed,
  }) : assert(_valid(options, value));

  /// The `AuraField` holding the select field.
  final Widget field;

  final List<AuraSelectOption<T>> options;

  /// The list's spoken name: the field's label.
  final String semanticLabel;

  /// The chosen value.
  final T? value;

  /// Whether the menu shows.
  final bool open;

  /// Draws the panel over the Field, as the menu opens when the room under it is short.
  final bool above;

  /// What the menu would complete with: the value picked, or null when nothing changed.
  final ValueChanged<T?>? onClosed;

  @override
  State<AuraSelectMenuInPlace<T>> createState() => _AuraSelectMenuInPlaceState<T>();
}

class _AuraSelectMenuInPlaceState<T extends Object> extends State<AuraSelectMenuInPlace<T>>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motion = AnimationController(vsync: this, value: widget.open ? 1 : 0);
  // In on `easeOut`, and out the same way: it starts leaving at once and settles.
  late final CurvedAnimation _shown = CurvedAnimation(
    parent: _motion,
    curve: context.aura.motion.easeOut,
    reverseCurve: context.aura.motion.easeOut.flipped,
  );
  final FocusNode _fieldArea = FocusNode(
    debugLabel: 'select menu field',
    canRequestFocus: false,
    skipTraversal: true,
  );
  final FocusNode _panelArea = FocusNode(
    debugLabel: 'select menu panel',
    canRequestFocus: false,
    skipTraversal: true,
  );

  /// Set by an opening after the first: focus moves into the rows.
  bool _focusRows = false;

  bool get _reduceMotion => MediaQuery.maybeDisableAnimationsOf(context) ?? false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final AuraMotion motion = context.aura.motion;
    _motion
      ..duration = motion.durFast
      ..reverseDuration = motion.durFast;
    _shown
      ..curve = motion.easeOut
      ..reverseCurve = motion.easeOut.flipped;
  }

  @override
  void didUpdateWidget(AuraSelectMenuInPlace<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.open == oldWidget.open) return;
    if (widget.open) {
      _focusRows = true;
    } else {
      _focusRows = false;
      if (_panelArea.hasFocus) _focusField();
    }
    if (_reduceMotion) {
      _motion.value = widget.open ? 1 : 0;
    } else if (widget.open) {
      _motion.forward();
    } else {
      _motion.reverse();
    }
  }

  @override
  void dispose() {
    _shown.dispose();
    _motion.dispose();
    _fieldArea.dispose();
    _panelArea.dispose();
    super.dispose();
  }

  void _focusField() {
    for (final FocusNode node in _fieldArea.descendants) {
      if (node.canRequestFocus && !node.skipTraversal) {
        node.requestFocus();
        return;
      }
    }
  }

  void _pick(T picked) => widget.onClosed?.call(picked == widget.value ? null : picked);

  void _dismiss() => widget.onClosed?.call(null);

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final bool off = !widget.open;
    final List<Widget> children = <Widget>[
      // The field keeps its own parts to itself: the menu's are named here.
      AuraPart(
        id: 'field',
        child: Focus(focusNode: _fieldArea, includeSemantics: false, child: widget.field),
      ),
      IgnorePointer(
        ignoring: off,
        child: AuraPart(
          id: 'catcher',
          child: ExcludeSemantics(
            child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: _dismiss),
          ),
        ),
      ),
      // Closed or leaving: nothing in it can be reached.
      IgnorePointer(
        ignoring: off,
        child: ExcludeFocus(
          excluding: off,
          child: ExcludeSemantics(
            excluding: off,
            child: FadeTransition(
              opacity: _shown,
              child: Focus(
                focusNode: _panelArea,
                includeSemantics: false,
                child: SelectMenuPanel<T>(
                  options: widget.options,
                  value: widget.value,
                  semanticLabel: widget.semanticLabel,
                  onPick: _pick,
                  onClose: _dismiss,
                  focusOnOpen: _focusRows,
                ),
              ),
            ),
          ),
        ),
      ),
    ];
    return AnimatedBuilder(
      animation: _shown,
      builder: (BuildContext context, Widget? _) => SelectMenuInPlaceLayout(
        gap: aura.spacing.s1 + aura.spacing.s1 / 2,
        above: widget.above,
        scale: lerpDouble(selectMenuEnterScale, 1, _shown.value)!,
        children: children,
      ),
    );
  }
}
