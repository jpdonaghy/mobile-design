import 'package:aura/aura.dart';
import 'package:flutter/widgets.dart';

import 'environment.dart';

/// How the page is showing a view.
enum SpecimenMode {
  stage,
  tile,
  loupe,
  inline;

  static SpecimenMode parse(String? value) =>
      SpecimenMode.values.firstWhere((SpecimenMode m) => m.name == value, orElse: () => SpecimenMode.stage);
}

/// A phone's screen, when the page shows the view as one. The specimen is laid out on a screen
/// of this size, whatever the view's own size, and the screen is scaled to the view whole: a
/// component is as wide as it is on a phone, and everything on one screen is at one scale. A
/// specimen that draws a screen of its own ([full]) fills it; any other keeps the screen's
/// gutter from its edges.
@immutable
class SpecimenScreen {
  const SpecimenScreen(this.size, {this.full = false});

  final Size size;
  final bool full;

  /// `360x720`, or `360x720 full`. Anything else is no screen.
  static SpecimenScreen? parse(String? value) {
    if (value == null) return null;
    final List<String> words = value.trim().split(RegExp(r'\s+'));
    final List<String> sides = words.first.split('x');
    if (sides.length != 2) return null;
    final double? w = double.tryParse(sides[0]);
    final double? h = double.tryParse(sides[1]);
    if (w == null || h == null || w <= 0 || h <= 0) return null;
    return SpecimenScreen(Size(w, h), full: words.contains('full'));
  }

  @override
  bool operator ==(Object other) => other is SpecimenScreen && other.size == size && other.full == full;

  @override
  int get hashCode => Object.hash(size, full);
}

/// Everything a specimen builder gets, resolved from the page.
@immutable
class SpecimenArgs {
  const SpecimenArgs({
    required this.variant,
    required this.state,
    required this.mode,
    required this.environment,
    this.screen,
    this.slot,
  });

  /// The host's `data-variant`, else `initialData.variant`, else the
  /// specimen's first variant.
  final String variant;

  /// The host's `data-state`, or null.
  final String? state;

  final SpecimenMode mode;
  final AuraEnvironment environment;

  /// Whether the view is there to be tried by hand: a stage or a loupe, not a tile or inline.
  bool get byHand => mode == SpecimenMode.stage || mode == SpecimenMode.loupe;

  /// The host's `data-screen`, or null: the phone's screen the view is shown as. Null in a
  /// scene's slot, where the scene is the screen.
  final SpecimenScreen? screen;

  /// The scene's slot the specimen stands in (the host's `data-slot`, `lib/src/scene.dart`), or
  /// null when it stands alone. In a slot there is no frame and no [screen]: the scene lays the
  /// specimen out with the constraints it gives its own component there, and the specimen builds
  /// the bare component, to the slot's width. [mode] is the host's, as it is alone.
  final String? slot;
}

typedef SpecimenBuilder = Widget Function(BuildContext context, SpecimenArgs args);

/// One piece of a specimen for the Layers view: the `AuraPart` id it is drawn under, and a label
/// of one or two plain words ("Container", "Press layer").
typedef SpecimenPart = ({String id, String label});

/// One variant as a page lists it.
typedef SpecimenVariant = ({String id, String label, String caption});

/// One state a page offers as a chip beside "Rest". `pressed`, `hovered` and `focused` are held
/// by the gallery itself (see [Specimen.states]); every id reaches the builder as
/// [SpecimenArgs.state].
typedef SpecimenState = ({String id, String label});

/// One thing the gallery can show live.
@immutable
class Specimen {
  const Specimen({
    required this.id,
    required this.variants,
    required this.builder,
    this.parts = const <SpecimenPart>[],
    this.labels = const <String, String>{},
    this.captions = const <String, String>{},
    this.states = const <SpecimenState>[],
    this.measures = const <SpecimenMeasure>[],
  });

  final String id;

  /// Variant ids. The first is the default.
  final List<String> variants;
  final SpecimenBuilder builder;

  /// The pieces the Layers view pulls apart, back to front: every part any variant shows. A
  /// variant shows the ones it draws. Empty: the specimen has no Layers view.
  final List<SpecimenPart> parts;

  /// A variant's name on the page, by variant id. A variant with none is called by its id, with
  /// hyphens as spaces and a capital first letter: `with-icon` is "With icon".
  final Map<String, String> labels;

  /// One short plain line under a variant, by variant id ("The main action on a screen."), or
  /// none.
  final Map<String, String> captions;

  /// The states a page offers beside "Rest", in order. While the host's `data-state` is
  /// `pressed`, `hovered` or `focused`, the gallery holds the component in it with
  /// `AuraShownState`; any other id is the builder's to show.
  final List<SpecimenState> states;

  /// Measurements beyond each piece's own width and height, which the gallery reads by itself.
  /// Each is read from the live parts, so it follows every axis; one whose pieces a variant does
  /// not draw is left out.
  final List<SpecimenMeasure> measures;

