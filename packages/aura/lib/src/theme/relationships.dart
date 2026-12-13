import '../tokens/spacing.g.dart';

/// The space between two blocks that sit one above the other, named by how the two relate
/// (composition-and-containment.md, Spacing relationships). A composition picks the
/// relationship; the density gives the number. Each is strictly larger than the one before.
extension AuraSpacingRelationships on AuraSpacing {
  /// Peer rows in one collection: the row's hairline does the separating.
  double get clustered => 0;

  /// Two parts of one thing: a kicker and its title, a value and its caption.
  double get bonded => s1;

  /// A heading and the content it introduces.
  double get related => gapList;

  /// Sibling blocks within one section.
  double get grouped => gapList + s1;

  /// A change of topic between sections.
  double get sectioned => gapList * 2 + s2;
}
