// What a select panel shows and where the keyboard goes (select-panel.md, Layout & behaviour):
// when the search field shows, which options a query keeps, where section headings fall, what a
// row says, and which row Tab and the arrows reach. Kept apart from the widgets so it can be
// checked on its own.
import 'select_panel.dart' show AuraSelectOption;

/// Above this many options, a panel given search copy shows its search field (select-panel.md,
/// Anatomy 1; decision `select-search-from`).
const int selectSearchThreshold = 10;

bool _blank(String? s) => s == null || s.trim().isEmpty;

/// Whether the search field shows: search copy is given and there are more than
/// [selectSearchThreshold] options.
bool selectShowsSearch({required int optionCount, required bool hasCopy}) =>
    hasCopy && optionCount > selectSearchThreshold;

/// The options a query keeps, in source order: those whose label, description or a search term
/// holds the trimmed query, ignoring case. Supporting lines and section labels are not searched.
/// A blank query keeps them all.
List<AuraSelectOption<T>> filterSelectOptions<T extends Object>(List<AuraSelectOption<T>> options, String query) {
  final String q = query.trim().toLowerCase();
  if (q.isEmpty) return options;
  bool holds(String? text) => text != null && text.toLowerCase().contains(q);
  return <AuraSelectOption<T>>[
    for (final AuraSelectOption<T> o in options)
      if (holds(o.label) || holds(o.description) || o.searchTerms.any(holds)) o,
  ];
}

/// One line of the panel's list: a section heading or an option row.
sealed class SelectEntry<T extends Object> {
  const SelectEntry();
}

/// A section heading, shown where the section label changes.
final class SelectHeading<T extends Object> extends SelectEntry<T> {
  const SelectHeading(this.label);

  final String label;
}

/// An option row; [last] is the last visible row, whose divider is not drawn.
final class SelectRow<T extends Object> extends SelectEntry<T> {
  const SelectRow(this.option, {required this.last});

  final AuraSelectOption<T> option;
  final bool last;
}

/// The visible options as the panel lists them: a heading before each row whose section label
/// differs from the row before it (select-panel.md, Layout & behaviour: Section headers). A row
/// with no section label opens no heading.
List<SelectEntry<T>> selectEntries<T extends Object>(List<AuraSelectOption<T>> visible) {
  final List<SelectEntry<T>> out = <SelectEntry<T>>[];
  String? previous;
  for (int i = 0; i < visible.length; i++) {
    final AuraSelectOption<T> option = visible[i];
    final String? section = _blank(option.sectionLabel) ? null : option.sectionLabel;
    if (section != null && section != previous) out.add(SelectHeading<T>(section));
    previous = section;
    out.add(SelectRow<T>(option, last: i == visible.length - 1));
  }
  return out;
}

/// The lines under a row's label: the description, then each supporting line; blank ones are
/// skipped.
List<String> selectSupport(AuraSelectOption<Object> option) => <String>[
  if (!_blank(option.description)) option.description!,
  for (final String line in option.supportingLines)
    if (!_blank(line)) line,
];

/// What a row says (select-panel.md, Accessibility): its spoken label, then the description,
/// the supporting lines, the trailing value and its label, joined with ", ".
String selectRowSemantics(AuraSelectOption<Object> option) => <String>[
  option.semanticLabel ?? option.label,
  ...selectSupport(option),
  if (!_blank(option.trailing)) option.trailing!,
  if (!_blank(option.trailingLabel)) option.trailingLabel!,
].join(', ');

/// The draft a sheet or layer opens with: [initial] when it names an enabled option, else none
/// (select-panel.md, Variants: Adapters).
T? selectInitialDraft<T extends Object>(List<AuraSelectOption<T>> options, T? initial) =>
    initial != null && options.any((AuraSelectOption<T> o) => o.value == initial && o.enabled) ? initial : null;

/// The next enabled row from [from], [step] at a time, wrapping at the ends; null when no other
/// row is enabled.
int? selectNeighbour(List<bool> enabled, int from, int step) {
  final int n = enabled.length;
  for (int k = 1; k < n; k++) {
    final int i = (from + step * k) % n;
    if (enabled[i]) return i;
  }
  return null;
}

/// The group's one Tab stop: the selected row when it is enabled, else the first enabled row;
/// null when none is (select-panel.md, Layout & behaviour: Keyboard).
int? selectTabStop(List<bool> enabled, int selected) {
  if (selected >= 0 && selected < enabled.length && enabled[selected]) return selected;
  final int first = enabled.indexOf(true);
  return first < 0 ? null : first;
}
