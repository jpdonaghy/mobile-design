import 'dart:math' as math;

import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../focus_and_keyboard/focus_and_keyboard.dart';
import '../icon/icon.dart';
import '../part/part.dart';
import '../pressable/pressable.dart';

/// Row minimum height, `s9 - s1` (binary-choice.md, Sizes / Dimensions).
const double _rowMinHeight = 52;

/// Segment minimum height, `s8 + s1`, and the segment width floor (binary-choice.md, Sizes).
const double _segmentFloor = 44;

/// Segment width floor when the width is unbounded, `s9 + s5` (binary-choice.md, Sizes).
const double _unboundedSegmentFloor = 76;

/// The control's border and the row's hairline (binary-choice.md, Sizes).
const double _borderWidth = 1;

/// What marks a required question, after its last word: the Field's own mark (binary-choice.md,
/// Sizes / Dimensions).
const String _requiredMark = '*';

/// One answer of an [AuraBinaryChoice] (binary-choice.md, API).
@immutable
class AuraBinaryChoiceOption<T> {
  const AuraBinaryChoiceOption({required this.value, required this.label, this.semanticLabel});

  final T value;

  /// A single short word, drawn as written on one line.
  final String label;

  /// Spoken in place of [label].
  final String? semanticLabel;
}

/// A question with two answers that can also stay unanswered (binary-choice.md).
///
/// Controlled: [selectedValue] is the first option's value, the second's, or anything else for
/// unanswered. Tapping the other segment reports its value; tapping the chosen one reports null.
/// A null [onChanged] disables it.
class AuraBinaryChoice<T> extends StatefulWidget {
  const AuraBinaryChoice({
    super.key,
    required this.question,
    required this.firstOption,
    required this.secondOption,
    this.selectedValue,
    this.onChanged,
    this.requiredLabel,
    this.errorText,
    this.semanticLabel,
    this.showQuestion = true,
    this.last = false,
    this.divider = true,
    this.contained = false,
  });

  final String question;
  final AuraBinaryChoiceOption<T> firstOption;
  final AuraBinaryChoiceOption<T> secondOption;
  final T? selectedValue;
  final ValueChanged<T?>? onChanged;
  final String? requiredLabel;
  final String? errorText;
  final String? semanticLabel;
  final bool showQuestion;
  final bool last;
  final bool divider;

  /// The parent supplies the horizontal gutter.
  final bool contained;

  @override
  State<AuraBinaryChoice<T>> createState() => _AuraBinaryChoiceState<T>();
}

class _AuraBinaryChoiceState<T> extends State<AuraBinaryChoice<T>> {
  /// 0 first, 1 second; null unanswered.
  int? get _selected {
    final T? v = widget.selectedValue;
    if (v == null) return null;
    if (v == widget.firstOption.value) return 0;
    if (v == widget.secondOption.value) return 1;
    return null;
  }

  // The pill rests on the last chosen side, so it fades in place when the answer clears.
  int _side = 0;

  @override
  void initState() {
    super.initState();
    _side = _selected ?? 0;
  }

  @override
  void didUpdateWidget(AuraBinaryChoice<T> old) {
    super.didUpdateWidget(old);
    final int? s = _selected;
    if (s != null) _side = s;
  }

  void _tap(int index) {
    final ValueChanged<T?>? cb = widget.onChanged;
    if (cb == null) return;
    final AuraBinaryChoiceOption<T> o = index == 0 ? widget.firstOption : widget.secondOption;
    cb(_selected == index ? null : o.value);
  }

  // A key for an answer; the one already chosen calls nothing.
  void _move(AuraGroupMove move) {
    final ValueChanged<T?>? cb = widget.onChanged;
    if (cb == null) return;
    final bool second = move == AuraGroupMove.next || move == AuraGroupMove.last;
    if (_selected == (second ? 1 : 0)) return;
    cb((second ? widget.secondOption : widget.firstOption).value);
  }

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool enabled = widget.onChanged != null;
    final int? selected = _selected;
    final bool hasError = widget.errorText != null;
    final bool errorShown = hasError && selected == null;

    final Color border = !enabled
        ? colors.hairlines.line
        : errorShown
        ? colors.negative.color
        : colors.hairlines.lineControl;

    final Widget? question = widget.showQuestion
        ? ExcludeSemantics(
            child: AuraPart.around(
              id: 'question',
              child: _Question(text: widget.question, required: widget.requiredLabel != null),
            ),
          )
        : null;

