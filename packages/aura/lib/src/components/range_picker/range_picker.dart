import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/scheduler.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../glass/glass.dart';
import '../kicker/kicker.dart';
import '../paper/paper.dart';
import '../part/part.dart';
import '../value_primitives/value_primitives.dart';
import 'range_picker_glass.dart';
import 'range_picker_logic.dart';
import 'range_picker_rail.dart';

/// The thumb's dot is the track less this many `s1` (range-picker.md, Variants: `T − s1 − s1/2`).
const double _dotInsetSteps = 1.5;

/// A stop divider is this share of `s1` wide (range-picker.md, Sizes: `s1/4` = 1).
const double _dividerWidthShare = 0.25;

/// The anchor divider is this share of `s1` wide (range-picker.md, Sizes: `s1/2` = 2).
const double _anchorWidthShare = 0.5;

/// The dividers drop by this share of the selection's shadow reach below the track, so they sit
/// in its shade (range-picker.md, Sizes: Divider drop, 0.9 = half of 1.8).
const double _dividerDropShare = 0.5;

/// The gap from a readout's caption to its value, as a share of `s1` (range-picker.md, Sizes:
/// Readout cell, `s1/2` = 2).
const double _readoutGapShare = 0.5;

/// The disabled rail's outline (range-picker.md, States: Disabled).
const double _disabledBorderWidth = 1;

/// The anchor's ruler label is bold (range-picker.md, Sizes: Ruler labels).
const FontWeight _anchorWeight = FontWeight.w700;

/// The spoken name when the picker has no label (range-picker.md, Accessibility).
const String _defaultName = 'Range';

/// The two sizes (range-picker.md, Variants).
enum AuraRangePickerSize {
  /// A 20 track and a 14 dot.
  md,

  /// A 24 track and an 18 dot.
  lg,
}

/// One point the handles snap to (range-picker.md, API).
@immutable
class AuraRangeStop {
  const AuraRangeStop({required this.value, this.label});

  final double value;

  /// Its name on the ruler, shown when the picker shows stop labels.
  final String? label;

  @override
  bool operator ==(Object other) => other is AuraRangeStop && other.value == value && other.label == label;

  @override
  int get hashCode => Object.hash(value, label);
}

/// A fixed reference mark on the rail, such as today (range-picker.md, API).
@immutable
class AuraRangeAnchor {
  const AuraRangeAnchor({required this.value, required this.label});

  /// Marked at the stop nearest to it.
  final double value;

  /// Shown in bold under the mark, in place of that stop's own label.
  final String label;

  @override
  bool operator ==(Object other) => other is AuraRangeAnchor && other.value == value && other.label == label;

  @override
  int get hashCode => Object.hash(value, label);
}

/// A slider with two handles for picking a range of steps, such as months or amounts
/// (range-picker.md).
///
/// The handles snap to [stops], which are drawn evenly spaced whatever their values, and cannot
/// cross. [AuraRangePicker.single] has one handle and picks an "up to" limit. Always controlled:
/// a drag reports snapped values through `onChanged` and the picker shows what it is given.
class AuraRangePicker extends StatefulWidget {
  const AuraRangePicker({
    super.key,
    required this.stops,
    required (double, double) this.values,
    required ValueChanged<(double, double)> onChanged,
    this.size = AuraRangePickerSize.md,
    this.label,
    this.hint,
    this.format,
    this.tagFormat,
    this.startLabel = 'Min',
    String this.endLabel = 'Max',
    this.anchor,
    this.showStopLabels = false,
    this.showReadouts = true,
    this.onChangeStart,
    this.onChangeEnd,
    this.disabled = false,
  }) : value = null,
       _onRange = onChanged,
       _onSingle = null;

  /// One handle, with the selection running from the rail's start to it.
  const AuraRangePicker.single({
    super.key,
    required this.stops,
    required double this.value,
    required ValueChanged<double> onChanged,
    this.size = AuraRangePickerSize.md,
    this.label,
    this.hint,
    this.format,
    this.tagFormat,
    this.startLabel = 'Value',
    this.anchor,
    this.showStopLabels = false,
    this.showReadouts = true,
    this.onChangeStart,
    this.onChangeEnd,
    this.disabled = false,
  }) : values = null,
       endLabel = null,
       _onRange = null,
       _onSingle = onChanged;

  /// The snap points, ascending; at least two.
  final List<AuraRangeStop> stops;

