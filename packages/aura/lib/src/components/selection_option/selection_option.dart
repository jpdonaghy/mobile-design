/// One answer of a selection group: the choice group and the checkbox group both take a list
/// of these (choice-group.md and checkbox-group.md, API). Defined once, here.
class AuraSelectionOption<T extends Object> {
  const AuraSelectionOption({
    required this.value,
    required this.label,
    this.supportingText,
    this.semanticLabel,
    this.enabled = true,
  });

  /// The identity handed to `onChanged`.
  final T value;

  /// The answer, drawn as written.
  final String label;

  /// A wrapping explanation under the label; trimmed, ignored when empty.
  final String? supportingText;

  /// Spoken in place of [label].
  final String? semanticLabel;

  /// False: this answer cannot be picked.
  final bool enabled;
}
