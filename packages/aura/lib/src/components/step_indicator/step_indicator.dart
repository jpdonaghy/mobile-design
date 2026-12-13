import 'package:flutter/rendering.dart';
import 'package:flutter/widgets.dart';

import '../../theme/theme.dart';
import '../icon/icon.dart';
import '../part/part.dart';

/// The fewest and the most steps (step-indicator.md, Sizes / Dimensions: Steps).
const int _minSteps = 3;
const int _maxSteps = 7;

/// A segment's height is `s1 + s1/2` and its corners are half of it (Sizes / Dimensions).
double _segmentHeight(AuraSpacing s) => s.s1 + s.s1 / 2;

/// The node is `s6`; its ring is `s1/2`; the not-started edge of a segment is 1 (States).
const double _segmentEdge = 1;

/// The glyph in a node is 16 (Sizes / Dimensions: Glyph in a node).
const double _glyph = 16;

/// The connector's dash: 4 on and 4 off, from the top (States).
const double _dash = 4;

/// The connector stays 2 clear of both nodes, and is 2 wide with corners 1 (Sizes / Dimensions).
double _connectorInset(AuraSpacing s) => s.s1 / 2;

/// The two layouts (Variants).
enum AuraStepLayout {
  /// The position label, the step's name, then one segment for each step.
  segments,

  /// Every step on its own row, with its state in words.
  list,
}

/// One step of the task.
@immutable
class AuraStep {
  const AuraStep({required this.label, this.error = false, this.status, this.body});

  /// The step's name.
  final String label;

  /// The step needs attention, wherever it stands.
  final bool error;

  /// Words in place of the state's own, in the `list` layout.
  final String? status;

  /// A widget of the screen's own under the step's words in the `list` layout, such as the open
  /// step's answers. Not drawn in `segments`.
  final Widget? body;
}

enum _StepState { complete, current, notStarted, error }

/// Where someone is in a task with steps (step-indicator.md). Not interactive.
class AuraStepIndicator extends StatefulWidget {
  const AuraStepIndicator({
    super.key,
    required this.steps,
    required this.currentIndex,
    required this.semanticLabel,
    this.layout = AuraStepLayout.segments,
    this.progressLabelBuilder,
    this.announce = true,
    this.completeLabel = 'Complete',
    this.currentLabel = 'Current',
    this.errorLabel = 'Needs attention',
    this.notStartedLabel = 'Not started',
  });

  final List<AuraStep> steps;

  /// The current step, counted from 0. In `list` it may be the number of steps: every step is
  /// then complete and none is current.
  final int currentIndex;

  /// The spoken name of the set, such as "Set-up steps".
  final String semanticLabel;

  final AuraStepLayout layout;

  /// The position label, shown and spoken, counted from 1. Defaults to "Step 3 of 5".
  final String Function(int current, int total)? progressLabelBuilder;

  /// Announce the new position when [currentIndex] changes.
  final bool announce;

  final String completeLabel;
  final String currentLabel;
  final String errorLabel;

  /// Spoken only.
  final String notStartedLabel;

  @override
  State<AuraStepIndicator> createState() => _AuraStepIndicatorState();
}

class _AuraStepIndicatorState extends State<AuraStepIndicator> {
  String _position(int oneBased) =>
      (widget.progressLabelBuilder ?? (int c, int t) => 'Step $c of $t')(oneBased, widget.steps.length);

  _StepState _stateOf(int i) {
    if (widget.steps[i].error) return _StepState.error;
    if (i < widget.currentIndex) return _StepState.complete;
    if (i == widget.currentIndex) return _StepState.current;
    return _StepState.notStarted;
  }

  String _wordsOf(_StepState state) => switch (state) {
    _StepState.complete => widget.completeLabel,
    _StepState.current => widget.currentLabel,
    _StepState.error => widget.errorLabel,
    _StepState.notStarted => widget.notStartedLabel,
  };

  String _spoken(int i) =>
      '${_position(i + 1)}, ${widget.steps[i].label}, ${_wordsOf(_stateOf(i)).toLowerCase()}';