    final AuraBinaryChoiceOption<T>? chosen = selected == null
        ? null
        : (selected == 0 ? widget.firstOption : widget.secondOption);

    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: widget.semanticLabel ?? widget.question,
      value: chosen == null ? null : (chosen.semanticLabel ?? chosen.label),
      hint: widget.errorText ?? widget.requiredLabel,
      child: AuraPart.around(
        id: 'row-container',
        builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
          decoration: BoxDecoration(
            border: drawn && widget.divider && !widget.last
                ? Border(
                    bottom: BorderSide(color: colors.hairlines.line, width: _borderWidth),
                  )
                : null,
          ),
          child: child,
        ),
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: _rowMinHeight),
          child: Padding(
            padding: EdgeInsetsDirectional.symmetric(
              horizontal: widget.contained ? 0 : spacing.padScreen,
              vertical: spacing.s3,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              mainAxisSize: MainAxisSize.min,
              children: <Widget>[
                if (question != null) ...<Widget>[question, SizedBox(height: spacing.s3)],
                _Control(
                  first: widget.firstOption.label,
                  second: widget.secondOption.label,
                  firstSemantic: widget.firstOption.semanticLabel,
                  secondSemantic: widget.secondOption.semanticLabel,
                  selected: selected,
                  side: _side,
                  enabled: enabled,
                  borderColor: border,
                  onTap: _tap,
                  onMove: enabled ? _move : null,
                  onClear: enabled && selected != null ? () => widget.onChanged!(null) : null,
                ),
                SizedBox(height: spacing.s1),
                _Lane(text: errorShown ? widget.errorText : null),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// The question, and the required mark after its last word (binary-choice.md, Sizes /
/// Dimensions).
///
/// The last word and the mark ride in the paragraph as one piece, so a question that wraps takes
/// the mark to the next line with its last word and never leaves it there alone. Every line,
/// that one included, is the question's line: the mark adds no height.
class _Question extends StatelessWidget {
  const _Question({required this.text, required this.required});

  final String text;
  final bool required;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final TextStyle style = aura.typography.body(color: aura.colors.ink.primary);
    if (!required) return Text(text, style: style);

    final StrutStyle line = StrutStyle.fromTextStyle(style, forceStrutHeight: true);
    final String trimmed = text.trimRight();
    // After the last space; with no space (a script written without them), the last character.
    final int space = trimmed.lastIndexOf(RegExp(r'\s'));
    final int cut = space >= 0 ? space + 1 : trimmed.length - trimmed.characters.last.length;
    // The paragraph scales what sits in it by the text scale itself, so the piece draws unscaled
    // here, and its gap is divided by the same factor to stay s1/2 on screen.
    final double size = style.fontSize!;
    final double scale = MediaQuery.textScalerOf(context).scale(size) / size;
    return Text.rich(
      TextSpan(
        text: trimmed.substring(0, cut),
        style: style,
        children: <InlineSpan>[
          WidgetSpan(
            alignment: PlaceholderAlignment.baseline,
            baseline: TextBaseline.alphabetic,
            child: MediaQuery.withNoTextScaling(
              child: Row(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.baseline,
                textBaseline: TextBaseline.alphabetic,
                children: <Widget>[
                  // A word longer than the line wraps here rather than spill.
                  Flexible(
                    child: Text(trimmed.substring(cut), style: style, strutStyle: line),
                  ),
                  SizedBox(width: aura.spacing.s1 / 2 / scale),
                  AuraPart(
                    id: 'required-mark',
                    child: Text(
                      _requiredMark,
                      style: aura.typography.requiredMark(color: aura.colors.negative.color),
                      strutStyle: line,
                      maxLines: 1,
                      softWrap: false,
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
      strutStyle: line,
    );
  }
}

/// The bordered, clipped control: pill behind two segments.
class _Control extends StatelessWidget {
  const _Control({
    required this.first,
    required this.second,
    required this.firstSemantic,
    required this.secondSemantic,
    required this.selected,
    required this.side,
    required this.enabled,
    required this.borderColor,
    required this.onTap,
    required this.onMove,
    required this.onClear,
  });

  final String first;
  final String second;
  final String? firstSemantic;
  final String? secondSemantic;
  final int? selected;
  final int side;
  final bool enabled;
  final Color borderColor;
  final ValueChanged<int> onTap;
  final ValueChanged<AuraGroupMove>? onMove;
  final VoidCallback? onClear;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final spacing = aura.spacing;
    final colors = aura.colors;
    final bool reduceMotion = MediaQuery.maybeDisableAnimationsOf(context) ?? false;
    final bool scaled = MediaQuery.textScalerOf(context).scale(1) > 1;
    final double padH = scaled ? spacing.s2 : spacing.s4;
    final double inset = spacing.binaryChoiceInset;
    final double radius = aura.radii.md;
    final double pillRadius = math.max(0, radius - inset);

    Widget segment(int i) {
      final bool on = selected == i;
      final Color ink = !enabled
          ? colors.ink.quaternary
          : on
          ? colors.selection.onIndicator
          : colors.ink.secondary;
      return Expanded(
        child: AuraPart.around(
          id: 'segment',
          child: AuraPressable(
            // The control is one Tab stop, held by the AuraFocusable round the track.
            focusable: false,
            onTap: () => onTap(i),
            disabled: !enabled,
            treatment: AuraPressTreatment.tint,
            haptic: AuraPressHaptic.selection,
            enforceMinTapTarget: false,
            contentColor: colors.ink.primary,
            semanticLabel: (i == 0 ? firstSemantic : secondSemantic) ?? (i == 0 ? first : second),
            child: Semantics(
              toggled: on,
              inMutuallyExclusiveGroup: true,
              child: ExcludeSemantics(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: _segmentFloor),
                  child: Padding(
                    padding: EdgeInsetsDirectional.symmetric(horizontal: padH, vertical: spacing.s2),
                    child: Center(
                      child: AnimatedDefaultTextStyle(
                        style: aura.typography.labelSmall(color: ink),
                        duration: aura.motion.durFast,
                        curve: aura.motion.easeOut,
                        textAlign: TextAlign.center,
                        maxLines: 1,
                        softWrap: false,
                        overflow: TextOverflow.ellipsis,
                        child: Text(i == 0 ? first : second),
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

    final Widget track = AuraPart.around(
      id: 'segmented-control',
      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
        decoration: BoxDecoration(
          color: drawn ? colors.surfaces.surface : null,
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(color: drawn ? borderColor : const Color(0x00000000), width: _borderWidth),
        ),
        // A decoration's border takes no room, so the clip sits inside a 1 px padding.
        child: Padding(
          padding: const EdgeInsets.all(_borderWidth),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(math.max(0, radius - _borderWidth)),
            child: child,
          ),
        ),
      ),
      child: Stack(
        children: <Widget>[
          // Behind the segments, inside the inset: half the inner width, minus the inset each side.
          Positioned.fill(
            child: Padding(
              padding: EdgeInsets.all(inset),
              child: AnimatedAlign(
                alignment: AlignmentDirectional(side == 0 ? -1 : 1, 0),
                duration: reduceMotion ? Duration.zero : aura.motion.durBase,
                curve: aura.motion.decelerate,
                child: FractionallySizedBox(
                  widthFactor: 0.5,
                  heightFactor: 1,
                  child: AnimatedOpacity(
                    opacity: selected == null ? 0 : 1,
                    duration: aura.motion.durFast,
                    curve: aura.motion.easeOut,
                    child: AuraPart.around(
                      id: 'selection-pill',
                      builder: (BuildContext context, bool drawn, Widget child) => DecoratedBox(
                        decoration: BoxDecoration(
                          color: drawn ? colors.selection.indicator : null,
                          borderRadius: BorderRadius.circular(pillRadius),
                        ),
                        child: child,
                      ),
                      child: const SizedBox.expand(),
                    ),
                  ),
                ),
              ),
            ),
          ),
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[segment(0), segment(1)],
            ),
          ),
        ],
      ),
    );

    final Widget body = AuraGroupKeys(
      layout: AuraGroupLayout.row,
      onMove: onMove,
      child: AuraFocusable(
        enabled: enabled,
        onActivate: onClear,
        builder: (BuildContext context, bool focusVisible) =>
            AuraFocusRing(visible: focusVisible, borderRadius: BorderRadius.circular(radius), child: track),
      ),
    );

    return LayoutBuilder(
      builder: (BuildContext context, BoxConstraints c) {
        if (c.hasBoundedWidth) return body;
        // Unbounded: each segment is its widest label plus padding, never under the floor.
        final TextStyle style = aura.typography.labelSmall(color: colors.ink.secondary);
        double widest = 0;
        for (final String s in <String>[first, second]) {
          final TextPainter p = TextPainter(
            text: TextSpan(text: s, style: style),
            textDirection: Directionality.of(context),
            textScaler: MediaQuery.textScalerOf(context),
            maxLines: 1,
          )..layout();
          widest = math.max(widest, p.width);
          p.dispose();
        }
        final double seg = math.max(_unboundedSegmentFloor, widest + 2 * padH);
        return SizedBox(width: 2 * seg + 2 * _borderWidth, child: body);
      },
    );
  }
}

/// The message lane: always reserved, drawn only with text.
class _Lane extends StatelessWidget {
  const _Lane({required this.text});

  final String? text;

  @override
  Widget build(BuildContext context) {
    final aura = context.aura;
    final Color ink = aura.colors.negative.color;
    final TextStyle style = aura.typography.bodySmall(color: ink);
    final double line = style.fontSize! * style.height!;
    return AuraPart(
      id: 'message-lane',
      child: Semantics(
        container: true,
        liveRegion: true,
        child: ConstrainedBox(
          constraints: BoxConstraints(minHeight: MediaQuery.textScalerOf(context).scale(line)),
          child: text == null
              ? const SizedBox(width: double.infinity)
              : Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: <Widget>[
                    AuraIcon(name: AuraIconName.alert, size: aura.spacing.s4, color: ink),
                    SizedBox(width: aura.spacing.s1),
                    Expanded(
                      child: Text(text!, style: style, maxLines: 1, overflow: TextOverflow.ellipsis),
                    ),
                  ],
                ),
        ),
      ),
    );
  }
}