  /// (low, high); null for [AuraRangePicker.single].
  final (double, double)? values;

  /// The one handle's value; null for the two-handle picker.
  final double? value;

  final ValueChanged<(double, double)>? _onRange;
  final ValueChanged<double>? _onSingle;

  final AuraRangePickerSize size;

  /// The header's kicker, drawn as written.
  final String? label;

  /// The header's text at the end.
  final String? hint;

  /// A value as text, for the readouts, the spoken value and the tags. Unset: an integer when
  /// the value is whole, else the double as written.
  final String Function(double)? format;

  /// A value as text for the tags alone. Unset: [format].
  final String Function(double)? tagFormat;

  /// The caption over the low readout, or the one readout.
  final String startLabel;

  /// The caption over the high readout; null for [AuraRangePicker.single].
  final String? endLabel;

  final AuraRangeAnchor? anchor;

  /// Shows each stop's label under the rail.
  final bool showStopLabels;

  final bool showReadouts;

  /// Called when a drag begins, before its first change.
  final VoidCallback? onChangeStart;

  /// Called when a drag ends.
  final VoidCallback? onChangeEnd;

  /// Draws the disabled look and takes no input.
  final bool disabled;

  @override
  State<AuraRangePicker> createState() => _AuraRangePickerState();
}

/// Where the picker stands for one width: the stops the rail keeps and the thumbs' places
/// among them.
class _Model {
  _Model({
    required this.kept,
    required this.values,
    required this.low,
    required this.high,
    required this.anchor,
    required this.inset,
    required this.railWidth,
    required this.width,
    required this.rtl,
  });

  /// The kept stops, as indices into the caller's stops.
  final List<int> kept;

  /// The kept stops' values, ascending.
  final List<double> values;

  /// Null with one thumb.
  final int? low;
  final int high;
  final int? anchor;
  final double inset;
  final double railWidth;
  final double width;
  final bool rtl;

  int get n => values.length;

  /// Whether stop [i] lies in the selection.
  bool selects(int i) => (low ?? 0) <= i && i <= high;

  /// The stop under a pointer at [x] in the rail's own coordinates.
  int indexAt(double x) => rangeIndexAt(rtl ? width - x : x, n, inset, railWidth);
}

class _AuraRangePickerState extends State<AuraRangePicker> {
  /// The pointer driving the drag, if one is.
  int? _pointer;

  /// The thumb being dragged: [RangeRailPiece.lowThumb] or [RangeRailPiece.highThumb].
  RangeRailPiece? _dragging;

  /// The stops last reported during this drag, so a move reports only a change of stop.
  (int?, int) _reported = (null, 0);

  /// In glass, the finger holding a thumb, for the thumb to follow (range-picker.md, Glass).
  final ValueNotifier<RangeGlassHand?> _hand = ValueNotifier<RangeGlassHand?>(null);

  bool get _single => widget.values == null;

  @override
  void dispose() {
    _hand.dispose();
    super.dispose();
  }

