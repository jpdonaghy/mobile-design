import 'package:flutter/foundation.dart';

/// One row of an `AuraMultiSelectSheet` (multi-select-sheet.md, API).
@immutable
class AuraMultiSelectOption<T> {
  const AuraMultiSelectOption({
    required this.value,
    required this.label,
    this.description,
    this.supportingLines = const <String>[],
    this.trailing,
    this.trailingLabel,
    this.searchTerms = const <String>[],
    this.enabled = true,
  });

  /// What the sheet returns when this row is picked; unique within the sheet.
  final T value;

  /// The option's name, drawn as written.
  final String label;

  /// The first line under the label; searched.
  final String? description;

  /// Further lines under the description; not searched.
  final List<String> supportingLines;

  /// A short value at the row's end, such as hours.
  final String? trailing;

  /// A line under [trailing], such as its unit.
  final String? trailingLabel;

  /// Extra words search matches that are not drawn, such as an id.
  final List<String> searchTerms;

  /// False: the row cannot be toggled; picked at the start, it stays picked.
  final bool enabled;
}

/// A predicate shown as a chip above the rows; the first is active when the sheet opens
/// (multi-select-sheet.md, API). Filters narrow the list, they never select.
@immutable
class AuraMultiSelectFilter<T> {
  const AuraMultiSelectFilter({required this.label, required this.matches});

  /// The chip's text, drawn as written.
  final String label;

  /// Whether a row shows while this filter is active.
  final bool Function(AuraMultiSelectOption<T> option) matches;
}

/// What an async commit gate answers (multi-select-sheet.md, Layout & behaviour).
@immutable
class AuraMultiSelectCommitResult {
  /// The sheet closes with the selection.
  const AuraMultiSelectCommitResult.success() : succeeded = true, title = null, message = null;

  /// The sheet stays open and shows a danger banner with [title] and [message].
  const AuraMultiSelectCommitResult.failure({required String this.title, this.message})
    : assert(title != '', 'a failure needs a title'),
      succeeded = false;

  final bool succeeded;

  /// The failure banner's title; null on success.
  final String? title;

  /// The failure banner's message.
  final String? message;
}
