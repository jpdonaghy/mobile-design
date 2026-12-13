import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The glyph beside the label (chip.md, Anatomy 2 and 4).
const double _glyph = 14;

/// The clear space each side of the cross inside its [_glyph] box: the `close` glyph is drawn on
/// the middle 14 of a 24 grid (chip.md, Sizes / Dimensions).
const double _crossClear = 3;

/// The pill's edge, where it has one (chip.md, Variants).
const double _borderWidth = 1;

/// The clear space each side of the tick inside its [_glyph] box: the `check` glyph is drawn on
/// the middle 10 of a 14 box, so the tick itself stands `s3` from the pill's edge (chip.md,
/// Sizes / Dimensions, Check).
const double _checkClear = 2;

/// The check's size when it first appears, as a share of its full size (chip.md, Motion).
const double _checkFrom = 0.6;

/// The longest a label is drawn at the default text size; it scales with the text size setting
/// (chip.md, Sizes / Dimensions, Label, longest).
const double _labelMax = 200;

/// The two looks of a chip that is not selected (chip.md, Variants).
enum AuraChipVariant {
  /// The neutral pill for filters, choices and actions.
  defaultStyle,

  /// The soft neutral pill, with no edge, for suggested questions.
  prompt,
}

/// The two sizes (chip.md, Sizes / Dimensions).
enum AuraChipSize {
  /// A 32 tall pill in a 44 tall tap area.
  compact,

  /// A 48 tall pill that is its own tap area.
  comfortable,
}

/// A small tappable pill for filters, follow-up prompts and picks people can remove (chip.md).
///
/// Controlled: it holds no state, so the caller sets [active] and handles [onTap]. Without
/// [onTap] it is a plain label with no press, no hover and no button semantics. With [onDismiss]
/// it is a pick people can take away: drawn selected, with a cross at its end, and one button
/// all over.
class AuraChip extends StatelessWidget {
  const AuraChip({
    super.key,
    required this.label,
    this.variant = AuraChipVariant.defaultStyle,
    this.size = AuraChipSize.compact,
    this.active,
    this.icon,
    this.trailingIcon,
    this.onTap,
    this.onDismiss,
    this.dismissSemanticLabel,
  }) : assert(
         onDismiss == null || (dismissSemanticLabel != null && dismissSemanticLabel != ''),
         'A dismissable chip needs a dismissSemanticLabel (chip.md, API).',
       ),
       assert(
         onDismiss == null || trailingIcon == null,
         'The remove glyph takes the trailing icon\'s place (chip.md, Anatomy 7).',
       ),
       assert(
         onDismiss == null || onTap == null,
         'A chip people can remove has that one action (chip.md, Layout & behaviour).',
       ),
       value = null,
       _dropdown = false;

  /// A filter that takes one value from a list its tap opens (chip.md, Variants). It shows
  /// [label] and an arrow; once there is a [value] it shows that in the label's place, in the
  /// selection pair. It is not a choice: no check, and no room kept for one. The caller shows the
  /// list and passes the chosen value back.
  const AuraChip.dropdown({
    super.key,
    required this.label,
    this.value,
    required VoidCallback this.onTap,
    this.icon,
    this.variant = AuraChipVariant.defaultStyle,
    this.size = AuraChipSize.compact,
  }) : active = null,
       trailingIcon = null,
       onDismiss = null,
       dismissSemanticLabel = null,
       _dropdown = true;

  /// The chosen value of a dropdown chip, shown in the label's place; null shows the label.
  final String? value;

  final bool _dropdown;

  /// The chip's text, drawn as written.
  final String label;

  /// Ignored while [active], and by a chip people can remove.
  final AuraChipVariant variant;

  final AuraChipSize size;

  /// Null: not a choice. `false`: a choice that is off, with room kept for the check. `true`: on.
  /// Mirrored in the semantics of a choice.
  final bool? active;

  /// The glyph at the label's logical start.
  final AuraIconName? icon;

  /// The glyph at the label's logical end.
  final AuraIconName? trailingIcon;

  /// Null makes the chip display-only. Not with [onDismiss].
  final VoidCallback? onTap;

  /// Makes the chip one people can remove: the selection pair whatever [active] and [variant]
  /// say, a cross at its end, and this call on a tap anywhere on it (chip.md, Layout &
  /// behaviour). The chip does not remove itself: the caller drops it.
  final VoidCallback? onDismiss;

  /// The spoken name of a chip people can remove, in the caller's language: the label, then
  /// what the tap does ("Monday, remove").
  final String? dismissSemanticLabel;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final colors = aura.colors;
    final bool comfortable = size == AuraChipSize.comfortable;
    final double minSide = comfortable ? aura.affordance.standardTapTarget : aura.affordance.minimumTapTarget;