  @override
  void didUpdateWidget(AuraRangePicker oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.disabled && _pointer != null) {
      // Disabled mid-drag: the drag ends here, and is reported once this frame is built.
      _pointer = null;
      _dragging = null;
      _hand.value = null;
      final VoidCallback? end = widget.onChangeEnd;
      if (end != null) SchedulerBinding.instance.addPostFrameCallback((_) => end());
    }
  }

  void _validate() {
    final List<AuraRangeStop> stops = widget.stops;
    if (stops.length < 2) {
      throw ArgumentError.value(stops.length, 'stops', 'a range picker needs at least two stops');
    }
    for (int i = 1; i < stops.length; i++) {
      if (!(stops[i].value > stops[i - 1].value)) {
        throw ArgumentError.value(stops[i].value, 'stops', 'stops must be in ascending order');
      }
    }
  }

  String _format(double v) => (widget.format ?? rangeDefaultFormat)(v);

  String _tagText(double v) => (widget.tagFormat ?? widget.format ?? rangeDefaultFormat)(v);

  _Model _model(double width, double track, bool rtl) {
    final double inset = track / 2;
    final double railWidth = math.max(0, width - track);
    // Step guard: a step is never narrower than the track is tall.
    final List<int> kept = rangeKeptStops(widget.stops.length, railWidth, track);
    final List<double> values = <double>[for (final int i in kept) widget.stops[i].value];
    int snap(double v) => rangeNearest(values, v);
    final int? low;
    final int high;
    if (_single) {
      low = null;
      high = snap(widget.value!);
    } else {
      (low, high) = rangeOrdered(snap(widget.values!.$1), snap(widget.values!.$2), values.length);
    }
    return _Model(
      kept: kept,
      values: values,
      low: low,
      high: high,
      anchor: widget.anchor == null ? null : snap(widget.anchor!.value),
      inset: inset,
      railWidth: railWidth,
      width: width,
      rtl: rtl,
    );
  }

  // Input ---------------------------------------------------------------------------------------

  void _down(PointerDownEvent event, _Model model) {
    if (widget.disabled || _pointer != null) return;
    _pointer = event.pointer;
    final int pressed = model.indexAt(event.localPosition.dx);
    final bool low = model.low != null && rangePicksLow(pressed, model.low!, model.high);
    _reported = (model.low, model.high);
    setState(() => _dragging = low ? RangeRailPiece.lowThumb : RangeRailPiece.highThumb);
    widget.onChangeStart?.call();
    _dragTo(pressed, model);
  }

  void _move(PointerMoveEvent event, _Model model) {
    if (event.pointer != _pointer) return;
    _dragTo(model.indexAt(event.localPosition.dx), model);
  }

  void _up(PointerEvent event) {
    if (event.pointer != _pointer) return;
    _pointer = null;
    _hand.value = null;
    setState(() => _dragging = null);
    widget.onChangeEnd?.call();
  }

  /// In glass, tells the rail where the finger holding a thumb is, along the rail from its start.
  void _hold(PointerEvent event, _Model model, {required bool moved}) {
    final RangeRailPiece? piece = _dragging;
    if (event.pointer != _pointer || piece == null) return;
    final double x = event.localPosition.dx;
    _hand.value = (piece: piece, x: model.rtl ? model.width - x : x, moved: moved);
  }

  void _dragTo(int pressed, _Model model) {
    final (int? low, int high) = _reported;
    final (int?, int) next = _dragging == RangeRailPiece.lowThumb
        ? (rangeMoveLow(pressed, high), high)
        : (low, low == null ? pressed.clamp(0, model.n - 1) : rangeMoveHigh(pressed, low, model.n));
    if (next == _reported) return;
    _reported = next;
    unawaited(HapticFeedback.selectionClick());
    _report(next, model);
  }

  /// An assistive step of one stop, or a key's move, bracketed like a drag so a caller that
  /// commits on [AuraRangePicker.onChangeEnd] hears it. A key ticks as a drag does on a change of
  /// stop.
  void _step((int?, int) next, _Model model, {bool tick = false}) {
    if (next == (model.low, model.high)) return;
    widget.onChangeStart?.call();
    if (tick) unawaited(HapticFeedback.selectionClick());
    _report(next, model);
    widget.onChangeEnd?.call();
  }

  /// A key on a focused handle (range-picker.md, Accessibility: Keys): one kept stop up or down,
  /// or to an end of the stops [first]..[last] it may take, as one change. Nothing while a finger
  /// drags, and nothing past an end.
  void _key(AuraGroupMove move, _Model model, RangeRailPiece piece, int first, int last) {
    if (_pointer != null) return;
    final bool low = piece == RangeRailPiece.lowThumb;
    final int at = low ? model.low! : model.high;
    final int? to = auraGroupTarget(from: at - first, move: move, count: last - first + 1);
    if (to == null) return;
    _step(low ? (first + to, model.high) : (model.low, first + to), model, tick: true);
  }

  void _report((int?, int) stops, _Model model) {
    final (int? low, int high) = stops;
    if (_single) {
      widget._onSingle!(model.values[high]);
    } else {
      widget._onRange!((model.values[low!], model.values[high]));
    }
  }

  // Drawing -------------------------------------------------------------------------------------

  @override
  Widget build(BuildContext context) {
    _validate();
    final AuraThemeData aura = context.aura;
    final AuraSpacing spacing = aura.spacing;
    final bool rtl = Directionality.of(context) == TextDirection.rtl;
    final double track = switch (widget.size) {
      AuraRangePickerSize.md => spacing.s5,
      AuraRangePickerSize.lg => spacing.s6,
    };
    final bool header = widget.label != null || widget.hint != null;
    // In glass the thumbs are lenses (range-picker.md, Glass). Disabled, or with motion reduced,
    // the picker is drawn and moves as in flat.
    final bool glass =
        AuraGlass.of(context).lenses &&
        !widget.disabled &&
        !(MediaQuery.maybeDisableAnimationsOf(context) ?? false) &&
        !View.of(context).platformDispatcher.accessibilityFeatures.disableAnimations;

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints constraints) {
        final _Model model = _model(constraints.maxWidth, track, rtl);
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: <Widget>[
            if (header) ...<Widget>[_header(aura), SizedBox(height: spacing.s2)],
            Listener(
              behavior: HitTestBehavior.opaque,
              onPointerDown: (PointerDownEvent e) {
                _down(e, model);
                if (glass) _hold(e, model, moved: false);
              },
              onPointerMove: (PointerMoveEvent e) {
                _move(e, model);
                if (glass) _hold(e, model, moved: true);
              },
              onPointerUp: _up,
              onPointerCancel: _up,
              child: glass ? _glassRail(aura, model, track) : _rail(aura, model, track),
            ),
            if (widget.showReadouts) ...<Widget>[SizedBox(height: spacing.s2), _readouts(aura, model)],
          ],
        );
      },
    );
  }

  /// The kicker at the start and the hint at the end, on one bottom line (Anatomy 1).
  Widget _header(AuraThemeData aura) {
    final String? label = widget.label, hint = widget.hint;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      mainAxisAlignment: label == null ? MainAxisAlignment.end : MainAxisAlignment.spaceBetween,
      children: <Widget>[
        if (label != null)
          Flexible(
            child: AuraPart(
              id: 'label',
              child: AuraKicker(text: label, color: AuraKickerColor.primary),
            ),
          ),
        if (label != null && hint != null) SizedBox(width: aura.spacing.s2),
        if (hint != null)
          Flexible(
            child: AuraPart(
              id: 'hint',
              child: Text(
                hint,
                textAlign: TextAlign.end,
                style: aura.typography.bodySmall(color: aura.colors.ink.secondary),
              ),
            ),
          ),
      ],
    );
  }

  /// The numbers the rail stack is laid out by; in glass, [glass] stands the thumbs between stops.
  RangeRailMetrics _metrics(AuraThemeData aura, _Model model, double track, [RangeGlassFrame? glass]) {
    final AuraSpacing spacing = aura.spacing;
    final AuraPaperGeometry paper = aura.shadows.paper;
    final double s1 = spacing.s1;
    return RangeRailMetrics(
      track: track,
      gap: s1,
      dividerWidth: s1 * _dividerWidthShare,
      dividerHeight: track - 2 * s1,
      dividerDrop: paper.reach(paper.lift.strip).bottom * _dividerDropShare,
      anchorWidth: s1 * _anchorWidthShare,
      hitBox: spacing.s8 + s1,
      tagGap: 2 * s1,
      stops: model.n,
      low: model.low,
      high: model.high,
      ruler: widget.showStopLabels || model.anchor != null,
      lowX: glass?.lowX,
      highX: glass?.highX,
    );
  }

  /// The rail in glass: the same stack, its track, marks and selection painted beneath a lens
  /// field whose lenses are the thumbs (range-picker.md, Glass).
  Widget _glassRail(AuraThemeData aura, _Model model, double track) => RangeGlassRail(
    metrics: _metrics(aura, model, track),
    width: model.width,
    dot: track - aura.spacing.s1 * _dotInsetSteps,
    anchor: model.anchor,
    rtl: model.rtl,
    hand: _hand,
    builder: (BuildContext context, RangeGlassFrame frame) => _rail(aura, model, track, glass: frame),
  );

  /// The rail stack, back to front (Anatomy 2 and 3). In glass, [glass]'s field stands in for the
  /// track, the marks, the selection and the dots, which it paints.
  Widget _rail(AuraThemeData aura, _Model model, double track, {RangeGlassFrame? glass}) {
    final AuraColors colors = aura.colors;
    final AuraPaperLift lift = aura.shadows.paper.lift;
    final bool disabled = widget.disabled;
    final int? anchor = model.anchor;
    final bool ruler = widget.showStopLabels || anchor != null;

    final Color tagInk = disabled ? colors.ink.quaternary : colors.ink.primary;
    final TextStyle rulerStyle = aura.typography.bodySmall;

    String? rulerText(int j) {
      if (j == anchor) return widget.anchor!.label;
      return widget.showStopLabels ? widget.stops[model.kept[j]].label : null;
    }

    // Keyed, so a handle keeps its focus when the rail keeps more or fewer stops.
    Widget thumb(RangeRailPiece piece) => RangeRailSlot(
      key: ValueKey<RangeRailPiece>(piece),
      piece: piece,
      child: _thumb(aura, model, piece, track, glass: glass),
    );

    Widget tag(RangeRailPiece piece, int stop) => RangeRailSlot(
      piece: piece,
      // The thumb speaks the value; its tag is only seen.
      child: ExcludeSemantics(
        child: AuraPart(
          id: 'value-tag',
          child: Text(
            _tagText(model.values[stop]),
            maxLines: 1,
            softWrap: false,
            style: aura.typography.labelSmall(color: tagInk),
          ),
        ),
      ),
    );

    return RangeRailLayout(
      textDirection: model.rtl ? TextDirection.rtl : TextDirection.ltr,
      metrics: _metrics(aura, model, track, glass),
      children: <Widget>[
        if (glass != null)
          RangeRailSlot(piece: RangeRailPiece.track, child: glass.field)
        else ...<Widget>[
          RangeRailSlot(
            piece: RangeRailPiece.track,
            child: AuraPart(
              id: 'track-pill',
              child: _sheet(
                aura,
                colors.surfaces.surface2,
                lift.printed,
                rtl: model.rtl,
                border: disabled ? colors.hairlines.line : null,
              ),
            ),
          ),
          // Under the selection, which covers the ones inside it; none where the anchor stands.
          for (int j = 0; j < model.n; j++)
            if (j != anchor)
              RangeRailSlot(
                piece: RangeRailPiece.divider,
                stop: j,
                child: AuraPart(
                  id: 'stop-divider',
                  child: ColoredBox(color: colors.hairlines.lineStrong),
                ),
              ),
          RangeRailSlot(
            piece: RangeRailPiece.selection,
            child: AuraPart(
              id: 'selection-pill',
              child: _sheet(
                aura,
                disabled ? colors.ink.quaternary : colors.brand.primary,
                disabled ? lift.printed : lift.strip,
                rtl: model.rtl,
              ),
            ),
          ),
          if (anchor != null)
            RangeRailSlot(
              piece: RangeRailPiece.anchor,
              stop: anchor,
              child: AuraPart(
                id: 'anchor-divider',
                child: ColoredBox(
                  color: model.selects(anchor) ? colors.brand.ink : colors.hairlines.lineControl,
                ),
              ),
            ),
        ],
        if (ruler)
          for (int j = 0; j < model.n; j++)
            if (rulerText(j) case final String text)
              RangeRailSlot(
                piece: RangeRailPiece.ruler,
                stop: j,
                child: AuraPart(
                  id: 'ruler-label',
                  child: Text(
                    text,
                    maxLines: 1,
                    softWrap: false,
                    style: j == anchor
                        ? rulerStyle.copyWith(fontWeight: _anchorWeight, color: colors.ink.primary)
                        : rulerStyle(
                            color: !disabled && model.selects(j) ? colors.ink.primary : colors.ink.secondary,
                          ),
                  ),
                ),
              ),
        if (model.low != null) thumb(RangeRailPiece.lowThumb),
        thumb(RangeRailPiece.highThumb),
        if (model.low != null) tag(RangeRailPiece.lowTag, model.low!),
        tag(RangeRailPiece.highTag, model.high),
      ],
    );
  }

  /// One thumb: its hit box, which carries the slider's semantics, with the dot at its centre. In
  /// glass the dot is the field's lens, and the hit box holds only the focus ring, round the lens
  /// as [glass] has it on this frame.
  ///
  /// Each thumb is its own Tab stop, and the arrow keys, Home and End move it (range-picker.md,
  /// Accessibility: Keys). Its focus is inside the slider's node, so it joins that node.
  Widget _thumb(AuraThemeData aura, _Model model, RangeRailPiece piece, double track, {RangeGlassFrame? glass}) {
    final AuraColors colors = aura.colors;
    final AuraPaperLift lift = aura.shadows.paper.lift;
    final bool low = piece == RangeRailPiece.lowThumb;
    final int at = low ? model.low! : model.high;
    final bool enabled = !widget.disabled;

    int toward(int target) => low
        ? rangeMoveLow(target, model.high)
        : model.low == null
        ? target.clamp(0, model.n - 1)
        : rangeMoveHigh(target, model.low!, model.n);
    final int up = toward(at + 1), down = toward(at - 1);
    (int?, int) moved(int to) => low ? (to, model.high) : (model.low, to);

    final String caption = low || _single ? widget.startLabel : widget.endLabel!;
    final double dot = track - aura.spacing.s1 * _dotInsetSteps;
    final double k = !enabled
        ? 0
        : _dragging == piece
        ? lift.selected
        : lift.card;
    final Size? lens = glass == null ? null : (low ? glass.lowLens : glass.highLens);

    return Semantics(
      container: true,
      slider: true,
      enabled: enabled,
      label: '${widget.label ?? _defaultName} $caption',
      value: _format(model.values[at]),
      increasedValue: enabled ? _format(model.values[up]) : null,
      decreasedValue: enabled ? _format(model.values[down]) : null,
      onIncrease: enabled ? () => _step(moved(up), model) : null,
      onDecrease: enabled ? () => _step(moved(down), model) : null,
      child: AuraGroupKeys(
        layout: AuraGroupLayout.value,
        // The reach of this handle: it never passes the other (Constraints).
        onMove: enabled
            ? (AuraGroupMove move) => _key(move, model, piece, toward(0), toward(model.n - 1))
            : null,
        child: AuraFocusable(
          enabled: enabled,
          builder: (BuildContext context, bool focusVisible) => AuraPart.around(
            id: 'hit-box',
            // The hit box draws nothing of its own. The ring goes round the handle, never round
            // the hit box: the selection's round end, which the dot sits in, or the lens where
            // glass draws it larger. Round the dot alone it would lie on the selection, in the
            // selection's own colour, and not be seen.
            child: Center(
              child: AuraFocusRing(
                visible: focusVisible,
                borderRadius: BorderRadius.circular(aura.radii.pill),
                child: SizedBox(
                  width: math.max(track, lens?.width ?? 0),
                  height: math.max(track, lens?.height ?? 0),
                  child: lens != null
                      ? null
                      : Center(
                          child: AuraPart(
                            id: 'thumb-dot',
                            child: SizedBox.square(
                              dimension: dot,
                              child: _sheet(
                                aura,
                                enabled ? colors.brand.ink : colors.surfaces.surface,
                                k,
                                rtl: model.rtl,
                              ),
                            ),
                          ),
                        ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// A pill or a dot of card. Its shadow falls toward the end, so it mirrors in right to left
  /// (range-picker.md, Elevation); the shape is symmetric, so only the shadow moves.
  Widget _sheet(AuraThemeData aura, Color color, double k, {required bool rtl, Color? border}) {
    final BorderRadius corners = BorderRadius.circular(aura.radii.pill);
    return Transform.flip(
      flipX: rtl,
      child: AuraPaperSheet(
        color: color,
        k: k,
        borderRadius: corners,
        child: border == null
            ? null
            : DecoratedBox(
                decoration: BoxDecoration(
                  border: Border.all(color: border, width: _disabledBorderWidth),
                  borderRadius: corners,
                ),
              ),
      ),
    );
  }

  /// The start readout at the start and the end readout at the end (Anatomy 4).
  Widget _readouts(AuraThemeData aura, _Model model) {
    final double s2 = aura.spacing.s2;
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        Flexible(child: _cell(aura, widget.startLabel, model.values[model.low ?? model.high], end: false)),
        if (!_single) ...<Widget>[
          SizedBox(width: s2),
          Flexible(child: _cell(aura, widget.endLabel!, model.values[model.high], end: true)),
        ],
      ],
    );
  }

  Widget _cell(AuraThemeData aura, String caption, double value, {required bool end}) {
    final AuraTypography type = aura.typography;
    final AuraColors colors = aura.colors;
    final TextAlign align = end ? TextAlign.end : TextAlign.start;
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: end ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      children: <Widget>[
        AuraPart(
          id: 'caption',
          child: Text.rich(
            type.tabularSpan(caption, type.tabular(type.kicker)(color: colors.ink.secondary)),
            textAlign: align,
          ),
        ),
        SizedBox(height: aura.spacing.s1 * _readoutGapShare),
        AuraPart(
          id: 'value',
          child: Text(
            _format(value),
            textAlign: align,
            style: type.title(color: widget.disabled ? colors.ink.quaternary : colors.ink.primary),
          ),
        ),
      ],
    );
  }
}