  /// Every variant with its label and caption, in order.
  List<SpecimenVariant> get variantList => <SpecimenVariant>[
    for (final String v in variants) (id: v, label: labels[v] ?? labelFor(v), caption: captions[v] ?? ''),
  ];

  /// An id as a name: hyphens as spaces, a capital first letter.
  static String labelFor(String id) {
    final String words = id.replaceAll('-', ' ');
    return words.isEmpty ? words : words[0].toUpperCase() + words.substring(1);
  }
}

/// An edge of a part, in reading direction: `start` is the left in left-to-right and the right in
/// right-to-left.
enum MeasureEdge { start, end, top, bottom }

/// A corner of a part, in reading direction.
enum MeasureCorner { topStart, topEnd, bottomStart, bottomEnd }

/// One measurement of a component: an id, a plain label ("Height", "Side padding", "Gap",
/// "Corner"), the token it shows if it has one (`spacing.controlH`), what it measures by
/// `AuraPart` id, and optionally the only [variants] it applies to.
///
/// Read from boxes: [SpecimenMeasure.height], [SpecimenMeasure.width], [SpecimenMeasure.gap] and
/// [SpecimenMeasure.inset]. Stated, for what boxes cannot show (a corner's radius):
/// [SpecimenMeasure.corner]. A measure is left out of a variant that does not draw every piece
/// it names, or that is not in [variants].
@immutable
sealed class SpecimenMeasure {
  const SpecimenMeasure._({required this.id, required this.label, this.token, this.variants});

  /// The height of [part].
  const factory SpecimenMeasure.height({
    required String id,
    required String label,
    required String part,
    String? token,
    List<String>? variants,
  }) = MeasureSize.height;

  /// The width of [part].
  const factory SpecimenMeasure.width({
    required String id,
    required String label,
    required String part,
    String? token,
    List<String>? variants,
  }) = MeasureSize.width;

  /// The space between two parts along [axis]: from the facing edge of one to the facing edge of
  /// the other, whichever comes first.
  const factory SpecimenMeasure.gap({
    required String id,
    required String label,
    required String from,
    required String to,
    required Axis axis,
    String? token,
    List<String>? variants,
  }) = MeasureGap;

  /// How far [part] sits inside [within] on one [edge].
  const factory SpecimenMeasure.inset({
    required String id,
    required String label,
    required String part,
    required String within,
    required MeasureEdge edge,
    String? token,
    List<String>? variants,
  }) = MeasureInset;

  /// A corner's radius, which boxes do not show: [value] from the theme, drawn along [part]'s
  /// top or bottom edge from [corner].
  const factory SpecimenMeasure.corner({
    required String id,
    required String label,
    required String part,
    required MeasureCorner corner,
    required double Function(AuraThemeData theme) value,
    String? token,
    List<String>? variants,
  }) = MeasureCornerRadius;

  final String id;
  final String label;
  final String? token;

  /// The variants it applies to; null: every variant that draws its pieces.
  final List<String>? variants;

  /// Every part id this measure reads; a variant that draws none of one of them does not show it.
  List<String> get partIds;
}

/// The height or width of one part.
final class MeasureSize extends SpecimenMeasure {
  const MeasureSize.height({
    required super.id,
    required super.label,
    required this.part,
    super.token,
    super.variants,
  }) : axis = Axis.vertical,
       super._();
  const MeasureSize.width({
    required super.id,
    required super.label,
    required this.part,
    super.token,
    super.variants,
  }) : axis = Axis.horizontal,
       super._();

  final String part;

  /// [Axis.vertical] for a height.
  final Axis axis;

  @override
  List<String> get partIds => <String>[part];
}

/// The space between two parts along an axis.
final class MeasureGap extends SpecimenMeasure {
  const MeasureGap({
    required super.id,
    required super.label,
    required this.from,
    required this.to,
    required this.axis,
    super.token,
    super.variants,
  }) : super._();

  final String from, to;
  final Axis axis;

  @override
  List<String> get partIds => <String>[from, to];
}

/// How far one part sits inside another on one edge.
final class MeasureInset extends SpecimenMeasure {
  const MeasureInset({
    required super.id,
    required super.label,
    required this.part,
    required this.within,
    required this.edge,
    super.token,
    super.variants,
  }) : super._();

  final String part, within;
  final MeasureEdge edge;

  @override
  List<String> get partIds => <String>[part, within];
}

/// A corner's radius, stated by the theme.
final class MeasureCornerRadius extends SpecimenMeasure {
  const MeasureCornerRadius({
    required super.id,
    required super.label,
    required this.part,
    required this.corner,
    required this.value,
    super.token,
    super.variants,
  }) : super._();

  final String part;
  final MeasureCorner corner;
  final double Function(AuraThemeData theme) value;

  @override
  List<String> get partIds => <String>[part];
}

/// Specimens by id.
class SpecimenRegistry {
  SpecimenRegistry(Iterable<Specimen> specimens)
    : _byId = <String, Specimen>{for (final Specimen s in specimens) s.id: s};

  final Map<String, Specimen> _byId;

  Specimen? operator [](String? id) => id == null ? null : _byId[id];

  Iterable<String> get ids => _byId.keys;
}
