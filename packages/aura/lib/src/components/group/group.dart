// AuraGroup: a heading kept close to its content, blocks spaced apart
// (specs/components/07-layout-and-containers/group.md).
//
// It paints nothing. It stacks its header and children as the screen does, with the spacing
// relationships of composition-and-containment.md, and passes each child its slot so a section
// header adds only the air it is missing (section-header-scope.md).
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../part/part.dart';
import '../screen/screen.dart';
import '../section_header_scope/section_header_scope.dart';

/// A heading with the content it introduces (group.md).
///
/// [header] sits `related` above the first of [children] (a section header supplies that gap
/// itself); [children] sit `grouped` apart. A child gets `padScreen` at both sides unless it is
/// an [AuraFullBleed] or a bare section header. Mark the group itself full-bleed when it is a
/// screen child, since its children already carry the gutter.
class AuraGroup extends StatelessWidget {
  const AuraGroup({super.key, this.header, required this.children});

  /// The section opener bound tightly to [children]; normally an `AuraSectionHeader`.
  final Widget? header;

  /// The related content.
  final List<Widget> children;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraSpacing s = aura.spacing;
    final Widget? head = header;

    AuraStackGap gapAfter(int i) {
      final double height = head != null && i == 0 ? s.related : s.grouped;
      return (widget: AuraPart(id: 'gap', child: SizedBox(height: height)), height: height);
    }

    // A child can be a header or a body block; only the first of a headed group is the header.
    final List<Widget> all = <Widget>[?head, ...children];
    Widget wrap(Widget scoped, Widget child) {
      final bool isHeader = head != null && identical(child, head);
      final Widget part = AuraPart.around(id: isHeader ? 'header' : 'body-block', child: scoped);
      if (child is AuraFullBleed || auraIsBareSectionHeader(child)) return part;
      return Padding(
        padding: EdgeInsetsDirectional.symmetric(horizontal: s.padScreen),
        child: part,
      );
    }

    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: auraStackWithSectionHeaders(
        children: all,
        aura: aura,
        // The first child takes the group's own place in its parent.
        opener: auraSectionHeaderSlotOf(context) ?? (first: true, above: 0),
        gapAfter: gapAfter,
        wrap: wrap,
      ),
    );
  }
}
