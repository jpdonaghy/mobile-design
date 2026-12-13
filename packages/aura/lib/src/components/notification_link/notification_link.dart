import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// The action link inside a banner or an inline alert (notification-link.md).
///
/// Link blue, medium weight, underlined, with a tap area 24 high that shrink-wraps the label. It
/// has no disabled form: it exists only when there is an action to run.
class AuraNotificationLink extends StatefulWidget {
  const AuraNotificationLink({super.key, required this.label, required this.onTap});

  /// The link text, drawn as written.
  final String label;

  /// The action.
  final VoidCallback onTap;

  /// The link's text style, so a caller can measure the label (notification-link.md, Layout).
  /// `metadata` 12/16 at the strong weight, tabular figures off, underlined in the text colour.
  static TextStyle styleOf(AuraThemeData aura) {
    final TextStyle base = aura.typography.metadataStrong;
    final Color ink = aura.colors.wayfinding.link;
    return base.copyWith(
      color: ink,
      // The role is tabular by default; a link is not (notification-link.md, Style).
      fontFeatures: const <FontFeature>[],
      decoration: TextDecoration.underline,
      decorationColor: ink,
    );
  }

  @override
  State<AuraNotificationLink> createState() => _AuraNotificationLinkState();
}

class _AuraNotificationLinkState extends State<AuraNotificationLink> {
  // Ours, so the one semantics node can say whether it holds focus and take it when asked.
  final FocusNode _focus = FocusNode(debugLabel: 'AuraNotificationLink');
  bool _focused = false;

  @override
  void dispose() {
    _focus.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final String label = widget.label;
    final VoidCallback onTap = widget.onTap;
    final TextStyle style = AuraNotificationLink.styleOf(aura);
    return Align(
      alignment: AlignmentDirectional.centerStart,
      widthFactor: 1,
      heightFactor: 1,
      // One node carries the label, the link role, the tap and focus; the pressable's own is
      // left out so it reads once.
      child: Semantics(
        link: true,
        label: label,
        onTap: onTap,
        focused: _focused,
        onFocus: defaultTargetPlatform != TargetPlatform.iOS ? _focus.requestFocus : null,
        excludeSemantics: true,
        child: AuraPart.around(
          id: 'pressable-wrapper',
          child: AuraPressable(
            onTap: onTap,
            focusNode: _focus,
            onFocusChange: (bool focused) => setState(() => _focused = focused),
            borderRadius: BorderRadius.circular(aura.radii.sm),
            contentColor: style.color,
            // The 24 high box is the hit area; no 44 inflation (notification-link.md, Dimensions).
            enforceMinTapTarget: false,
            child: ConstrainedBox(
              constraints: BoxConstraints(minHeight: aura.spacing.s6),
              child: Align(
                widthFactor: 1,
                heightFactor: 1,
                child: AuraPart(
                  id: 'label',
                  child: Text(label, style: style),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
