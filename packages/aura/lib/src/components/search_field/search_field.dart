import 'package:flutter/foundation.dart' show kIsWeb;
import 'package:flutter/semantics.dart' show SemanticsBinding;
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../glass/glass.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The focus border's width, drawn over the fill (search-field.md, Sizes / Dimensions: Border).
const double _borderWidth = 1;

/// The search icon and the clear icon (search-field.md, Sizes / Dimensions).
const double _glyph = 20;

/// The icon slots' side and the field's minimum height (search-field.md, Sizes / Dimensions).
const double _slot = 48;

/// The glass pane's share of its tint at rest and while focused (search-field.md, Glass).
const double _paneFrostRest = 0.7;
const double _paneFrostFocused = 0.85;

/// A small filled search box that narrows a list right where it is (search-field.md).
///
/// It has no visible label and no submit step: [onChanged] fires as people type, and the clear
/// button appears while there is text. [semanticLabel] is the only accessible name.
class AuraSearchField extends StatefulWidget {
  const AuraSearchField({
    super.key,
    required this.controller,
    required this.semanticLabel,
    required this.placeholder,
    required this.clearSemanticLabel,
    this.onChanged,
    this.autofocus = false,
    this.floating = false,
  });

  /// The text state.
  final TextEditingController controller;

  /// The spoken name; never drawn.
  final String semanticLabel;

  /// The visible hint, one line.
  final String placeholder;

  /// The clear button's spoken name and tooltip.
  final String clearSemanticLabel;

  /// Text changed; called with `''` on clear.
  final ValueChanged<String>? onChanged;

  /// Takes focus on first build.
  final bool autofocus;

  /// The bottom-dock treatment: paper, pill, and a shadow (light) or a strong edge (dark).
  final bool floating;

  @override
  State<AuraSearchField> createState() => _AuraSearchFieldState();
}

class _AuraSearchFieldState extends State<AuraSearchField> {
  int _editingSession = 0;
  final FocusNode _focus = FocusNode(debugLabel: 'AuraSearchField');

  @override
  void initState() {
    super.initState();
    _focus.addListener(_rebuild);
    widget.controller.addListener(_rebuild);
  }

  @override
  void didUpdateWidget(AuraSearchField old) {
    super.didUpdateWidget(old);
    if (old.controller != widget.controller) {
      old.controller.removeListener(_rebuild);
      widget.controller.addListener(_rebuild);
    }
  }

  @override
  void dispose() {
    widget.controller.removeListener(_rebuild);
    _focus.dispose();
    super.dispose();
  }

  void _rebuild() {
    if (mounted) setState(() {});
  }