    final spacing = aura.spacing;
    final VoidCallback? dismiss = onDismiss;
    final bool choice = active != null && dismiss == null;
    // A pick people can take away is a choice already made: it takes the selection pair too
    // (chip.md, Variants).
    final bool selectionPair = active == true || dismiss != null || (_dropdown && value != null);
    final bool prompt = variant == AuraChipVariant.prompt;

    // The resting look, and the selection pair it turns into.
    final Color restFill = prompt ? colors.neutral.soft : colors.surfaces.surface2;
    final Color restInk = prompt ? colors.ink.primary : colors.ink.secondary;
    final Color? restBorder = prompt ? null : colors.hairlines.line;
    final Color onFill = colors.selection.indicator;
    final Color onInk = colors.selection.onIndicator;

    // The check and its gap take room; an off choice keeps half of it each side so the pill is
    // as wide off as on and the label stays centred (chip.md, Sizes / Dimensions).
    final double checkStart = spacing.s3 - _checkClear;
    final double checkGap = spacing.s1 / 2;
    final double extra = checkStart + _glyph + checkGap - spacing.s3;
    final double shift = extra / 2;
    final bool leadingSwap = choice && icon != null;
    final double sidePad = choice && icon == null ? spacing.s3 + shift : spacing.s3;

    final bool still = MediaQuery.disableAnimationsOf(context);
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final double labelMax = MediaQuery.textScalerOf(context).scale(_labelMax);

    // The remove glyph's box stands `removeGap` after the label. At the end the cross itself
    // stands `s3` from the pill's edge, as the label does at the start, so the two sit centred
    // in the pill (chip.md, Sizes / Dimensions).
    final double removeGap = spacing.s1 * 1.5;
    final double removeEnd = spacing.s3 - _crossClear;
    // A dropdown's arrow box stands `s2` from the pill's end (chip.md, Sizes / Dimensions).
    final double arrowEnd = spacing.s2;
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    final AuraAffordance motion = aura.affordance;

    Widget buildChip(BuildContext context, double t, Widget? _) {
      final Color fill = Color.lerp(restFill, onFill, t)!;
      final Color ink = Color.lerp(restInk, onInk, t)!;
      // The edge fades out rather than vanishing, so nothing jumps; it never changes layout.
      final Color? border = restBorder == null || dismiss != null
          ? null
          : Color.lerp(restBorder, restBorder.withValues(alpha: 0), t);
      // On the selection pair `ink.primary` is the fill's own colour, so the press wash takes the
      // content colour there (chip.md, States, Pressed).
      final Color? wash = t > 0.5 ? onInk : null;

      Widget check() => AuraPart(
        id: 'check',
        child: AuraIcon(name: AuraIconName.check, size: _glyph, color: ink),
      );
      // An off choice draws no check at all, so nothing invisible is measured as a part.
      Widget checkIn(Widget c) => t == 0
          ? const SizedBox.shrink()
          : Opacity(opacity: t, child: Transform.scale(scale: _checkFrom + (1 - _checkFrom) * t, child: c));

      final Widget content = Padding(
        // With a remove glyph the end padding is to its box, in place of `s3`.
        padding: EdgeInsetsDirectional.only(
          start: sidePad,
          end: _dropdown ? arrowEnd : (dismiss == null ? sidePad : removeEnd),
          top: spacing.s1,
          bottom: spacing.s1,
        ),
        child: Transform.translate(
          // Label (and a trailing icon with it) travels toward the end as the check arrives.
          offset: Offset(choice && icon == null ? shift * t * (rtl ? -1 : 1) : 0, 0),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: <Widget>[
              if (icon != null) ...<Widget>[
                leadingSwap
                    ? Stack(
                        alignment: Alignment.center,
                        children: <Widget>[
                          // Gone once the check has its place, so nothing unseen is a part.
                          if (t < 1)
                            Opacity(
                              opacity: 1 - t,
                              child: AuraPart(
                                id: 'leading-icon',
                                child: AuraIcon(name: icon!, size: _glyph, color: ink),
                              ),
                            ),
                          checkIn(check()),
                        ],
                      )
                    : AuraPart(
                        id: 'leading-icon',
                        child: AuraIcon(name: icon!, size: _glyph, color: ink),
                      ),
                SizedBox(width: spacing.s2),
              ],
              Flexible(
                child: ConstrainedBox(
                  constraints: BoxConstraints(maxWidth: labelMax),
                  child: AuraPart(
                    id: 'label',
                    child: DefaultTextStyle(
                      style: aura.typography.chip(color: ink),
                      child: Text(value ?? label, maxLines: 1, softWrap: false, overflow: TextOverflow.ellipsis),
                    ),
                  ),
                ),
              ),
              if (dismiss != null) ...<Widget>[
                SizedBox(width: removeGap),
                AuraPart(
                  id: 'remove-icon',
                  child: AuraIcon(name: AuraIconName.close, size: _glyph, color: ink),
                ),
              ],
              if (_dropdown) ...<Widget>[
                SizedBox(width: spacing.s1),
                AuraPart(
                  id: 'arrow',
                  child: AuraIcon(name: AuraIconName.chevronDown, size: _glyph, color: ink),
                ),
              ],
              if (trailingIcon != null) ...<Widget>[
                SizedBox(width: spacing.s1),
                AuraPart(
                  id: 'trailing-icon',
                  child: AuraIcon(name: trailingIcon!, size: _glyph, color: ink),
                ),
              ],
            ],
          ),
        ),
      );