  @override
  void didUpdateWidget(AuraStepIndicator old) {
    super.didUpdateWidget(old);
    if (!widget.announce || widget.currentIndex == old.currentIndex) return;
    // Every step complete: no position to announce.
    if (widget.currentIndex >= widget.steps.length) return;
    final String message = '${_position(widget.currentIndex + 1)}, ${widget.steps[widget.currentIndex].label}';
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      SemanticsService.sendAnnouncement(View.of(context), message, Directionality.of(context));
    });
  }

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final int count = widget.steps.length;
    // In build, not the constructor, so a const indicator is still possible.
    assert(count >= _minSteps && count <= _maxSteps, 'A step indicator has 3 to 7 steps');
    assert(
      widget.currentIndex >= 0 &&
          (widget.currentIndex < count || (widget.currentIndex == count && widget.layout == AuraStepLayout.list)),
      'currentIndex is outside the steps',
    );
    return switch (widget.layout) {
      AuraStepLayout.segments => _buildSegments(aura, count),
      AuraStepLayout.list => _buildList(aura, count),
    };
  }

  Widget _buildSegments(AuraThemeData aura, int count) {
    final AuraStep current = widget.steps[widget.currentIndex];
    final String position = _position(widget.currentIndex + 1);
    final double height = _segmentHeight(aura.spacing);
    return Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: <Widget>[
        Semantics(
          container: true,
          excludeSemantics: true,
          label: '$position, ${current.label}',
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              AuraPart(
                id: 'position-label',
                child: Text(position, style: aura.typography.kicker.copyWith(color: aura.colors.ink.secondary)),
              ),
              SizedBox(height: aura.spacing.s1 / 2),
              AuraPart(
                id: 'step-name',
                child: Text(current.label, style: aura.typography.title.copyWith(color: aura.colors.ink.primary)),
              ),
            ],
          ),
        ),
        SizedBox(height: aura.spacing.s2 + aura.spacing.s1 / 2),
        Semantics(
          container: true,
          explicitChildNodes: true,
          label: widget.semanticLabel,
          child: AuraPart.around(
            id: 'track',
            child: SizedBox(
              height: height,
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: <Widget>[
                  for (int i = 0; i < count; i++) ...<Widget>[
                    if (i > 0) SizedBox(width: aura.spacing.s1),
                    Expanded(
                      child: Semantics(
                        container: true,
                        excludeSemantics: true,
                        label: _spoken(i),
                        child: AuraPart(id: 'segment', child: _segment(aura, _stateOf(i), height)),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ],
    );
  }

  Widget _segment(AuraThemeData aura, _StepState state, double height) {
    final BorderRadius radius = BorderRadius.circular(height / 2);
    return switch (state) {
      _StepState.notStarted => DecoratedBox(
        decoration: BoxDecoration(
          color: aura.colors.surfaces.surface,
          borderRadius: radius,
          border: Border.all(color: aura.colors.hairlines.lineStrong, width: _segmentEdge),
        ),
      ),
      _ => DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: radius,
          color: switch (state) {
            _StepState.complete => aura.colors.progress.stepComplete,
            _StepState.error => aura.colors.negative.color,
            _ => aura.colors.brand.primary,
          },
        ),
      ),
    };
  }

  Widget _buildList(AuraThemeData aura, int count) {
    return Semantics(
      role: SemanticsRole.list,
      container: true,
      explicitChildNodes: true,
      label: widget.semanticLabel,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: <Widget>[
          for (int i = 0; i < count; i++) _row(aura, i, last: i == count - 1),
        ],
      ),
    );
  }

  Widget _row(AuraThemeData aura, int i, {required bool last}) {
    final AuraStep step = widget.steps[i];
    final _StepState state = _stateOf(i);
    final AuraSpacing s = aura.spacing;
    final bool quiet = state == _StepState.notStarted;
    // A step not started has no words of its state's; it shows its own when given some.
    final String? words = quiet ? step.status : (step.status ?? _wordsOf(state));
    final Color wordsInk = state == _StepState.error ? aura.colors.negative.color : aura.colors.ink.secondary;
    final double node = s.s6;
    final double inset = _connectorInset(s);

    final Widget rail = SizedBox(
      width: node,
      child: Column(
        children: <Widget>[
          AuraPart(id: 'node', child: _Node(state: state, number: i + 1)),
          if (!last)
            Expanded(
              child: Padding(
                padding: EdgeInsets.symmetric(vertical: inset),
                child: AuraPart(
                  id: 'connector',
                  child: CustomPaint(
                    size: Size(s.s1 / 2, double.infinity),
                    painter: _Connector(
                      color: switch (state) {
                        _StepState.complete => aura.colors.brand.primary,
                        _ => aura.colors.hairlines.lineStrong,
                      },
                      dashed: state == _StepState.current || state == _StepState.error,
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
    final Widget name = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: <Widget>[
        AuraPart(
          id: 'name',
          child: Text(
            step.label,
            style: aura.typography.label.copyWith(
              color: quiet ? aura.colors.ink.secondary : aura.colors.ink.primary,
            ),
          ),
        ),
        if (words != null) ...<Widget>[
          SizedBox(height: s.s1 / 2),
          AuraPart(
            id: 'status',
            child: Text(words, style: aura.typography.bodySmall.copyWith(color: wordsInk)),
          ),
        ],
      ],
    );
    final EdgeInsetsDirectional room = EdgeInsetsDirectional.only(top: s.s1 / 2, bottom: last ? 0 : s.s4);

    final Widget? body = step.body;
    if (body == null) {
      return Semantics(
        container: true,
        excludeSemantics: true,
        label: _spoken(i),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: <Widget>[
              rail,
              SizedBox(width: s.s3),
              Expanded(child: Padding(padding: room, child: name)),
            ],
          ),
        ),
      );
    }
    // With a body the row is as tall as its words and body, and the rail fills it: the body is
    // never asked how tall it would like to be. The step is still one node; its body is read after.
    return Semantics(
      container: true,
      explicitChildNodes: true,
      child: Stack(
        children: <Widget>[
          PositionedDirectional(
            start: 0,
            top: 0,
            bottom: 0,
            width: node,
            child: ExcludeSemantics(child: rail),
          ),
          Padding(
            padding: room.add(EdgeInsetsDirectional.only(start: node + s.s3)),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: <Widget>[
                Semantics(container: true, excludeSemantics: true, label: _spoken(i), child: name),
                SizedBox(height: s.s3),
                AuraPart(id: 'body', child: body),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// The 24 circle that shows a step's state; it does not follow density or text size.
class _Node extends StatelessWidget {
  const _Node({required this.state, required this.number});

  final _StepState state;
  final int number;

  @override
  Widget build(BuildContext context) {
    final AuraThemeData aura = context.aura;
    final AuraColors c = aura.colors;
    final double size = aura.spacing.s6;
    final double ring = aura.spacing.s1 / 2;

    final (Color fill, Border? border, Widget mark) = switch (state) {
      _StepState.complete => (
        c.brand.primary,
        null,
        AuraIcon(name: AuraIconName.check, size: _glyph, color: c.brand.ink),
      ),
      _StepState.error => (
        c.negative.color,
        null,
        AuraIcon(name: AuraIconName.exclamation, size: _glyph, color: c.surfaces.surface),
      ),
      _StepState.current => (
        c.surfaces.surface,
        Border.all(color: c.brand.primary, width: ring),
        DecoratedBox(
          decoration: BoxDecoration(color: c.brand.primary, shape: BoxShape.circle),
          child: SizedBox.square(dimension: aura.spacing.s2 + aura.spacing.s1 / 2),
        ),
      ),
      _StepState.notStarted => (
        c.surfaces.surface,
        Border.all(color: c.hairlines.lineStrong, width: ring),
        Text(
          '$number',
          textScaler: TextScaler.noScaling,
          style: aura.typography.metadataStrong.copyWith(color: c.ink.secondary),
        ),
      ),
    };
    return SizedBox.square(
      dimension: size,
      child: DecoratedBox(
        decoration: BoxDecoration(color: fill, shape: BoxShape.circle, border: border),
        child: Center(child: mark),
      ),
    );
  }
}

/// A line 2 wide with corners 1: solid, or 4 on and 4 off from the top.
class _Connector extends CustomPainter {
  const _Connector({required this.color, required this.dashed});

  final Color color;
  final bool dashed;

  @override
  void paint(Canvas canvas, Size size) {
    final Paint paint = Paint()..color = color;
    final Radius corner = Radius.circular(size.width / 2);
    if (!dashed) {
      canvas.drawRRect(RRect.fromRectAndRadius(Offset.zero & size, corner), paint);
      return;
    }
    for (double y = 0; y < size.height; y += _dash * 2) {
      final double end = y + _dash > size.height ? size.height : y + _dash;
      canvas.drawRRect(RRect.fromLTRBR(0, y, size.width, end, corner), paint);
    }
  }

  @override
  bool shouldRepaint(_Connector old) => old.color != color || old.dashed != dashed;
}
