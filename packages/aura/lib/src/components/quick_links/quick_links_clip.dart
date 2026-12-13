import 'package:flutter/widgets.dart';

/// Cuts at the rail's start and end edges only: far taller than the rail, so shadows fall
/// freely above and below it (quick-links.md, Layout & behaviour).
class QuickLinksClipper extends CustomClipper<Rect> {
  const QuickLinksClipper();

  /// Room for any shadow; the rail never paints this far.
  static const double _free = 1000;

  @override
  Rect getClip(Size size) => Rect.fromLTRB(0, -_free, size.width, size.height + _free);

  @override
  bool shouldReclip(QuickLinksClipper oldClipper) => false;
}