  void _clear() {
    widget.controller.clear();
    widget.onChanged?.call('');
    if (kIsWeb && SemanticsBinding.instance.semanticsEnabled) {
      // A browser can move focus to the clear button without moving the
      // Flutter focus node. Restore the editing connection after the button
      // has left the semantics tree, even if focus appeared to stay here.
      setState(() => _editingSession++);
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) _focus.requestFocus();
      });
    } else {
      _focus.requestFocus();
    }
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool dark = aura.brightness == Brightness.dark;
    final bool focused = _focus.hasFocus || (AuraShownState.maybeOf(context)?.focused ?? false);
    final bool empty = widget.controller.text.isEmpty;
    final bool floating = widget.floating;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final Duration duration = reduceMotion ? Duration.zero : aura.motion.durFast;

    final Color fill = !floating
        ? colors.surfaces.surface2
        : dark
        ? colors.surfaces.surface
        : colors.surfaces.paper;
    final BorderRadius corners = BorderRadius.circular(floating ? aura.radii.pill : aura.radii.md);
    final List<BoxShadow> shadow = floating && !dark ? aura.shadows.navResting : const <BoxShadow>[];
    // Glass only where the floating field has a page declared behind it (search-field.md, Glass).
    final bool glass = floating && AuraGlass.of(context) == AuraGlassForm.full;
    final Color restEdge = floating && dark && !glass
        ? colors.hairlines.lineStrong
        : colors.brand.primary.withValues(alpha: 0);
    final Color edge = focused ? colors.brand.primary : restEdge;

    final TextStyle text = aura.typography.body(color: colors.ink.primary);
    final TextStyle hint = aura.typography.body(color: colors.ink.secondary);

    final Widget field = Stack(
      alignment: AlignmentDirectional.centerStart,
      children: <Widget>[
        if (empty)
          // The placeholder is a hint through the field's semantics, not a second node.
          ExcludeSemantics(
            child: IgnorePointer(
              child: AuraPart(
                id: 'placeholder',
                child: Text(
                  widget.placeholder,
                  style: hint,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  softWrap: false,
                ),
              ),
            ),
          ),
        Semantics(
          key: ValueKey<int>(_editingSession),
          container: true,
          enabled: true,
          label: widget.semanticLabel,
          hint: empty && widget.placeholder != widget.semanticLabel ? widget.placeholder : null,
          child: AuraPart(
            id: 'text-field',
            child: EditableText(
              controller: widget.controller,
              focusNode: _focus,
              autofocus: widget.autofocus,
              style: text,
              cursorColor: colors.brand.primary,
              backgroundCursorColor: colors.ink.tertiary,
              selectionColor: colors.selection.container,
              maxLines: 1,
              textInputAction: TextInputAction.search,
              keyboardType: TextInputType.text,
              autocorrect: false,
              enableSuggestions: false,
              onChanged: widget.onChanged,
              onTapOutside: (PointerDownEvent _) => _focus.unfocus(),
            ),
          ),
        ),
      ],
    );

    final Widget content = GestureDetector(
      behavior: HitTestBehavior.opaque,
      onTap: _focus.requestFocus,
      child: ConstrainedBox(
        constraints: const BoxConstraints(minHeight: _slot),
        child: Row(
          children: <Widget>[
            AuraPart(
              id: 'search-icon',
              child: SizedBox.square(
                dimension: _slot,
                child: Center(
                  child: ExcludeSemantics(
                    child: TweenAnimationBuilder<Color?>(
                      tween: ColorTween(end: focused ? colors.brand.primary : colors.ink.tertiary),
                      duration: duration,
                      curve: aura.motion.standard,
                      builder: (BuildContext context, Color? c, Widget? _) =>
                          AuraIcon(name: AuraIconName.search, size: _glyph, color: c),
                    ),
                  ),
                ),
              ),
            ),
            Expanded(child: field),
            // Clearing an active search must keep the text input connection.
            if (!empty)
              TextFieldTapRegion(
                child: AuraPart(
                  id: 'clear-button',
                  // The gallery holds the field focused, not the clear button inside it.
                  child: AuraShownState(
                    child: SizedBox.square(
                      dimension: _slot,
                      child: AuraPressable(
                        onTap: _clear,
                        treatment: AuraPressTreatment.tint,
                        borderRadius: BorderRadius.circular(aura.radii.pill),
                        semanticLabel: widget.clearSemanticLabel,
                        child: SizedBox.square(
                          dimension: _slot,
                          child: Center(
                            child: ExcludeSemantics(
                              child: AuraIcon(
                                name: AuraIconName.close,
                                size: _glyph,
                                color: colors.ink.secondary,
                              ),
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ),
    );

    return Stack(
      children: <Widget>[
        AuraPart.around(
          id: 'surface',
          builder: (BuildContext context, bool drawn, Widget child) {
            if (glass && drawn) {
              return TweenAnimationBuilder<double>(
                tween: Tween<double>(end: focused ? _paneFrostFocused : _paneFrostRest),
                duration: duration,
                curve: aura.motion.standard,
                builder: (BuildContext context, double frost, Widget? child) => AuraGlassPane(
                  radius: aura.radii.pill,
                  tint: fill,
                  surface: colors.surfaces.paper,
                  frost: frost,
                  child: child,
                ),
                child: child,
              );
            }
            return AnimatedContainer(
              duration: duration,
              curve: aura.motion.standard,
              decoration: drawn
                  ? BoxDecoration(color: fill, borderRadius: corners, boxShadow: shadow)
                  : const BoxDecoration(),
              child: child,
            );
          },
          child: content,
        ),
        // The border lies over the fill and takes no space.
        Positioned.fill(
          child: IgnorePointer(
            child: AuraPart(
              id: 'focus-border',
              child: AnimatedContainer(
                duration: duration,
                curve: aura.motion.standard,
                decoration: BoxDecoration(
                  borderRadius: corners,
                  border: Border.all(color: edge, width: _borderWidth),
                ),
              ),
            ),
          ),
        ),
      ],
    );
  }
}