      final Widget pill = AuraPart.around(
        id: 'pill-container',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: drawn
              ? BoxDecoration(
                  color: fill,
                  // Painted inside the box, so the edge never changes the pill's size.
                  border: border == null ? null : Border.all(color: border, width: _borderWidth),
                  borderRadius: corners,
                )
              : const BoxDecoration(),
          child: child,
        ),
        child: ConstrainedBox(
          constraints: BoxConstraints(minWidth: minSide, minHeight: minSide),
          child: Center(
            widthFactor: 1,
            heightFactor: 1,
            child: choice && icon == null
                ? Stack(
                    children: <Widget>[
                      content,
                      PositionedDirectional(
                        start: checkStart,
                        top: 0,
                        bottom: 0,
                        width: _glyph,
                        child: Center(child: checkIn(check())),
                      ),
                    ],
                  )
                : content,
          ),
        ),
      );

      // Never stretches on its own, and sits at the logical start of a wider parent.
      Widget atStart(Widget child) =>
          Align(alignment: AlignmentDirectional.centerStart, widthFactor: 1, heightFactor: 1, child: child);

      final VoidCallback? tap = onTap;
      if (dismiss != null) {
        // One button: a tap anywhere on the chip removes it, and so do the keys from its focus.
        // Nothing else could remove it from a keyboard, so it is in the focus order.
        return atStart(
          AuraPart.around(
            id: 'touch-target-padding',
            child: _dismissKeys(
              dismiss,
              AuraPressable(
                onTap: dismiss,
                treatment: AuraPressTreatment.tint,
                borderRadius: corners,
                contentColor: ink,
                washColor: wash,
                tapTarget: comfortable ? AuraTapTarget.standard : AuraTapTarget.minimum,
                semanticLabel: dismissSemanticLabel,
                child: Semantics(
                  selected: active,
                  child: ExcludeSemantics(child: pill),
                ),
              ),
            ),
          ),
        );
      }
      if (tap == null) {
        return atStart(
          Semantics(
            container: true,
            label: label,
            selected: active,
            child: ExcludeSemantics(child: pill),
          ),
        );
      }
      return atStart(
        AuraPart.around(
          id: 'touch-target-padding',
          child: AuraPressable(
            onTap: tap,
            treatment: AuraPressTreatment.tint,
            borderRadius: corners,
            contentColor: ink,
            washColor: wash,
            tapTarget: comfortable ? AuraTapTarget.standard : AuraTapTarget.minimum,
            semanticLabel: label,
            // `selected` joins the pressable's node; the text and icons are not read again.
            child: Semantics(
              selected: active,
              // "Year, 2025": the value joins the button's node; nothing about selection.
              value: _dropdown ? value : null,
              child: ExcludeSemantics(child: pill),
            ),
          ),
        ),
      );
    }

    // One clock for the whole change; a chip first shown already on starts settled.
    return TweenAnimationBuilder<double>(
      tween: Tween<double>(end: selectionPair ? 1 : 0),
      duration: still ? Duration.zero : motion.durFast,
      curve: motion.easeOut,
      builder: buildChip,
    );
  }
}

/// Backspace and Delete call [dismiss] from the chip's focus (chip.md, Layout & behaviour, Keys).
Widget _dismissKeys(VoidCallback dismiss, Widget child) => Focus(
  canRequestFocus: false,
  skipTraversal: true,
  onKeyEvent: (FocusNode node, KeyEvent event) {
    final bool remove =
        event.logicalKey == LogicalKeyboardKey.backspace || event.logicalKey == LogicalKeyboardKey.delete;
    if (!remove) return KeyEventResult.ignored;
    final keyboard = HardwareKeyboard.instance;
    if (keyboard.isControlPressed || keyboard.isMetaPressed || keyboard.isAltPressed) {
      return KeyEventResult.ignored;
    }
    if (event is KeyDownEvent) dismiss();
    return event is KeyUpEvent ? KeyEventResult.ignored : KeyEventResult.handled;
  },
  child: child,
);
